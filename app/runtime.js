import {
  activeDevice,
  catalogStatus,
  loadState,
  saveState,
  upsertDevice,
} from "../src/logic/index.js";
import { detectLang, localizeMessage, t } from "./i18n.js";
import { nativeHaptic } from "./native.js";

const storage = window.localStorage;

export const runtime = {
  app: document.querySelector(".app"),
  screens: [...document.querySelectorAll("[data-screen]")],
  toastEl: document.querySelector(".toast"),
  state: loadState(storage),
  wifiSession: null,
  irSession: null,
  pendingDevice: null,
  irKind: "tv",
  foundDevices: [],
  caps: { native: false, ir: false, bluetooth: false, localIp: "" },
  scanTransport: "wifi",
  confirmDelete: "",
  scanSeq: 0,
  pairWaiting: false,
  lang: detectLang(localStorage.getItem("pulso-lang"), navigator.language),
  irNote: "",
  roomFilter: "",
  roomMenuOpen: false,
  pairChecking: false,
  pairError: "",
  pairNeedsRetry: false,
  prefs: {
    haptics: storage.getItem("pulso-haptics") !== "off",
    swipe: storage.getItem("pulso-swipe") === "on",
    live: storage.getItem("pulso-live") === "on",
  },
  render: () => {},
  show: () => {},
};

export function tx(key, vars) {
  return t(runtime.lang, key, vars);
}

export function say(message) {
  return localizeMessage(runtime.lang, message);
}

export function persist() {
  saveState(storage, runtime.state);
}

export function setState(next) {
  runtime.state = next;
}

export function toast(msg) {
  if (!runtime.toastEl) return;
  runtime.toastEl.textContent = say(msg);
  runtime.toastEl.classList.add("on");
  clearTimeout(runtime.toastEl._t);
  runtime.toastEl._t = setTimeout(() => runtime.toastEl.classList.remove("on"), String(msg || "").length > 42 ? 4200 : 1800);
}

export function setPref(name, value) {
  runtime.prefs[name] = value;
  storage.setItem(`pulso-${name}`, value ? "on" : "off");
}

export function haptic() {
  if (runtime.prefs.haptics) nativeHaptic();
}

/** Shows a short confirmation in place inside the active screen header. */
export function feedback(label) {
  const el = document.querySelector(".screen.on [data-feedback]");
  if (!el || !label) return;
  el.textContent = label;
  const box = el.parentElement;
  box.classList.add("on");
  clearTimeout(box._t);
  box._t = setTimeout(() => box.classList.remove("on"), 900);
}

export function current() {
  return activeDevice(runtime.state);
}

export function catalogNotes() {
  return catalogStatus(runtime.state);
}

export function saveDevice(device) {
  runtime.state = upsertDevice(runtime.state, device);
  persist();
}
