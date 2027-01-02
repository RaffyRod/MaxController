import { pinHint } from "../src/logic/index.js";

const EXPIRED = new Set(["Pide el PIN otra vez", "PIN incorrecto. Pide uno nuevo.", "La TV no aceptó el emparejado"]);

export function pinExpired(reason) {
  return EXPIRED.has(String(reason || ""));
}

export function pinKeys(length) {
  return (length === 6 ? "1234567890ABCDEF" : "1234567890").split("");
}

export function cleanPin(value, length) {
  const upper = String(value || "").toUpperCase();
  return upper.replace(length === 6 ? /[^0-9A-F]/g : /\D/g, "").slice(0, length);
}

export function pairView(session, waiting, tx, say) {
  if (!session) return null;
  const pin = session.step === "pin";
  const android = session.found?.platform === "androidtv";
  const lg = session.found?.platform === "lg";
  return {
    title: pin ? tx("enterPin") : tx("confirmTv"),
    copy: waiting
      ? tx("askingPin")
      : pin
        ? say(pinHint(session.found))
        : session.step === "ready"
          ? tx("readyToSave")
          : tx("acceptPrompt"),
    pinHidden: !pin,
    confirmDisabled: waiting,
    confirmLabel: waiting ? tx("askingPinShort") : pin ? tx("confirmPin") : tx("accepted"),
    retryHidden: waiting || !pin || Boolean(session.pin),
    maxLength: android ? 6 : lg ? 8 : 4,
    inputMode: android ? "text" : "numeric",
    autocapitalize: android ? "characters" : "off",
    placeholder: android ? tx("pin6") : lg ? tx("pin8") : tx("pin4"),
  };
}
