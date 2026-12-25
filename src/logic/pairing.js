import { codesetsFor } from "./catalog.js";
import { createDevice } from "./store.js";

export function beginWifiPair(found) {
  if (found.pair === "none") {
    return { step: "ready", found, token: `roku-${found.id}` };
  }
  if (found.pair === "pin") {
    return { step: "pin", found, pin: found.pin || "" };
  }
  return { step: "approve", found };
}

export function confirmWifiPair(session, input = "") {
  if (session.step === "approve") {
    return {
      step: "ready",
      found: session.found,
      token: `${session.found.platform}-token`,
    };
  }
  if (session.step === "pin") {
    if (session.pin && String(input).trim().toUpperCase() !== String(session.pin).toUpperCase()) {
      return { ...session, error: "PIN incorrecto" };
    }
    return {
      step: "ready",
      found: session.found,
      token: `${session.found.platform}-token`,
    };
  }
  return session;
}

export function deviceFromWifi(session, room = "Sala") {
  if (session.step !== "ready") throw new Error("El emparejado Wi-Fi no terminó");
  const found = session.found;
  return createDevice({
    name: found.name,
    room,
    kind: found.kind,
    brand: found.brand,
    transport: "wifi",
    platform: found.platform,
    host: found.host,
    token: session.token,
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
