import { supportsCommand } from "../commands.js";
import { catalogNotes, current, runtime, say, tx } from "../runtime.js";
import { displayRoom } from "../nav.js";
import { appsMarkup, linkMeta, mutePrefsMarkup } from "../views.js";

const FAN_KEYS = { auto: "fanAuto", low: "fanLow", mid: "fanMid", high: "fanHigh" };

export function tvDevice() {
  const device = current();
  if (device?.kind === "tv") return device;
  return runtime.state.devices.find((item) => item.kind === "tv") || null;
}

export function fitPad() {
  const wrap = document.querySelector(".pad-wrap");
  if (!wrap?.clientHeight) return;
  const max = document.body.classList.contains("form-tablet") ? 360 : 280;
  wrap.style.setProperty("--pad", `${Math.floor(Math.min(max, wrap.clientHeight, wrap.clientWidth))}px`);
}

export function setPadMode(mode) {
  document.querySelectorAll("[data-mode]").forEach((btn) => {
    const on = btn.dataset.mode === mode;
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", String(on));
  });
  document.querySelectorAll("[data-pad]").forEach((pad) => {
    pad.hidden = pad.dataset.pad !== mode;
  });
}

function setMeta(selector, device, fallback) {
  const meta = document.querySelector(selector);
  if (meta) meta.innerHTML = device ? linkMeta(device, tx) : tx(fallback);
}

export function renderControl() {
  const device = current();
  const tv = tvDevice();
  const title = document.querySelector("#tv-title");
  if (title) title.textContent = device?.name || tx("noTv");
  setMeta("#tv-meta", device, "addTv");
  setMeta("#kb-meta", tv, "addTv");

  document.querySelectorAll("[data-needs]").forEach((el) => {
    el.hidden = !supportsCommand(device, el.dataset.needs, runtime.state.catalog);
  });

  const appsTarget = document.querySelector("#apps-target");
  if (appsTarget) appsTarget.textContent = tv ? tx("opensOn", { name: `${tv.name} · ${displayRoom(tv.room, tx)}` }) : tx("addTv");
  const grid = document.querySelector("#apps-grid");
  const version = runtime.state.catalog.version;
  if (grid && grid.dataset.version !== version) {
    grid.innerHTML = appsMarkup(runtime.state.catalog.apps);
    grid.dataset.version = version;
  }
  const rescan = document.querySelector("#tv-rescan");
  if (rescan) rescan.hidden = device?.transport !== "wifi" && device?.transport !== "bluetooth";
  if (device?.kind === "ac") renderAc(device);
}

function renderAc(device) {
  const state = { power: true, temp: 24, mode: "cool", fan: "auto", swing: false, ...device.acState };
  document.querySelector("#ac-title").textContent = device.name;
  setMeta("#ac-meta", device, "addDevice");
  document.querySelector('[data-screen="ac"] .temp').textContent = `${state.temp}°`;
  const box = document.querySelector("#ac-box");
  box.classList.toggle("off", !state.power);
  box.classList.toggle("heat", state.power && state.mode === "heat");
  const power = document.querySelector("#ac-power");
  power.dataset.press = state.power ? "Apagar AC" : "Encender AC";
  power.classList.toggle("off", !state.power);
  document.querySelectorAll("[data-ac]").forEach((btn) => {
    const on = btn.dataset.ac === "swing" ? Boolean(state.swing) : btn.dataset.ac === state.mode;
    btn.setAttribute("aria-pressed", String(on));
  });
  const fan = document.querySelector('[data-press="Ventilador"] span');
  if (fan) fan.textContent = tx(FAN_KEYS[state.fan] || "fan");
}

export function renderPrefs() {
  const list = document.querySelector("#mute-list");
  if (list) {
    list.innerHTML = mutePrefsMarkup(runtime.state.devices, tx);
    list.parentElement.hidden = !list.innerHTML;
  }
  const toggles = { "[data-haptics]": "haptics", "[data-swipe-pref]": "swipe", "[data-live-pref]": "live" };
  Object.entries(toggles).forEach(([selector, pref]) => {
    document.querySelector(selector)?.setAttribute("aria-checked", String(runtime.prefs[pref]));
  });
}

export function renderBrands() {
  const list = document.querySelector("#brand-list");
  if (!list) return;
  const brands = runtime.state.catalog.brands[runtime.irKind] || [];
  list.innerHTML = brands.map((brand) => `<button class="tile" data-brand="${brand}">${brand}</button>`).join("");
  document.querySelectorAll("[data-kind]").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.kind === runtime.irKind);
  });
}

export function renderCatalog() {
  const status = catalogNotes();
  const version = document.querySelector("#catalog-version");
  const notes = document.querySelector("#catalog-notes");
  if (version) version.textContent = status.version;
  if (notes) notes.textContent = tx("codesets", { notes: say(status.notes), count: status.brands });
  renderPrefs();
}
