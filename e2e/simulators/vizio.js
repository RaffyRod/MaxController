import { listen } from "./server.js";

const result = (RESULT, extra = {}) => [200, { STATUS: { RESULT }, ...extra }];

/** Simulates the Vizio SmartCast API on port 7345. */
export async function createVizio({ tls }) {
  const vizio = { platform: "vizio", name: "Vizio", pin: "", tokens: new Set(), keys: [], launched: [], text: "" };
  const server = await listen(({ url, body, headers }) => {
    const data = body ? JSON.parse(body) : {};
    const route = url.pathname;
    if (route === "/pairing/start") {
      if (vizio.blocked) return result("BLOCKED");
      vizio.pin = "4321";
      return result("SUCCESS", { ITEM: { PAIRING_REQ_TOKEN: 123456, CHALLENGE_TYPE: 1 } });
    }
    if (route === "/pairing/cancel") {
      vizio.blocked = false;
      return result("SUCCESS");
    }
    if (route === "/pairing/pair") {
      if (data.RESPONSE_VALUE !== vizio.pin) return result("CHALLENGE_INCORRECT");
      vizio.tokens.add("vizioauth");
      return result("SUCCESS", { ITEM: { AUTH_TOKEN: "vizioauth" } });
    }
    if (!vizio.tokens.has(headers.auth)) return result("REQUIRES_PAIRING");
    if (route === "/state/device/power_mode") return result("SUCCESS", { ITEMS: [{ VALUE: 1 }] });
    if (route === "/key_command/") {
      for (const key of data.KEYLIST) {
        if (key.CODESET === 0) vizio.text += String.fromCharCode(key.CODE);
        else vizio.keys.push(`${key.CODESET}:${key.CODE}`);
      }
      return result("SUCCESS");
    }
    if (route === "/app/launch") {
      vizio.launched.push(`${data.VALUE.NAME_SPACE}:${data.VALUE.APP_ID}`);
      return result("SUCCESS");
    }
    return result("URI_NOT_FOUND");
  }, { tls });
  return Object.assign(vizio, { ports: { 7345: server.port }, requests: server.requests, close: server.close });
}
