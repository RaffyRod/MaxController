import { appTarget } from "./catalog.js";
import { applyAcCommand, encodeAcFrame } from "./ac.js";
import { patternFor } from "./ir.js";

function codesetOf(device, catalog) {
  return catalog?.codesets?.find((item) => item.id === device.codesetId) || null;
}

export function sendCommand(device, command, catalog) {
  if (!device) return { ok: false, message: "No hay dispositivo activo" };
  const codeset = codesetOf(device, catalog);
  const ir = device.transport === "ir" ? patternFor(codeset, command) : null;

  if (device.kind === "ac") {
    const acState = applyAcCommand(device.acState, command);
    return {
      ok: true,
      device: { ...device, acState },
      payload: { ...encodeAcFrame(device.brand, device.codesetId, acState), ...ir, command },
      message: acState.power ? `AC ${acState.temp}°` : "AC apagado",
    };
  }

  return {
    ok: true,
    device,
    payload: {
      transport: device.transport,
      codesetId: device.codesetId,
      host: device.host,
      platform: device.platform,
      token: device.token,
      command,
      ...ir,
    },
    message: command,
  };
}

export function launchApp(device, catalog, appId) {
  if (!device) return { ok: false, message: "No hay TV activa" };
  if (device.kind !== "tv") return { ok: false, message: "Solo una TV abre apps" };
  if (device.transport !== "wifi") {
    return { ok: false, message: device.transport === "bluetooth" ? "Esta TV Bluetooth no abre apps" : "Esta TV solo recibe IR y no abre apps" };
  }
  const target = appTarget(catalog, appId, device.platform);
  if (!target) return { ok: false, message: "Esa app no está en el catálogo" };
  return {
    ok: true,
    device,
    payload: { host: device.host, platform: device.platform, token: device.token, appId, target },
    message: `Abrir ${catalog.apps[appId].label}`,
  };
}

export function sendText(device, text) {
  if (!device || device.kind !== "tv") return { ok: false, message: "No hay TV activa" };
  if (device.transport !== "wifi" && device.transport !== "bluetooth") return { ok: false, message: "El teclado necesita Wi-Fi" };
  const value = String(text || "");
  if (!value.trim() && value !== " ") return { ok: false, message: "Escribe algo para buscar" };
  return {
    ok: true,
    device,
    payload: { host: device.host, platform: device.platform, token: device.token, transport: device.transport, command: "text", text: value.trim() ? value.trim() : value },
    message: "Texto enviado a la TV",
  };
}
