import { createHash, X509Certificate } from "node:crypto";
import tlsServer from "node:tls";

const varint = (value) => {
  const out = [];
  while (value > 0x7f) {
    out.push((value % 128) | 0x80);
    value = Math.floor(value / 128);
  }
  out.push(value);
  return Buffer.from(out);
};
const num = (field, value) => Buffer.concat([varint(field * 8), varint(value)]);
const bin = (field, ...parts) => {
  const data = Buffer.concat(parts.map((part) => (typeof part === "string" ? Buffer.from(part) : part)));
  return Buffer.concat([varint(field * 8 + 2), varint(data.length), data]);
};
const frame = (...parts) => {
  const data = Buffer.concat(parts);
  return Buffer.concat([varint(data.length), data]);
};

function readVarint(buffer, at) {
  let value = 0;
  let scale = 1;
  while (at < buffer.length) {
    const byte = buffer[at++];
    value += (byte & 0x7f) * scale;
    if (byte < 0x80) return [value, at];
    scale *= 128;
  }
  return null;
}

function parse(buffer) {
  const fields = new Map();
  let at = 0;
  while (at < buffer.length) {
    const [key, next] = readVarint(buffer, at);
    const [value, after] = readVarint(buffer, next);
    if (key % 8 === 0) {
      fields.set(Math.floor(key / 8), value);
      at = after;
    } else {
      fields.set(Math.floor(key / 8), buffer.subarray(after, after + value));
      at = after + value;
    }
  }
  return fields;
}

function onFrames(socket, handler) {
  let pending = Buffer.alloc(0);
  socket.on("data", (chunk) => {
    pending = Buffer.concat([pending, chunk]);
    for (;;) {
      const head = readVarint(pending, 0);
      if (!head || pending.length < head[1] + head[0]) return;
      handler(parse(pending.subarray(head[1], head[1] + head[0])));
      pending = pending.subarray(head[1] + head[0]);
    }
  });
}

async function serve(tls, handler) {
  const sockets = new Set();
  const server = tlsServer.createServer({ key: tls.key, cert: tls.cert, requestCert: true, rejectUnauthorized: false }, (socket) => {
    socket.on("error", () => {});
    const peer = socket.getPeerX509Certificate();
    if (!peer) return socket.destroy();
    handler(socket, peer);
  });
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  server.on("tlsClientError", () => {});
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    port: server.address().port,
    drop: () => sockets.forEach((socket) => socket.destroy()),
    close() {
      sockets.forEach((socket) => socket.destroy());
      return new Promise((resolve) => server.close(resolve));
    },
  };
}

const keyParts = (cert) => {
  const jwk = cert.publicKey.export({ format: "jwk" });
  return [Buffer.from(jwk.n, "base64url"), Buffer.from(jwk.e, "base64url")];
};

const outer = (field, body = bin(field), status = 200) => frame(num(1, 2), num(2, status), body);

/** Simulates Google TV / Android TV Remote v2 pairing (6467) and control (6466). */
export async function createGoogleTv({ tls, name = "Google TV", supported = 639 }) {
  const own = new X509Certificate(tls.cert);
  const tv = {
    platform: "androidtv",
    name,
    pin: "",
    paired: new Set(),
    keys: [],
    text: "",
    texts: [],
    launched: [],
    features: 0,
    sessions: 0,
    pairings: 0,
    rejectFirstPairing: false,
    ime: 7,
    field: 3,
  };
  let pairingSocket = null;

  const pairing = await serve(tls, (socket, peer) => {
    let secret;
    onFrames(socket, (message) => {
      if (message.has(10)) {
        tv.pairings++;
        if (tv.rejectFirstPairing) {
          tv.rejectFirstPairing = false;
          return socket.end(outer(11, bin(11), 400));
        }
        socket.write(outer(11));
      } else if (message.has(20)) {
        socket.write(outer(20));
      } else if (message.has(30)) {
        const nonce = Buffer.from([0x4b, 0x21]);
        const hash = createHash("sha256");
        [...keyParts(peer), ...keyParts(own), nonce].forEach((part) => hash.update(part));
        secret = hash.digest();
        tv.pin = (secret.subarray(0, 1).toString("hex") + nonce.toString("hex")).toUpperCase();
        pairingSocket = socket;
        socket.write(outer(31));
      } else if (message.has(40)) {
        const sent = parse(message.get(40)).get(1);
        if (!secret || !sent.equals(secret)) return socket.end(outer(41, bin(41), 402));
        tv.paired.add(peer.fingerprint256);
        tv.pin = "";
        socket.end(outer(41, bin(41, bin(1, secret))));
      }
    });
  });

  const control = await serve(tls, (socket, peer) => {
    if (!tv.paired.has(peer.fingerprint256)) return socket.destroy();
    tv.sessions++;
    socket.write(frame(bin(1, num(1, supported))));
    onFrames(socket, (message) => {
      if (message.has(1)) {
        tv.features = parse(message.get(1)).get(1) || 0;
        socket.write(frame(bin(2)));
      } else if (message.has(2)) {
        socket.write(Buffer.concat([
          frame(bin(20, bin(1, num(1, tv.ime)), bin(2, num(1, tv.field)))),
          frame(bin(40, num(1, 1))),
        ]));
      } else if (message.has(10)) {
        const code = parse(message.get(10)).get(1);
        tv.keys.push(code);
        if (code === 67) tv.text = tv.text.slice(0, -1);
      } else if (message.has(21)) {
        const batch = parse(message.get(21));
        const value = parse(parse(batch.get(3)).get(2)).get(3).toString();
        tv.texts.push({ ime: batch.get(1), field: batch.get(2), value });
        tv.text += value;
      } else if (message.has(90)) {
        tv.launched.push(parse(message.get(90)).get(1).toString());
      }
    });
  });

  return Object.assign(tv, {
    ports: { 6466: control.port, 6467: pairing.port },
    expirePin: () => pairingSocket?.end(),
    dropControl: control.drop,
    forget() {
      tv.paired.clear();
      control.drop();
    },
    close: () => Promise.all([pairing.close(), control.close()]),
  });
}
