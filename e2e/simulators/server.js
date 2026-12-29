import http from "node:http";
import https from "node:https";

/** Starts an HTTP or HTTPS handler on loopback and records every request. */
export async function listen(handler, { tls, port = 0, host = "127.0.0.1" } = {}) {
  const requests = [];
  const sockets = new Set();
  const onRequest = async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = req.url;
    const request = {
      method: req.method,
      url: new URL(raw, "http://sim"),
      raw,
      body: Buffer.concat(chunks).toString("utf8"),
      headers: req.headers,
    };
    requests.push(request);
    const [status, payload, type] = (await handler(request)) || [404, ""];
    const json = payload !== null && typeof payload === "object";
    res.writeHead(status, { "content-type": type || (json ? "application/json" : "text/plain") });
    res.end(json ? JSON.stringify(payload) : payload ?? "");
  };
  const server = tls ? https.createServer(tls, onRequest) : http.createServer(onRequest);
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  server.on("tlsClientError", () => {});
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  return {
    port: server.address().port,
    requests,
    close() {
      sockets.forEach((socket) => socket.destroy());
      server.closeAllConnections?.();
      return new Promise((resolve) => server.close(resolve));
    },
  };
}

/** Builds an SSDP reply whose LOCATION serves a description document. */
export function ssdpReply(host, port, target, server) {
  return `HTTP/1.1 200 OK\r\nLOCATION: http://${host}:${port}/description.xml\r\nST: ${target}\r\nSERVER: ${server}\r\n\r\n`;
}

export function description({ friendlyName, manufacturer, modelName }) {
  return `<?xml version="1.0"?><root><device><friendlyName>${friendlyName}</friendlyName><manufacturer>${manufacturer}</manufacturer><modelName>${modelName}</modelName></device></root>`;
}
