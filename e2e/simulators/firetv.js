import { randomBytes } from "node:crypto";
import { description, listen, ssdpReply } from "./server.js";

const API_KEY = "0987654321";
const COMMON = ["dpad_up", "dpad_down", "dpad_left", "dpad_right", "select", "home", "back", "menu", "sleep", "power"];
const TV_ONLY = ["volume_up", "volume_down", "mute", "epg"];

export const FIRE_APPS = [
  { name: "Netflix", appId: "com.netflix.ninja" },
  { name: "YouTube", appId: "com.amazon.firetv.youtube" },
  { name: "Disney+", appId: "com.disney.disneyplus" },
  { name: "HBO Max", appId: "com.wbd.max.other" },
];

const ok = () => [200, { description: "OK" }];
const fail = (status, text) => [status, { description: text }];

/** Simulates a Fire TV stick or television: DIAL on 8009 and the remote REST API on 8080. */
export async function createFireTv({ tls, profile = "stick", name, manufacturer = "Amazon", apps = FIRE_APPS, keyboard = true, dialPort = 0, apiPort = 0, bind } = {}) {
  const stick = profile === "stick";
  const actions = new Set(stick ? COMMON : [...COMMON, ...TV_ONLY]);
  const fire = {
    platform: "firetv",
    profile,
    name: name || (stick ? "Fire TV Stick" : "Fire TV Sala"),
    apps,
    keyboard,
    running: false,
    pin: "",
    pinRequests: 0,
    tokens: new Set(),
    keys: [],
    held: new Set(),
    text: "",
    launched: [],
    media: [],
    volume: 10,
    muted: false,
    gate: null,
    hidePin: false,
    refuseDisplay: 0,
  };

  const dial = await listen(({ method, url }) => {
    if (url.pathname === "/description.xml") return [200, description({ friendlyName: fire.name, manufacturer, modelName: stick ? "AFTSSS" : "AFTDCT31" }), "text/xml"];
    if (url.pathname !== "/apps/FireTVRemote") return [404, ""];
    if (method === "POST") {
      fire.running = true;
      return [201, ""];
    }
    const state = fire.running ? "running" : "stopped";
    return [200, `<?xml version="1.0" encoding="UTF-8"?><service xmlns="urn:dial-multiscreen-org:schemas:dial" dialVer="2.2.1"><name>FireTVRemote</name><options allowStop="true"/><state>${state}</state></service>`, "text/xml"];
  }, { port: dialPort, host: bind });

  const api = await listen(async ({ url, body, headers }) => {
    if (headers["x-api-key"] !== API_KEY) return fail(403, "Request unauthorized, invalid api key");
    const route = url.pathname;
    const data = body ? JSON.parse(body) : {};
    if (route === "/v1/FireTV/pin/display") {
      if (fire.gate) await fire.gate;
      fire.pinRequests++;
      if (fire.hidePin) return fail(500, "Unable to display");
      if (fire.refuseDisplay > 0) {
        fire.refuseDisplay--;
        return fail(503, "Busy");
      }
      fire.pin = String(1000 + Math.floor(Math.random() * 9000));
      return ok();
    }
    if (route === "/v1/FireTV/pin/verify") {
      if (!fire.pin || data.pin !== fire.pin) return [200, { description: "" }];
      const token = randomBytes(4).toString("hex");
      fire.tokens.add(token);
      fire.pin = "";
      return [200, { description: token }];
    }
    if (!fire.tokens.has(headers["x-client-token"])) return fail(403, "Request unauthorized, contains invalid client token");

    if (route === "/v1/FireTV/status") return fire.noStatus ? fail(404, "Not found") : [200, { turnstileVersion: "1.0.0", osVersion: "Fire OS 8" }];
    if (route === "/v1/FireTV") {
      const action = url.searchParams.get("action");
      if (!action) return [200, { isEpgSupported: !stick, isVolumeControlsSupported: !stick }];
      if (!actions.has(action)) return fail(400, "Bad arguments");
      const edge = data.keyActionType;
      if (edge === "keyUp") {
        fire.held.delete(action);
        return ok();
      }
      if (edge === "keyDown") fire.held.add(action);
      fire.keys.push(action);
      if (action === "volume_up") fire.volume++;
      if (action === "volume_down") fire.volume--;
      if (action === "mute") fire.muted = !fire.muted;
      return ok();
    }
    if (route === "/v1/FireTV/properties") return [200, { deviceCategory: stick ? "STICK" : "FTVE", volumeSupport: stick ? "NotSupported" : "Supported" }];
    if (route === "/v1/FireTV/appsV2") return [200, fire.apps.map((app) => ({ isInstalled: true, ...app }))];
    if (route.startsWith("/v1/FireTV/app/")) {
      const id = route.slice("/v1/FireTV/app/".length);
      const installed = id === "com.amazon.firebat" || fire.apps.some((app) => app.appId === id && app.isInstalled !== false);
      if (!installed) return fail(400, "App not found");
      fire.launched.push(id);
      return ok();
    }
    if (route === "/v1/FireTV/keyboard") {
      if (!fire.keyboard) return fail(404, "Not found");
      fire.text += data.text || "";
      return [200, { state: "text", mode: "text", text: fire.text }];
    }
    if (route === "/v1/FireTV/text") {
      fire.text += data.text || "";
      return ok();
    }
    if (route === "/v1/media") {
      const action = url.searchParams.get("action");
      fire.media.push(action === "scan" ? data.direction : action);
      return ok();
    }
    return fail(404, "Not found");
  }, { tls, port: apiPort, host: bind });

  return Object.assign(fire, {
    ports: { 8009: dial.port, 8080: api.port },
    requests: api.requests,
    pair() {
      const token = randomBytes(4).toString("hex");
      fire.tokens.add(token);
      return token;
    },
    ssdp: (host) => ssdpReply(host, 8009, "urn:dial-multiscreen-org:service:dial:1", "Linux/4.9 UPnP/1.0"),
    close: () => Promise.all([dial.close(), api.close()]),
  });
}
