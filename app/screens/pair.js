import { icon } from "../icons.js";
import { platformLabel } from "../nav.js";
import { haptic, runtime, tx, say } from "../runtime.js";
import { cleanPin, pairView, pinKeys } from "../pair-view.js";

let pinLength = 6;

export function resetPin(error = "", retry = false) {
  const input = document.querySelector("#pin-input");
  if (input) input.value = "";
  runtime.pairError = error;
  runtime.pairNeedsRetry = retry;
}

function renderCells() {
  const cells = document.querySelector("#pin-cells");
  const input = document.querySelector("#pin-input");
  if (!cells || !input) return;
  const value = input.value;
  cells.querySelectorAll("span").forEach((span) => span.remove());
  for (let i = 0; i < pinLength; i += 1) {
    const span = document.createElement("span");
    span.textContent = value[i] || "";
    span.classList.toggle("cur", i === value.length);
    span.setAttribute("aria-hidden", "true");
    cells.insertBefore(span, input);
  }
  const confirm = document.querySelector("#pair-confirm");
  if (confirm && !runtime.pairWaiting && !runtime.pairChecking) {
    confirm.disabled = runtime.pairNeedsRetry || value.length !== pinLength;
  }
}

function syncPin() {
  const input = document.querySelector("#pin-input");
  input.value = cleanPin(input.value, pinLength);
  if (runtime.pairError && !runtime.pairNeedsRetry && input.value) {
    runtime.pairError = "";
    renderPinMessage();
  }
  renderCells();
}

function renderPinMessage() {
  const field = document.querySelector("#pin-field");
  const msg = document.querySelector("#pin-msg");
  field.classList.toggle("bad", Boolean(runtime.pairError));
  msg.textContent = runtime.pairError ? say(runtime.pairError) : tx(pinLength === 6 ? "pinHelp6" : pinLength === 8 ? "pinHelp8" : "pinHelp4");
}

function renderPad() {
  const pad = document.querySelector("#pin-pad");
  if (pad.dataset.length === String(pinLength)) return;
  pad.dataset.length = String(pinLength);
  pad.classList.toggle("digits", pinLength !== 6);
  document.querySelector("#pin-cells")?.classList.toggle("long", pinLength === 8);
  pad.innerHTML = `${pinKeys(pinLength).map((key) => `<button data-pin-key="${key}">${key}</button>`).join("")}<button class="erase" data-pin-key="erase">${icon("backspace")}</button>`;
}

export function renderPair() {
  const waiting = runtime.pairWaiting;
  const session = runtime.wifiSession;
  const view = pairView(session, waiting, tx, say);
  if (!view) return;
  const title = document.querySelector("#pair-title");
  const device = document.querySelector("#pair-device");
  const copy = document.querySelector("#pair-copy");
  const field = document.querySelector("#pin-field");
  const confirm = document.querySelector("#pair-confirm");
  const retry = document.querySelector("#pair-retry");
  if (title) title.textContent = view.title;
  if (device) device.textContent = [...new Set([session.found?.name, platformLabel(session.found || {})].filter(Boolean))].join(" · ");
  if (copy) copy.textContent = view.copy;
  if (field) field.hidden = view.pinHidden;
  if (confirm) {
    confirm.disabled = view.confirmDisabled || runtime.pairChecking;
    confirm.textContent = runtime.pairChecking ? tx("checking") : view.confirmLabel;
  }
  if (retry) {
    retry.hidden = view.retryHidden || runtime.pairChecking;
    retry.classList.toggle("urgent", runtime.pairNeedsRetry);
  }
  const pad = document.querySelector("#pin-pad");
  if (pad) pad.hidden = view.pinHidden || waiting;
  const input = document.querySelector("#pin-input");
  if (input && !view.pinHidden) {
    pinLength = view.maxLength;
    input.maxLength = view.maxLength;
    input.inputMode = "none";
    input.autocapitalize = view.autocapitalize;
    input.value = cleanPin(input.value, pinLength);
    renderPad();
    pad.querySelector(".erase")?.setAttribute("aria-label", tx("erase"));
    renderPinMessage();
    renderCells();
  }
}

export function mountPair() {
  const input = document.querySelector("#pin-input");
  input?.addEventListener("input", syncPin);
  document.querySelector("#pin-pad")?.addEventListener("click", (event) => {
    const key = event.target.closest("[data-pin-key]")?.dataset.pinKey;
    if (!key || runtime.pairChecking || runtime.pairNeedsRetry) return;
    haptic();
    input.value = key === "erase" ? input.value.slice(0, -1) : input.value + key;
    syncPin();
  });
  document.querySelectorAll("[data-room-pick]").forEach((chip) => {
    chip.addEventListener("click", () => {
      const room = document.querySelector("#save-room");
      room.value = chip.textContent;
      markRoom(room.value);
    });
  });
}

function markRoom(value) {
  document.querySelectorAll("[data-room-pick]").forEach((chip) => chip.classList.toggle("on", chip.textContent === value));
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

let saving = null;

export function renderSave() {
  const name = document.querySelector("#save-name");
  const room = document.querySelector("#save-room");
  const pending = runtime.pendingDevice;
  if (!pending || !name || saving === pending) return;
  saving = pending;
  name.value = pending.name;
  if (room) {
    room.value = !pending.room || pending.room === "Sala" ? runtime.roomFilter || tx("living") : pending.room;
    markRoom(room.value);
  }
}
