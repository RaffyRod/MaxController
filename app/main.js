import {
  activeDevice,
  answerIrProbe,
  beginIrProbe,
  beginWifiPair,
  catalogStatus,
  confirmWifiPair,
  deviceFromIr,
  deviceFromWifi,
  launchApp,
  loadState,
  powerProbe,
  saveState,
  scanNetwork,
  sendCommand,
  sendText,
  setActiveDevice,
  updateCatalog,
  upsertDevice,
  usesPinPair,
  pinHint,
  pinReady,
  wifiLinked,
} from "../src/logic/index.js";
import { isNativeApp, nativeCapabilities, nativeCheckLink, nativeCommand, nativePairFinish, nativePairStart, nativeScan, nativeTransmit } from "./native.js";
import { detectLang, localizeMessage, t } from "./i18n.js";

const storage = window.localStorage;
const app = document.querySelector(".app");
const screens = [...document.querySelectorAll("[data-screen]")];
const toastEl = document.querySelector(".toast");

let state = loadState(storage);
let wifiSession = null;
let irSession = null;
let pendingDevice = null;
let irKind = "tv";
let foundDevices = [];
let caps = { native: false, ir: false };
let scanSeq = 0;
let pairWaiting = false;
let lang = detectLang(localStorage.getItem("pulso-lang"), navigator.language);
let irNote = "";

function tx(key, vars) {
  return t(lang, key, vars);
}

function say(message) {
  return localizeMessage(lang, message);
}

function displayRoom(room) {
  const key = { Sala: "living", Cuarto: "bedroom", Patio: "patio", Living: "living", Bedroom: "bedroom" }[room];
  return key ? tx(key) : room || tx("living");
}

const COMMANDS = {
  "Vol +": "vol-up",
  Mute: "mute",
  "Vol −": "vol-down",
  "Canal +": "ch-up",
  "Canal −": "ch-down",
  Atrás: "back",
  Home: "home",
  Guía: "guide",
  Menú: "menu",
  Power: "power",
  Arriba: "up",
  Abajo: "down",
  Izquierda: "left",
  Derecha: "right",
  OK: "ok",
  "Play/Pause": "play",
  Retroceder: "rewind",
  Adelantar: "forward",
  Entradas: "input",
  Configuración: "settings",
  "Entrada HDMI 1": "hdmi1",
  "Entrada HDMI 2": "hdmi2",
  "Entrada HDMI 3": "hdmi3",
  "Entrada TV": "input-tv",
  "Entrada AV": "av",
  "Entrada USB": "usb",
  "Modo frío": "mode-cool",
  "Modo calor": "mode-heat",
  Swing: "swing",
  Ventilador: "fan",
  "Modo seco": "mode-dry",
  "Apagar AC": "power-off",
  "−1°": "temp-down",
  "+1°": "temp-up",
};

function persist() {
  saveState(storage, state);
}

function toast(msg) {
  if (!toastEl) return;
  toastEl.textContent = say(msg);
  toastEl.classList.add("on");
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove("on"), 1400);
}

function navName(name) {
  if (["tv", "ac", "teclado"].includes(name)) return "control";
  if (["scan", "add", "marca", "pair", "probar", "guardar"].includes(name)) return "home";
  return name;
}

function show(name) {
  screens.forEach((el) => el.classList.toggle("on", el.dataset.screen === name));
  const nav = navName(name);
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.classList.toggle("on", el.dataset.nav === nav);
  });
  app?.querySelector(".stage")?.scrollTo(0, 0);
  render();
}

function current() {
  return activeDevice(state);
}

function openDevice(device) {
  state = setActiveDevice(state, device.id);
  persist();
  if (device.transport === "wifi" && !wifiLinked(device)) {
    startRescan();
    return;
  }
  show(device.kind === "ac" ? "ac" : "tv");
}

function renderHome() {
  const list = document.querySelector("#device-list");
  const session = document.querySelector(".session");
  const tv = state.devices.find((item) => item.kind === "tv") || current();
  if (session) {
    if (!tv) {
      session.innerHTML = `<div><b>${tx("noTv")}</b><div class="meta">${tx("addDevice")}</div></div><span class="btn">${tx("add")}</span>`;
      session.dataset.go = "add";
    } else if (!wifiLinked(tv)) {
      session.innerHTML = `<div><b>${tv.name}</b><div class="meta">${linkMeta(tv)}</div></div><span class="btn">${tx("pair")}</span>`;
      session.dataset.go = "scan";
      delete session.dataset.device;
    } else {
      session.innerHTML = `<div><b>${tv.name}</b><div class="meta">${linkMeta(tv)}</div></div><span class="btn">${tx("control")}</span>`;
      session.dataset.device = tv.id;
      delete session.dataset.go;
    }
  }
  if (!list) return;
  if (!state.devices.length) {
    list.innerHTML = `<p class="muted">${tx("noSaved")}</p>`;
    return;
  }
  list.innerHTML = state.devices
    .map((device) => {
      const detail =
        device.kind === "ac"
          ? `<span class="dot"></span> IR · ${device.acState?.temp ?? 24}°`
          : linkMeta(device, false);
      const icon = device.kind === "ac" ? "ico-ac" : device.kind === "audio" ? "ico-audio" : "ico-tv";
      const needsPair = device.transport === "wifi" && !wifiLinked(device);
      const action = needsPair ? tx("pair") : tx("open");
      const target = needsPair ? `data-go="scan"` : `data-device="${device.id}"`;
      return `<button class="device" ${target}><div class="avatar"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${icon}"/></svg></div><div><b>${device.name}</b><div class="meta">${detail}</div></div><span class="go-ctl">${action}</span></button>`;
    })
    .join("");
}

function linkMeta(device, withBrand = true) {
  const linked = wifiLinked(device);
  const transport = device.transport === "wifi" ? (linked ? "Wi-Fi" : tx("unpaired")) : "IR";
  const brand = withBrand && device.brand ? `${device.brand} · ` : "";
  return `<span class="dot${linked ? "" : " off"}"></span> ${brand}${transport}`;
}

function renderControl() {
  const device = current();
  const title = document.querySelector('[data-screen="tv"] .tv-head b');
  const meta = document.querySelector('[data-screen="tv"] .tv-head .meta');
  if (title) title.textContent = device?.name || tx("noTv");
  if (meta) {
    meta.innerHTML = device ? linkMeta(device) : tx("addTv");
  }
  const homeRoom = document.querySelector("#home-room");
  const appsRoom = document.querySelector("#apps-room");
  const room = displayRoom(device?.room || state.devices.find((item) => item.kind === "tv")?.room || "Sala");
  if (homeRoom) homeRoom.textContent = room.toUpperCase();
  if (appsRoom) appsRoom.textContent = `TV ${room.toUpperCase()}`;
  const rescan = document.querySelector("#tv-rescan");
  if (rescan) rescan.hidden = device?.transport !== "wifi";
  const acTitle = document.querySelector('[data-screen="ac"] .h1');
  const temp = document.querySelector('[data-screen="ac"] .temp');
  if (device?.kind === "ac") {
    if (acTitle) acTitle.textContent = device.name;
    if (temp) temp.textContent = `${device.acState.temp}°`;
  }
}

function scanButtons(items) {
  return items
    .map((item) => {
      const hint = item.pair === "pin" ? tx("needsPin") : item.pair === "none" ? tx("noPin") : tx("acceptOnTv");
      const platform = item.platform === "firetv" ? "Fire TV" : item.platform === "roku" ? "Roku" : item.platform === "androidtv" ? "Google TV" : item.platform === "vizio" ? "Vizio" : item.brand;
      return `<button class="found" data-found="${item.id}"><div class="avatar"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ico-tv"/></svg></div><div><b>${item.name}</b><div class="meta">${platform} · ${hint} · ${item.host || ""}</div></div><span><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ico-next"/></svg></span></button>`;
    })
    .join("");
}

async function renderScan(useDemo = false) {
  const list = document.querySelector("#scan-list");
  if (!list) return;
  const seq = ++scanSeq;
  list.innerHTML = `<p class="muted">${tx("scanning")}</p>`;
  if (!isNativeApp() || useDemo) {
    foundDevices = scanNetwork();
  } else {
    const hosts = state.devices.map((device) => device.host).filter(Boolean);
    foundDevices = await nativeScan(hosts);
    foundDevices = foundDevices.map((item) => {
      const saved = state.devices.find((device) => device.host && device.host === item.host);
      return saved ? { ...item, name: saved.name, brand: saved.brand || item.brand } : item;
    });
  }
  if (seq !== scanSeq) return;
  const demo = `<button class="btn ghost block" id="scan-demo">${tx("demoNetwork")}</button>`;
  if (!foundDevices.length) {
    list.innerHTML = `<p class="muted">${tx("noneFound")}</p>${demo}`;
    return;
  }
  list.innerHTML = `${scanButtons(foundDevices)}${isNativeApp() ? demo : ""}`;
}

function refreshScanCopy() {
  if (!document.querySelector('[data-screen="scan"].on')) return;
  const list = document.querySelector("#scan-list");
  if (!list) return;
  const demo = `<button class="btn ghost block" id="scan-demo">${tx("demoNetwork")}</button>`;
  if (!foundDevices.length) {
    list.innerHTML = list.querySelector(".muted") && !list.querySelector("#scan-demo")
      ? `<p class="muted">${tx("scanning")}</p>`
      : `<p class="muted">${tx("noneFound")}</p>${demo}`;
    return;
  }
  list.innerHTML = `${scanButtons(foundDevices)}${isNativeApp() || list.querySelector("#scan-demo") ? demo : ""}`;
}

async function refreshLinks() {
  if (!isNativeApp()) return;
  let changed = false;
  const devices = [];
  for (const device of state.devices) {
    if (device.transport === "wifi" && ["firetv", "androidtv", "vizio"].includes(device.platform) && device.token && !device.demo) {
      const linked = await nativeCheckLink(device);
      if (!linked) {
        devices.push({ ...device, token: null });
        changed = true;
        continue;
      }
    }
    devices.push(device);
  }
  if (!changed) return;
  state = { ...state, devices };
  persist();
  render();
}

function renderBrands() {
  const list = document.querySelector("#brand-list");
  if (!list) return;
  const brands = state.catalog.brands[irKind] || [];
  list.innerHTML = brands.map((brand) => `<button class="tile" data-brand="${brand}">${brand}</button>`).join("");
  document.querySelectorAll("[data-kind]").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.kind === irKind);
  });
}

function renderPair() {
  const title = document.querySelector("#pair-title");
  const copy = document.querySelector("#pair-copy");
  const field = document.querySelector("#pin-field");
  const confirm = document.querySelector("#pair-confirm");
  const retry = document.querySelector("#pair-retry");
  if (!wifiSession) return;
  const pin = wifiSession.step === "pin";
  if (title) title.textContent = pin ? tx("enterPin") : tx("confirmTv");
  if (copy) {
    copy.textContent = pairWaiting
      ? tx("askingPin")
      : pin
        ? say(pinHint(wifiSession.found))
        : wifiSession.step === "ready"
          ? tx("readyToSave")
          : tx("acceptPrompt");
  }
  if (field) field.hidden = !pin;
  if (confirm) {
    confirm.disabled = pairWaiting;
    confirm.textContent = pairWaiting ? tx("askingPinShort") : pin ? tx("confirmPin") : tx("accepted");
  }
  if (retry) retry.hidden = pairWaiting || !pin || Boolean(wifiSession.pin);
  const input = document.querySelector("#pin-input");
  if (input && pin) {
    const android = wifiSession.found?.platform === "androidtv";
    input.maxLength = android ? 6 : 4;
    input.inputMode = android ? "text" : "numeric";
    input.autocapitalize = android ? "characters" : "off";
    input.placeholder = android ? tx("pin6") : tx("pin4");
  }
}

function renderProbe() {
  const copy = document.querySelector("#probe-copy");
  if (!copy || !irSession) return;
  if (irSession.step === "exhausted") {
    copy.textContent = tx("noCodeset");
    return;
  }
  copy.textContent = tx("probing", { label: irSession.codeset.label, index: irSession.index + 1, total: irSession.total });
}

function renderSave() {
  const name = document.querySelector("#save-name");
  const room = document.querySelector("#save-room");
  if (!pendingDevice || !name) return;
  name.value = pendingDevice.name;
  if (room) room.value = pendingDevice.room || tx("living");
}

function renderCatalog() {
  const status = catalogStatus(state);
  const version = document.querySelector("#catalog-version");
  const notes = document.querySelector("#catalog-notes");
  if (version) version.textContent = status.version;
  if (notes) notes.textContent = tx("codesets", { notes: say(status.notes), count: status.brands });
}

function render() {
  renderHome();
  renderControl();
  renderBrands();
  renderPair();
  renderProbe();
  renderSave();
  renderCatalog();
}

function applyTheme(theme) {
  const dark = theme === "dark";
  document.documentElement.classList.toggle("dark", dark);
  localStorage.setItem("pulso-theme", dark ? "dark" : "light");
  const btn = document.querySelector("[data-theme]");
  if (!btn) return;
  btn.innerHTML = dark
    ? '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="3.4" fill="currentColor"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.6v2.4M12 19v2.4M2.6 12h2.4M19 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7"/></g></svg>'
    : '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M14.5 3.1A8.5 8.5 0 1 0 20.9 14 7 7 0 0 1 14.5 3.1z"/></svg>';
  btn.setAttribute("aria-label", dark ? tx("lightMode") : tx("darkMode"));
}

function greetingKey() {
  const hour = new Date().getHours();
  if (hour < 12) return "goodMorning";
  if (hour < 19) return "goodAfternoon";
  return "goodEvening";
}

function applyLanguage(next = lang) {
  lang = next === "en" ? "en" : "es";
  localStorage.setItem("pulso-lang", lang);
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = tx(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    el.innerHTML = tx(el.dataset.i18nHtml);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", tx(el.dataset.i18nAria));
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.setAttribute("placeholder", tx(el.dataset.i18nPlaceholder));
  });
  const langBtn = document.querySelector("[data-lang]");
  if (langBtn) {
    langBtn.textContent = tx("langCode");
    langBtn.setAttribute("aria-label", tx("switchToEnglish"));
  }
  const greeting = document.querySelector("#greeting");
  if (greeting) greeting.textContent = tx(greetingKey());
  const themeBtn = document.querySelector("[data-theme]");
  if (themeBtn) {
    const dark = document.documentElement.classList.contains("dark");
    themeBtn.setAttribute("aria-label", dark ? tx("lightMode") : tx("darkMode"));
  }
  irNote = caps.native ? (caps.ir ? tx("irReady") : tx("noIr")) : tx("brandMeta");
  const irMeta = document.querySelector('[data-go="marca"] .meta');
  if (irMeta) irMeta.textContent = irNote;
  const roomField = document.querySelector("#save-room");
  if (roomField && ["Sala", "Living"].includes(roomField.value)) roomField.value = tx("living");
  document.querySelectorAll("[data-form]").forEach((btn) => {
    btn.textContent = btn.dataset.form === "tablet" ? tx("tablet") : tx("phone");
  });
  const proposals = document.querySelector(".studio-bar a");
  if (proposals) proposals.textContent = tx("proposals");
}

function fitPreview() {
  if (!document.body.classList.contains("preview")) return;
  const slot = document.querySelector(".handset-slot");
  const handset = document.querySelector(".handset");
  if (!slot || !handset) return;
  const tablet = document.body.classList.contains("form-tablet");
  const w = tablet ? 820 : 390;
  const h = tablet ? 1024 : 844;
  handset.style.width = w + "px";
  handset.style.height = h + "px";
  const barH = document.querySelector(".studio-bar")?.getBoundingClientRect().height || 40;
  const scale = Math.min(1, (window.innerWidth - 28) / w, (window.innerHeight - barH - 40) / h);
  handset.style.transform = "scale(" + scale + ")";
  slot.style.width = w * scale + "px";
  slot.style.height = h * scale + "px";
}

function setForm(form) {
  document.body.classList.toggle("form-tablet", form === "tablet");
  document.querySelectorAll("[data-form]").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.form === form);
  });
  fitPreview();
}

function mountPreview() {
  if (isNativeApp()) return;
  if (!window.matchMedia("(min-width: 560px)").matches || document.body.classList.contains("preview")) return;
  document.body.classList.add("preview");
  const studio = document.createElement("div");
  studio.className = "studio";
  studio.innerHTML = `
    <div class="studio-bar">
      <a href="../design/mocks/index.html">${tx("proposals")}</a>
      <button type="button" data-form="phone" class="on">${tx("phone")}</button>
      <button type="button" data-form="tablet">${tx("tablet")}</button>
    </div>
    <div class="handset-slot"><div class="handset"></div></div>
  `;
  document.body.prepend(studio);
  studio.querySelector(".handset").append(app);
  fitPreview();
}

function ensureChrome() {
  if (!isNativeApp() && !app.querySelector(".status")) {
    const status = document.createElement("div");
    status.className = "status";
    status.innerHTML = "<span>9:41</span><span class='sys'>LTE ▮▮▮</span>";
    app.prepend(status);
  }
  if (!isNativeApp() && !app.querySelector(".home-ind")) {
    const ind = document.createElement("div");
    ind.className = "home-ind";
    ind.innerHTML = "<i></i>";
    app.append(ind);
  }
  [".backdrop", ".sheet", ".toast"].forEach((sel) => {
    const el = document.querySelector(sel);
    if (el && el.parentElement !== app) app.append(el);
  });
}

function pairLost(reason) {
  return /unauthorized|invalid client token|missing client token|ya no reconoce|Falta emparejar/i.test(String(reason || ""));
}

function forgetPair(device) {
  if (!device) return;
  state = upsertDevice(state, { ...device, token: null });
  persist();
  render();
}

async function startRescan() {
  show("scan");
  await renderScan();
}

async function dispatch(device, payload) {
  if (!caps.native || !device) return;
  if (device.transport === "ir") {
    if (!payload?.pattern) return;
    const sent = await nativeTransmit(payload.pattern, payload.frequency || 38000);
    if (!sent.ok) toast(caps.ir ? "No pude emitir IR" : "Este teléfono no tiene IR");
    return;
  }
  if (device.transport === "wifi") {
    const sent = await nativeCommand(payload);
    if (!sent.ok) {
      if (pairLost(sent.reason)) {
        forgetPair(device);
        toast("Hay que emparejar la TV otra vez");
        await startRescan();
        return;
      }
      toast(sent.reason || "La TV no respondió por Wi-Fi");
    }
  }
}

let remoteBusy = false;

async function runCommand(label) {
  if (remoteBusy) return;
  remoteBusy = true;
  try {
    const device = current();
    const command = COMMANDS[label] || label;
    const result = sendCommand(device, command, state.catalog);
    if (result.device) {
      state = upsertDevice(state, result.device);
      persist();
    }
    toast(result.message);
    render();
    await dispatch(device, result.payload);
  } finally {
    remoteBusy = false;
  }
}

function tvDevice() {
  const device = current();
  if (device?.kind === "tv") return device;
  return state.devices.find((item) => item.kind === "tv") || null;
}

async function openApp(appId) {
  const tv = tvDevice();
  if (tv) state = setActiveDevice(state, tv.id);
  const result = launchApp(tv, state.catalog, appId);
  toast(result.message);
  if (result.ok) {
    show("tv");
    await dispatch(tv, { ...result.payload, command: "launch" });
  }
}

document.addEventListener("click", async (e) => {
  const formBtn = e.target.closest("[data-form]");
  if (formBtn) {
    setForm(formBtn.dataset.form);
    return;
  }
  if (e.target.closest("[data-lang]")) {
    applyLanguage(lang === "es" ? "en" : "es");
    render();
    refreshScanCopy();
    return;
  }
  if (e.target.closest("[data-theme]")) {
    applyTheme(document.documentElement.classList.contains("dark") ? "light" : "dark");
    return;
  }
  const mode = e.target.closest("[data-mode]");
  if (mode) {
    mode.parentElement.querySelectorAll("[data-mode]").forEach((btn) => btn.classList.toggle("on", btn === mode));
    document.querySelectorAll("[data-pad]").forEach((pad) => {
      pad.hidden = pad.dataset.pad !== mode.dataset.mode;
    });
    return;
  }
  const kindBtn = e.target.closest("[data-kind]");
  if (kindBtn) {
    irKind = kindBtn.dataset.kind;
    renderBrands();
    return;
  }
  const foundBtn = e.target.closest("[data-found]");
  if (foundBtn) {
    const found = foundDevices.find((item) => item.id === foundBtn.dataset.found);
    if (!found) return;
    wifiSession = beginWifiPair(found);
    if (wifiSession.step === "ready" && !usesPinPair(found)) {
      pendingDevice = deviceFromWifi(wifiSession);
      show("guardar");
    } else {
      if (isNativeApp() && !found.demo && !found.pin) {
        wifiSession = beginWifiPair(found);
        pairWaiting = true;
        show("pair");
        renderPair();
        const started = await nativePairStart(found);
        pairWaiting = false;
        if (!started.ok) {
          renderPair();
          toast(started.reason || "La TV no mostró el PIN");
          return;
        }
        if (started.platform) found.platform = started.platform;
        if (started.platform === "firetv" || started.platform === "androidtv" || started.platform === "vizio") found.pair = "pin";
        wifiSession = beginWifiPair(found);
        renderPair();
        return;
      }
      show("pair");
      renderPair();
    }
    return;
  }
  const brandBtn = e.target.closest("[data-brand]");
  if (brandBtn) {
    irSession = beginIrProbe(state.catalog, irKind, brandBtn.dataset.brand);
    show("probar");
    const probe = powerProbe(irSession.codeset);
    if (caps.ir && probe) {
      nativeTransmit(probe.pattern, probe.frequency).then((result) => {
        toast(result.ok ? "Power IR enviado" : "No pude emitir IR");
      });
    } else if (caps.native) {
      toast("Este teléfono no tiene IR");
    }
    return;
  }
  if (e.target.closest("#scan-demo")) {
    renderScan(true);
    return;
  }
  if (e.target.closest("#scan-again") || e.target.closest("#tv-rescan") || e.target.closest("#add-rescan")) {
    await startRescan();
    return;
  }
  const deviceBtn = e.target.closest("[data-device]");
  if (deviceBtn) {
    const device = state.devices.find((item) => item.id === deviceBtn.dataset.device);
    if (device) openDevice(device);
    return;
  }
  const appBtn = e.target.closest("[data-app]");
  if (appBtn) {
    openApp(appBtn.dataset.app);
    return;
  }
  if (e.target.closest("#pair-retry")) {
    if (!wifiSession?.found || pairWaiting) return;
    pairWaiting = true;
    renderPair();
    const started = await nativePairStart(wifiSession.found);
    pairWaiting = false;
    renderPair();
    toast(started.ok ? "Mira el PIN en la TV" : started.reason || "La TV no mostró el PIN");
    return;
  }
  if (e.target.closest("#pair-confirm")) {
    if (pairWaiting) return;
    const pin = document.querySelector("#pin-input")?.value || "";
    if (usesPinPair(wifiSession.found) && !String(pin).trim()) {
      toast("Escribe el PIN de la TV");
      return;
    }
    if (usesPinPair(wifiSession.found) && isNativeApp() && !wifiSession.found.demo && !wifiSession.found.pin) {
      const formatError = pinReady(wifiSession.found, pin);
      if (formatError) {
        toast(formatError);
        return;
      }
    }
    if (isNativeApp() && !wifiSession.found.demo && !wifiSession.found.pin) {
      const paired = await nativePairFinish(wifiSession.found, pin);
      if (!paired.ok || !paired.token || String(paired.token).endsWith("-token")) {
        toast(paired.reason || "PIN incorrecto");
        return;
      }
      if (paired.platform) wifiSession.found.platform = paired.platform;
      wifiSession = { step: "ready", found: wifiSession.found, token: paired.token };
      pendingDevice = deviceFromWifi(wifiSession);
      show("guardar");
      return;
    }
    wifiSession = confirmWifiPair(wifiSession, pin);
    if (wifiSession.error) {
      toast(wifiSession.error);
      return;
    }
    pendingDevice = deviceFromWifi(wifiSession);
    show("guardar");
    return;
  }
  if (e.target.closest("#probe-yes") || e.target.closest("#probe-no")) {
    const yes = Boolean(e.target.closest("#probe-yes"));
    irSession = answerIrProbe(state.catalog, irSession, yes);
    if (irSession.step === "ready") {
      pendingDevice = deviceFromIr(irSession);
      show("guardar");
      return;
    }
    renderProbe();
    if (irSession.step === "exhausted") toast("No hubo respuesta");
    else if (caps.ir) {
      const nextProbe = powerProbe(irSession.codeset);
      if (nextProbe) nativeTransmit(nextProbe.pattern, nextProbe.frequency);
    }
    return;
  }
  if (e.target.closest("#save-device")) {
    const name = document.querySelector("#save-name").value.trim() || pendingDevice.name;
    const room = document.querySelector("#save-room").value.trim() || tx("living");
    pendingDevice = { ...pendingDevice, name, room };
    state = upsertDevice(state, pendingDevice);
    persist();
    openDevice(activeDevice(state));
    return;
  }
  if (e.target.closest("#catalog-update")) {
    const result = updateCatalog(state);
    state = result.state;
    persist();
    renderCatalog();
    toast(result.message);
    return;
  }
  const press = e.target.closest("[data-press]");
  if (press) runCommand(press.dataset.press);
  const go = e.target.closest("[data-go]");
  if (go) {
    if (go.dataset.go === "scan") renderScan();
    if (go.dataset.go === "marca") renderBrands();
    if (go.dataset.go === "tv" || go.dataset.go === "control") {
      const tv = state.devices.find((item) => item.kind === "tv") || current();
      if (tv && tv.transport === "wifi" && !wifiLinked(tv)) {
        startRescan();
        return;
      }
      if (tv) state = setActiveDevice(state, tv.id);
    }
    if (go.dataset.go === "ac") {
      const ac = state.devices.find((item) => item.kind === "ac");
      if (ac) state = setActiveDevice(state, ac.id);
    }
    show(go.dataset.go);
    return;
  }
  if (e.target.closest("[data-sheet]")) {
    document.querySelector(".sheet")?.classList.add("on");
    document.querySelector(".backdrop")?.classList.add("on");
  }
  if (e.target.closest("[data-close-sheet]") || e.target.classList.contains("backdrop")) {
    document.querySelector(".sheet")?.classList.remove("on");
    document.querySelector(".backdrop")?.classList.remove("on");
  }
});

const touchPad = document.querySelector(".touch");
let touchStart = null;
touchPad?.addEventListener("pointerdown", (event) => {
  touchStart = { x: event.clientX, y: event.clientY };
  touchPad.setPointerCapture?.(event.pointerId);
});
touchPad?.addEventListener("pointerup", (event) => {
  if (!touchStart) return;
  const dx = event.clientX - touchStart.x;
  const dy = event.clientY - touchStart.y;
  touchStart = null;
  if (Math.hypot(dx, dy) < 24) runCommand("OK");
  else if (Math.abs(dx) > Math.abs(dy)) runCommand(dx > 0 ? "Derecha" : "Izquierda");
  else runCommand(dy > 0 ? "Abajo" : "Arriba");
});
touchPad?.addEventListener("pointercancel", () => {
  touchStart = null;
});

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
  const letters = "qwertyuiopasdfghjklñzxcvbnm".split("");
  fillKeys("#key-letters", shiftOn ? letters.map((key) => key.toUpperCase()) : letters);
  document.querySelector("#key-shift")?.classList.toggle("on", shiftOn);
}

function renderSymbols() {
  const pad = document.querySelector("#key-symbols-pad");
  const letters = document.querySelector("#key-letters");
  if (pad) pad.hidden = !symbolsOn;
  if (letters) letters.hidden = symbolsOn;
  document.querySelector("#key-symbols")?.classList.toggle("on", symbolsOn);
  if (symbolsOn) fillKeys("#key-symbols-pad", ["@", "#", "$", "%", "&", "*", "-", "_", ".", ",", "?", "!", "/", ":", ";", "(", ")", "+", "=", "'", "\"", "¿", "¡"]);
}

fillKeys("#key-nums", ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]);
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

document.addEventListener("click", (e) => {
  const keyBtn = e.target.closest("[data-key]");
  if (!keyBtn) return;
  const device = current();
  const result = sendText(device, keyBtn.dataset.key);
  toast(result.ok ? keyBtn.dataset.key.trim() || tx("spaceToast") : result.message);
  if (result.ok) dispatch(device, { ...result.payload, command: "text" });
});

document.querySelector("#key-send")?.addEventListener("click", (e) => {
  e.stopPropagation();
  const input = document.querySelector('[data-screen="teclado"] input');
  const device = current();
  const result = sendText(device, input?.value || "");
  toast(result.message);
  if (result.ok) dispatch(device, { ...result.payload, command: "text" });
});

if (isNativeApp()) document.body.classList.add("native");
ensureChrome();
mountPreview();
applyTheme(localStorage.getItem("pulso-theme") || "light");
applyLanguage(lang);
nativeCapabilities().then(async (result) => {
  caps = result;
  irNote = caps.native ? (caps.ir ? tx("irReady") : tx("noIr")) : tx("brandMeta");
  const irMeta = document.querySelector('[data-go="marca"] .meta');
  if (irMeta) irMeta.textContent = irNote;
  await refreshLinks();
});
show("home");
window.addEventListener("resize", fitPreview);
