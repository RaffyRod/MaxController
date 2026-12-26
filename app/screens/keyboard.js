import { sendText } from "../../src/logic/index.js";
import { NUMBER_KEYS, SYMBOL_KEYS, letterKeys } from "../keyboard-layout.js";
import { current, toast, tx } from "../runtime.js";

let shiftOn = false;
let symbolsOn = false;

function fillKeys(id, keys) {
  const root = document.querySelector(id);
  if (!root) return;
  root.replaceChildren(...keys.map((key) => {
    const button = document.createElement("button");
    button.className = "key";
    button.dataset.key = key;
    button.textContent = key;
    return button;
  }));
}

function renderLetters() {
  fillKeys("#key-letters", letterKeys(shiftOn));
  document.querySelector("#key-shift")?.classList.toggle("on", shiftOn);
}

function renderSymbols() {
  const pad = document.querySelector("#key-symbols-pad");
  const letters = document.querySelector("#key-letters");
  if (pad) pad.hidden = !symbolsOn;
  if (letters) letters.hidden = symbolsOn;
  document.querySelector("#key-symbols")?.classList.toggle("on", symbolsOn);
  if (symbolsOn) fillKeys("#key-symbols-pad", SYMBOL_KEYS);
}

export function mountKeyboard(dispatch) {
  fillKeys("#key-nums", NUMBER_KEYS);
  renderLetters();
  renderSymbols();

  document.querySelector("#key-shift")?.addEventListener("click", () => {
    shiftOn = !shiftOn;
    renderLetters();
  });
  document.querySelector("#key-symbols")?.addEventListener("click", () => {
    symbolsOn = !symbolsOn;
    renderSymbols();
  });

  document.addEventListener("click", (event) => {
    const keyBtn = event.target.closest("[data-key]");
    if (!keyBtn) return;
    const device = current();
    const result = sendText(device, keyBtn.dataset.key);
    toast(result.ok ? keyBtn.dataset.key.trim() || tx("spaceToast") : result.message);
    if (result.ok) dispatch(device, { ...result.payload, command: "text" });
  });

  document.querySelector("#key-send")?.addEventListener("click", (event) => {
    event.stopPropagation();
    const input = document.querySelector('[data-screen="teclado"] input');
    const device = current();
    const result = sendText(device, input?.value || "");
    toast(result.message);
    if (result.ok) dispatch(device, { ...result.payload, command: "text" });
  });
}

