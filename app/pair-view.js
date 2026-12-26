import { pinHint } from "../src/logic/index.js";

export function pairView(session, waiting, tx, say) {
  if (!session) return null;
  const pin = session.step === "pin";
  const android = session.found?.platform === "androidtv";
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
    maxLength: android ? 6 : 4,
    inputMode: android ? "text" : "numeric",
    autocapitalize: android ? "characters" : "off",
    placeholder: android ? tx("pin6") : tx("pin4"),
  };
}
