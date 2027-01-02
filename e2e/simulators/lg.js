import { createHash } from "node:crypto";
import http from "node:http";
import { description, ssdpReply } from "./server.js";

const GUIDE = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

function acceptKey(key) {
  return createHash("sha1").update(key + GUIDE).digest("base64");
}

function encode(text) {
  const data = Buffer.from(text);
  if (data.length < 126) return Buffer.concat([Buffer.from([0x81, data.length]), data]);
  const head = Buffer.alloc(4);
  head[0] = 0x81;
  head[1] = 126;
  head.writeUInt16BE(data.length, 2);
  return Buffer.concat([head, data]);
}

/** Reads masked client websocket frames and calls onText for each text payload. */
function attachReader(socket, onText) {
  let pending = Buffer.alloc(0);
  socket.on("data", (chunk) => {
    pending = Buffer.concat([pending, chunk]);
    while (pending.length >= 2) {
      const opcode = pending[0] & 0x0f;
      const masked = (pending[1] & 0x80) !== 0;
      let length = pending[1] & 0x7f;
      let offset = 2;
      if (length === 126) {
        if (pending.length < 4) return;
        length = pending.readUInt16BE(2);
        offset = 4;
      }
      const maskBytes = masked ? 4 : 0;
      if (pending.length < offset + maskBytes + length) return;
      const mask = masked ? pending.subarray(offset, offset + 4) : null;
      const start = offset + maskBytes;
      const data = Buffer.from(pending.subarray(start, start + length));
      pending = pending.subarray(start + length);
      if (mask) for (let i = 0; i < data.length; i += 1) data[i] ^= mask[i % 4];
      if (opcode === 0x8) socket.end();
      else if (opcode === 0x9) socket.write(Buffer.from([0x8a, 0]));
      else if (opcode === 0x1) onText(data.toString("utf8"));
    }
  });
}

/** Simulates an LG webOS TV that asks for on-screen approval or an 8-digit PIN. */
export async function createLg({ name = "LG webOS", pairing = "PROMPT", port = 0 } = {}) {
  const lg = {
    platform: "lg",
    name,
    pairing,
    pin: "",
    prompt: false,
    manifest: false,
    key: "lg-client-key",
    keys: [],
    launched: [],
    text: "",
    powered: true,
    clients: new Set(),
  };

  const send = (socket, message) => socket.write(encode(JSON.stringify(message)));

  const registered = (socket, id) => {
    lg.prompt = false;
    lg.pin = "";
    send(socket, { type: "registered", id, payload: { "client-key": lg.key } });
  };

  const onMain = (socket, raw) => {
    const message = JSON.parse(raw);
    if (message.type === "register") {
      lg.manifest = Boolean(message.payload?.manifest?.signed);
      const clientKey = message.payload?.["client-key"] || "";
      if (clientKey === lg.key) {
        registered(socket, message.id);
        return;
      }
      if (lg.pairing === "PIN") {
        lg.pin = "48291736";
        send(socket, { type: "response", id: message.id, payload: { pairingType: "PIN", returnValue: true } });
        return;
      }
      lg.prompt = true;
      socket.pairId = message.id;
      send(socket, { type: "response", id: message.id, payload: { pairingType: "PROMPT", returnValue: true } });
      return;
    }
    if (message.uri === "ssap://pairing/setPin") {
      if (message.payload?.pin !== lg.pin) {
        send(socket, { type: "error", id: message.id, error: "invalid pin" });
        return;
      }
      registered(socket, message.id);
      return;
    }
    if (message.uri === "ssap://com.webos.service.networkinput/getPointerInputSocket") {
      send(socket, { type: "response", id: message.id, payload: { socketPath: `ws://127.0.0.1/pointer`, returnValue: true } });
      return;
    }
    if (message.uri === "ssap://system.launcher/launch") {
      lg.launched.push(message.payload?.id || "");
      send(socket, { type: "response", id: message.id, payload: { returnValue: true } });
      return;
    }
    if (message.uri === "ssap://com.webos.service.ime/insertText") {
      lg.text += message.payload?.text || "";
      send(socket, { type: "response", id: message.id, payload: { returnValue: true } });
      return;
    }
    if (message.uri === "ssap://com.webos.service.ime/deleteCharacters") {
      lg.text = lg.text.slice(0, -1);
      send(socket, { type: "response", id: message.id, payload: { returnValue: true } });
      return;
    }
    if (message.uri === "ssap://system/turnOff") {
      lg.powered = false;
      send(socket, { type: "response", id: message.id, payload: { returnValue: true } });
      return;
    }
    send(socket, { type: "response", id: message.id, payload: { returnValue: true } });
  };

  const server = http.createServer((req, res) => {
    if (req.url === "/description.xml") {
      res.writeHead(200, { "content-type": "text/xml" });
      res.end(description({ friendlyName: lg.name, manufacturer: "LG Electronics", modelName: "LG webOS TV LF595B" }));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.on("upgrade", (req, socket) => {
    const key = req.headers["sec-websocket-key"];
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`);
    lg.clients.add(socket);
    socket.on("close", () => lg.clients.delete(socket));
    const pointer = (req.url || "").startsWith("/pointer");
    attachReader(socket, (text) => {
      if (pointer) {
        const name = text.match(/name:([A-Z0-9]+)/)?.[1];
        if (name) lg.keys.push(name);
        return;
      }
      onMain(socket, text);
    });
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });

  lg.accept = () => {
    for (const socket of lg.clients) {
      if (socket.pairId) registered(socket, socket.pairId);
    }
  };
  lg.ports = { 3000: server.address().port };
  lg.ssdp = (host) => ssdpReply(host, 3000, "urn:lge-com:service:webos-second-screen:1", "Linux/3.0.13 UPnP/1.0 LG webOS TV");
  lg.close = () => {
    lg.clients.forEach((socket) => socket.destroy());
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  };
  return lg;
}
