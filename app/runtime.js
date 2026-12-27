import {
  activeDevice,
  catalogStatus,
  loadState,
  saveState,
  upsertDevice,
} from "../src/logic/index.js";
import { detectLang, localizeMessage, t } from "./i18n.js";
import { greetingKey } from "./nav.js";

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
  remoteBusy: false,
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

export function greetingText() {
  return tx(greetingKey(new Date().getHours()));
}
