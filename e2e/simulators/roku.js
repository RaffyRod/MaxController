import { listen } from "./server.js";

const KEYS = new Set([
  "Home", "Rev", "Fwd", "Play", "Select", "Left", "Right", "Down", "Up", "Back", "InstantReplay", "Info", "Backspace", "Search", "Enter",
  "VolumeDown", "VolumeMute", "VolumeUp", "PowerOff", "ChannelUp", "ChannelDown",
  "InputTuner", "InputHDMI1", "InputHDMI2", "InputHDMI3", "InputHDMI4", "InputAV1",
]);

export const ROKU_APPS = {
  12: "Netflix",
  837: "YouTube",
  13: "Prime Video",
  291097: "Disney Plus",
  61322: "Max",
};

/** Simulates a Roku TV exposing the External Control Protocol on port 8060. */
export async function createRoku({ name = "Roku Sala", vendor = "JVC", limited = false, apps = ROKU_APPS, port = 0, bind } = {}) {
  const roku = { platform: "roku", name, vendor, limited, apps, keys: [], text: "", active: "home", launched: [], volume: 20, muted: false };

  const server = await listen(({ method, url, raw }) => {
    const route = url.pathname;
    if (route === "/description.xml") {
      return [200, `<root><device><friendlyName>${roku.name}</friendlyName><manufacturer>${roku.vendor}</manufacturer><modelName>Roku TV</modelName></device></root>`, "text/xml"];
    }
    if (method === "GET" && route === "/query/device-info") {
      return [200, `<device-info><vendor-name>${roku.vendor}</vendor-name><model-name>${roku.vendor} • Roku TV</model-name><friendly-device-name>${roku.name}</friendly-device-name><software-version>15.0.0</software-version><is-tv>true</is-tv><power-mode>PowerOn</power-mode></device-info>`, "text/xml"];
    }
    if (method === "GET" && route === "/query/active-app") return [200, `<active-app><app>${roku.apps[roku.active] || "Home"}</app></active-app>`, "text/xml"];
    if (roku.limited && !route.startsWith("/launch/")) return [403, "ECP command not allowed in Limited mode."];
    if (method === "GET" && route === "/query/apps") {
      return [200, `<apps>${Object.entries(roku.apps).map(([id, label]) => `<app id="${id}">${label}</app>`).join("")}</apps>`, "text/xml"];
    }
    if (method === "POST" && raw.startsWith("/keypress/")) {
      const key = decodeURIComponent(raw.slice("/keypress/".length));
      if (key.startsWith("Lit_")) {
        roku.text += key.slice(4);
        roku.keys.push(key);
        return [200, ""];
      }
      if (!KEYS.has(key)) return [404, ""];
      roku.keys.push(key);
      if (key === "Home") roku.active = "home";
      if (key === "Backspace") roku.text = roku.text.slice(0, -1);
      if (key === "VolumeUp") roku.volume++;
      if (key === "VolumeDown") roku.volume--;
      if (key === "VolumeMute") roku.muted = !roku.muted;
      return [200, ""];
    }
    if (method === "POST" && route.startsWith("/launch/")) {
      const id = route.slice("/launch/".length);
      if (!roku.apps[id]) return [404, ""];
      roku.active = id;
      roku.launched.push(id);
      return [200, ""];
    }
    return [404, ""];
  }, { port, host: bind });

  return Object.assign(roku, {
    ports: { 8060: server.port },
    requests: server.requests,
    ssdp: (host) => `HTTP/1.1 200 OK\r\nLOCATION: http://${host}:8060/description.xml\r\nST: roku:ecp\r\nSERVER: Roku/15.0.0 UPnP/1.0 Roku/15.0.0\r\nUSN: uuid:roku:ecp:X00000\r\n\r\n`,
    close: server.close,
  });
}
