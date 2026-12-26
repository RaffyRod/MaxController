import { runtime, tx, say } from "../runtime.js";
import { pairView } from "../pair-view.js";

export function renderPair() {
  const view = pairView(runtime.wifiSession, runtime.pairWaiting, tx, say);
  if (!view) return;
  const title = document.querySelector("#pair-title");
  const copy = document.querySelector("#pair-copy");
  const field = document.querySelector("#pin-field");
  const confirm = document.querySelector("#pair-confirm");
  const retry = document.querySelector("#pair-retry");
  if (title) title.textContent = view.title;
  if (copy) copy.textContent = view.copy;
  if (field) field.hidden = view.pinHidden;
  if (confirm) {
    confirm.disabled = view.confirmDisabled;
    confirm.textContent = view.confirmLabel;
  }
  if (retry) retry.hidden = view.retryHidden;
  const input = document.querySelector("#pin-input");
  if (input && !view.pinHidden) {
    input.maxLength = view.maxLength;
    input.inputMode = view.inputMode;
    input.autocapitalize = view.autocapitalize;
    input.placeholder = view.placeholder;
  }
}

export function renderProbe() {
  const copy = document.querySelector("#probe-copy");
  if (!copy || !runtime.irSession) return;
  if (runtime.irSession.step === "exhausted") {
    copy.textContent = tx("noCodeset");
    return;
  }
  copy.textContent = tx("probing", {
    label: runtime.irSession.codeset.label,
    index: runtime.irSession.index + 1,
    total: runtime.irSession.total,
  });
}

export function renderSave() {
  const name = document.querySelector("#save-name");
  const room = document.querySelector("#save-room");
  if (!runtime.pendingDevice || !name) return;
  name.value = runtime.pendingDevice.name;
  if (room) room.value = runtime.pendingDevice.room || tx("living");
}
