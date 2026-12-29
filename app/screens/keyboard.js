import { sendCommand, sendText } from "../../src/logic/index.js";
import { supportsCommand } from "../commands.js";
import { keyRows } from "../keyboard-layout.js";
import { feedback, haptic, runtime, say, toast, tx } from "../runtime.js";
import { tvDevice } from "./control.js";

let shiftOn = false;
let layer = "abc";

function renderKeys() {
  const root = document.querySelector("#kb-keys");
  if (!root) return;
  root.className = `keys ${layer}`;
  root.replaceChildren(
    ...keyRows(layer, shiftOn).map((row) => {
      const line = document.createElement("div");
      line.className = "krow";
      row.forEach((key) => {
        const button = document.createElement("button");
        button.className = "key";
        button.dataset.key = key;
        button.textContent = key;
        line.append(button);
      });
      return line;
    }),
  );
  const shift = document.querySelector("#key-shift");
  shift.setAttribute("aria-pressed", String(shiftOn));
  shift.disabled = layer !== "abc";
  document.querySelectorAll("[data-layer]").forEach((btn) => {
    const on = btn.dataset.layer === layer;
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", String(on));
  });
}

export function mountKeyboard(dispatch) {
  const input = document.querySelector("#kb-input");
  const phone = document.querySelector("#key-phone");
  renderKeys();

  const send = (text) => {
    const device = tvDevice();
    const result = sendText(device, text);
    if (!result.ok) {
      toast(result.message);
      return false;
    }
    dispatch(device, { ...result.payload, command: "text" });
    return true;
  };

  const syncSend = () => {
    document.querySelector("#key-send").hidden = runtime.prefs.live;
  };
  syncSend();
  runtime.syncKeyboard = syncSend;

  document.querySelector("#key-shift").addEventListener("click", () => {
    shiftOn = !shiftOn;
    renderKeys();
  });

  document.querySelector('[data-screen="teclado"]').addEventListener("click", (event) => {
    const layerBtn = event.target.closest("[data-layer]");
    if (layerBtn) {
      layer = layerBtn.dataset.layer;
      renderKeys();
      return;
    }
    const keyBtn = event.target.closest("[data-key]");
    if (!keyBtn) return;
    const key = keyBtn.dataset.key;
    haptic();
    if (runtime.prefs.live) {
      if (!send(key)) return;
      feedback(key.trim() || tx("spaceToast"));
    }
    input.value += key;
    input.scrollLeft = input.scrollWidth;
    if (shiftOn && layer === "abc" && key !== " ") {
      shiftOn = false;
      renderKeys();
    }
  });

  document.querySelector("#key-del").addEventListener("click", () => {
    haptic();
    input.value = Array.from(input.value).slice(0, -1).join("");
    const device = tvDevice();
    if (!runtime.prefs.live || !device) return;
    if (!supportsCommand(device, "delete", runtime.state.catalog)) {
      toast("La TV no aceptó ese botón");
      return;
    }
    const result = sendCommand(device, "delete", runtime.state.catalog);
    if (result.ok) dispatch(device, result.payload);
  });

  const submit = () => {
    if (runtime.prefs.live) return;
    if (!send(input.value)) return;
    haptic();
    feedback(say("Texto enviado a la TV"));
    input.value = "";
  };
  document.querySelector("#key-send").addEventListener("click", submit);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") submit();
  });

  let before = "";
  input.addEventListener("beforeinput", () => {
    before = input.value;
  });
  input.addEventListener("input", () => {
    if (!runtime.prefs.live) return;
    const added = input.value.startsWith(before) ? input.value.slice(before.length) : "";
    if (added) send(added);
  });

  const phoneMode = (on) => {
    input.inputMode = on ? "text" : "none";
    document.querySelector('[data-screen="teclado"]').classList.toggle("phone-kb", on);
    phone.dataset.i18n = on ? "remoteKeyboard" : "phoneKeyboard";
    phone.textContent = tx(phone.dataset.i18n);
  };
  phone.addEventListener("click", () => {
    const on = input.inputMode === "none";
    input.blur();
    phoneMode(on);
    if (on) input.focus();
  });
  runtime.resetKeyboard = () => {
    if (input.inputMode !== "none") phoneMode(false);
  };
}
