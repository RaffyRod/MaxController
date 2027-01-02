import { codesetsFor } from "./catalog.js";
import { createDevice } from "./store.js";

const PIN_PLATFORMS = new Set(["firetv", "androidtv", "vizio"]);

export function usesPinPair(found) {
  return found?.pair === "pin" || PIN_PLATFORMS.has(found?.platform);
}

export function pinHint(found) {
  if (found?.pin) return `La TV muestra ${found.pin}.`;
  if (found?.platform === "androidtv") return "Mira la TV. Debe salir un código de 6 caracteres.";
  if (found?.platform === "lg") return "Mira la TV. Debe salir un PIN de 8 números.";
  return "Mira la TV. Debe salir un PIN de 4 números.";
}

export function pinReady(found, input = "") {
  const entered = String(input).trim();
  if (!entered) return "Escribe el PIN de la TV";
  if (found?.platform === "androidtv" && !/^[0-9a-fA-F]{6}$/.test(entered)) return "PIN incorrecto";
  if ((found?.platform === "firetv" || found?.platform === "vizio") && !/^\d{4}$/.test(entered)) return "PIN incorrecto";
  if (found?.platform === "lg" && !/^\d{8}$/.test(entered)) return "PIN incorrecto";
  return "";
}

export function wifiLinked(device) {
  if (device?.transport === "bluetooth") return Boolean(device.token);
  if (!device || device.transport !== "wifi") return true;
  if (device.demo) return Boolean(device.token);
  if (device.platform === "lg") {
    const key = String(device.token || "").trim();
    return key.length > 0 && key !== "lg-token";
  }
  if (!PIN_PLATFORMS.has(device.platform)) return true;
  const token = String(device.token || "").trim();
  return token.length > 0 && token !== `${device.platform}-token` && !token.endsWith("-token");
}

export function foundFromSaved(device) {
  if (!device?.host) throw new Error("Falta la TV guardada");
  const pin = usesPinPair(device);
  const approve = device.platform === "samsung" || device.platform === "lg" || device.transport === "bluetooth";
  return {
    id: device.id,
    name: device.name,
    brand: device.brand,
    kind: device.kind || "tv",
    platform: device.platform,
    transport: device.transport,
    host: device.host,
    pair: pin ? "pin" : approve ? "approve" : "none",
    demo: Boolean(device.demo),
  };
}

export function beginWifiPair(found) {
  if (usesPinPair(found)) {
    return { step: "pin", found, pin: found.pin || "" };
  }
  if (found?.platform === "samsung" || found?.platform === "lg" || found?.pair === "approve") {
    return { step: "approve", found };
  }
  return { step: "ready", found, token: `${found?.platform || "wifi"}-${found?.id || "tv"}` };
}

export function confirmWifiPair(session, input = "") {
  if (session.step === "approve") {
    if (usesPinPair(session.found)) {
      return { ...session, step: "pin", error: "Escribe el PIN de la TV" };
    }
    return {
      step: "ready",
      found: session.found,
      token: pairToken(session.found),
    };
  }
  if (session.step === "pin") {
    const entered = String(input).trim();
    const formatError = pinReady(session.found, entered);
    if (formatError) return { ...session, error: formatError };
    if (!session.pin) return { ...session, error: "Falta verificar el PIN con la TV" };
    if (entered.toUpperCase() !== String(session.pin).toUpperCase()) {
      return { ...session, error: "PIN incorrecto" };
    }
    return {
      step: "ready",
      found: session.found,
      token: pairToken(session.found),
    };
  }
  return session;
}

function pairToken(found) {
  if (found?.platform === "lg") return "lg-browser";
  return `${found?.platform || "wifi"}-token`;
}

export function deviceFromWifi(session, room = "Sala") {
  if (session.step !== "ready") throw new Error("El emparejado Wi-Fi no terminó");
  const found = session.found;
  const device = createDevice({
    name: found.name,
    room,
    kind: found.kind,
    brand: found.brand,
    transport: "wifi",
    platform: found.platform,
    host: found.host,
    token: session.token,
    demo: Boolean(found.demo),
  });
  if (!wifiLinked(device)) throw new Error("La TV no quedó emparejada");
  return device;
}

export function deviceFromBluetooth(found, room = "Sala") {
  if (!found?.host) throw new Error("Falta el dispositivo Bluetooth");
  return createDevice({
    name: found.name,
    room,
    kind: found.kind || "tv",
    brand: found.brand || "Bluetooth",
    transport: "bluetooth",
    platform: "bluetooth",
    host: found.host,
    token: `bt-${found.host}`,
    demo: Boolean(found.demo),
  });
}

export function beginIrProbe(catalog, kind, brand) {
  const sets = codesetsFor(catalog, kind, brand);
  if (!sets.length) throw new Error("No hay firmas para esa marca");
  return {
    step: "probe",
    kind,
    brand,
    index: 0,
    codeset: sets[0],
    total: sets.length,
  };
}

export function answerIrProbe(catalog, session, responded) {
  if (responded) {
    return { ...session, step: "ready" };
  }
  const sets = codesetsFor(catalog, session.kind, session.brand);
  const next = session.index + 1;
  if (next >= sets.length) {
    return { ...session, step: "exhausted" };
  }
  return {
    ...session,
    index: next,
    codeset: sets[next],
    step: "probe",
  };
}

export function deviceFromIr(session, name, room = "Sala") {
  if (session.step !== "ready") throw new Error("La prueba IR no terminó");
  return createDevice({
    name: name || `${session.brand} ${session.kind === "ac" ? "AC" : session.kind === "audio" ? "Radio" : "TV"}`,
    room,
    kind: session.kind,
    brand: session.brand,
    transport: "ir",
    codesetId: session.codeset.id,
  });
}
