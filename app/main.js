import {
  answerIrProbe,
  beginIrProbe,
  beginWifiPair,
  confirmWifiPair,
  deviceFromBluetooth,
  deviceFromIr,
  deviceFromWifi,
  foundFromSaved,
  matchSavedTv,
  sameLan,
  removeDevice,
  launchApp,
  pinReady,
  powerProbe,
  sendCommand,
  setActiveDevice,
  updateCatalog,
  usesPinPair,
  wifiLinked,
} from "../src/logic/index.js";
import { commandId, createQueue, feedbackKey, touchCommand } from "./commands.js";
import { mountIcons } from "./icons.js";
import { savedThemeId } from "./themes.js";
import { pinExpired } from "./pair-view.js";
import { backTarget, navName, pairLost } from "./nav.js";
import {
  isNativeApp,
  nativeCapabilities,
  nativeCheckLink,
  nativeCommand,
  nativePairFinish,
  nativePairStart,
  nativeScan,
  nativeTransmit,
} from "./native.js";
import { current, feedback, haptic, persist, runtime, saveDevice, say, setPref, setState, toast, tx } from "./runtime.js";
import { applyLanguage, applyTheme, ensureChrome, fitPreview, mountPreview, renderThemes, setForm } from "./screens/chrome.js";
import { fitPad, renderBrands, renderCatalog, renderControl, renderPrefs, setPadMode, tvDevice } from "./screens/control.js";
import { renderHome } from "./screens/home.js";
import { mountKeyboard } from "./screens/keyboard.js";
import { mountPair, renderPair, renderProbe, renderSave, resetPin } from "./screens/pair.js";
import { refreshScanCopy, renderScan } from "./screens/scan.js";

function render() {
  renderHome();
  renderControl();
  renderBrands();
  renderPair();
  renderProbe();
  renderSave();
  renderCatalog();
  renderThemes();
}

const FOCUS_SCREENS = new Set(["scan", "marca", "pair", "probar", "guardar", "teclado"]);
const queue = createQueue();

function activeScreen() {
  return document.querySelector(".screen.on")?.dataset.screen || "home";
}

function setSheet(open) {
  document.querySelector(".sheet")?.classList.toggle("on", open);
  document.querySelector(".backdrop")?.classList.toggle("on", open);
}

function show(name) {
  setSheet(false);
  runtime.resetKeyboard?.();
  if (name !== "home") runtime.confirmDelete = "";
  if (name !== "home") runtime.roomMenuOpen = false;
  runtime.screens.forEach((el) => el.classList.toggle("on", el.dataset.screen === name));
  runtime.app?.classList.toggle("focus", FOCUS_SCREENS.has(name));
  const nav = navName(name);
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.classList.toggle("on", el.dataset.nav === nav);
    if (el.dataset.nav === nav) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });
  runtime.app?.querySelector(".stage")?.scrollTo(0, 0);
  render();
  fitPad();
}

runtime.render = render;
runtime.show = show;

async function startRescan() {
  runtime.scanTransport = "wifi";
  show("scan");
  await renderScan();
}

async function startBluetoothScan() {
  runtime.scanTransport = "bluetooth";
  show("scan");
  await renderScan();
}

async function locateSavedTv(device) {
  show("scan");
  const list = document.querySelector("#scan-list");
  if (list) list.innerHTML = `<p class="muted">${tx("scanning")}</p>`;
  const hosts = runtime.state.devices.map((item) => item.host).filter(Boolean);
  const found = await nativeScan(hosts);
  runtime.foundDevices = found;
  const match = matchSavedTv(device, found);
  if (!match) {
    toast("Esa TV no está en esta red");
    await renderScan();
    return null;
  }
  const platformChanged = Boolean(match.platform && device.platform && match.platform !== device.platform);
  if (match.host !== device.host || platformChanged) {
    saveDevice({
      ...device,
      host: match.host,
      platform: match.platform || device.platform,
      brand: match.brand || device.brand,
      token: platformChanged ? null : device.token,
    });
  }
  return runtime.state.devices.find((item) => item.id === device.id) || null;
}

async function openDevice(device) {
  setState(setActiveDevice(runtime.state, device.id));
  persist();
  if (device.transport === "wifi" && isNativeApp() && !device.demo && device.host) {
    const localIp = runtime.caps.localIp || "";
    if (localIp && !sameLan([localIp], device.host)) {
      const located = await locateSavedTv(device);
      if (!located) return;
      device = located;
    }
  }
  if ((device.transport === "wifi" || device.transport === "bluetooth") && !wifiLinked(device)) {
    pairSavedDevice(device);
    return;
  }
  show(device.kind === "ac" ? "ac" : "tv");
}

function finishWifiPair() {
  const pending = deviceFromWifi(runtime.wifiSession);
  const existing = runtime.state.devices.find((item) => item.id === pending.id || (item.transport === "wifi" && item.host === pending.host));
  runtime.pendingDevice = existing
    ? { ...pending, id: existing.id, name: existing.name, room: existing.room }
    : pending;
  if (existing) {
    saveDevice(runtime.pendingDevice);
    openDevice(current());
    return;
  }
  show("guardar");
}

async function startWifiPair(found) {
  if (runtime.pairWaiting || runtime.pairChecking) return;
  queue.clear();
  resetPin();
  runtime.scanSeq += 1;
  runtime.wifiSession = beginWifiPair(found);
  if ((!isNativeApp() || found.demo) && runtime.wifiSession.step === "ready" && !usesPinPair(found)) {
    finishWifiPair();
    return;
  }
  if (isNativeApp() && !found.demo && !found.pin) {
    runtime.wifiSession = beginWifiPair(found);
    runtime.pairWaiting = true;
    const shown = found.platform !== "roku";
    if (shown) {
      show("pair");
      renderPair();
    }
    const started = await nativePairStart(found);
    runtime.pairWaiting = false;
    if (shown && activeScreen() !== "pair") {
      runtime.wifiSession = null;
      return;
    }
    if (!started.ok) {
      if (usesPinPair(found)) {
        resetPin(started.reason || "La TV no mostró el PIN", true);
        if (shown) renderPair();
        else show("pair");
      } else {
        toast(started.reason || "No pude emparejar esta TV");
        await startRescan();
      }
      return;
    }
    if (started.platform) found.platform = started.platform;
    if (started.platform === "roku") {
      found.pair = "none";
      const paired = await nativePairFinish(found);
      if (!paired.ok || !paired.token) {
        renderPair();
        toast(paired.reason || "No pude emparejar esta TV");
        return;
      }
      runtime.wifiSession = { step: "ready", found, token: paired.token };
      finishWifiPair();
      return;
    }
    if (started.pair) found.pair = started.pair;
    if (started.platform === "firetv" || started.platform === "androidtv" || started.platform === "vizio" || found.pair === "pin") found.pair = "pin";
    runtime.wifiSession = beginWifiPair(found);
    show("pair");
    return;
  }
  show("pair");
  renderPair();
}

async function pairSavedDevice(device) {
  if (!device) return;
  setState(setActiveDevice(runtime.state, device.id));
  persist();
  if (!device.host) {
    if (device.transport === "bluetooth") await startBluetoothScan();
    else await startRescan();
    return;
  }
  if (device.transport === "wifi" && isNativeApp() && !device.demo) {
    const located = await locateSavedTv(device);
    if (!located) return;
    await startWifiPair({ ...foundFromSaved(located), pair: foundFromSaved(located).pair });
    return;
  }
  if (device.transport === "bluetooth") {
    const found = foundFromSaved(device);
    if (isNativeApp() && !found.demo) {
      const started = await nativePairStart(found);
      if (!started.ok) {
        toast(started.reason || "La TV no aceptó el control Bluetooth");
        return;
      }
    }
    saveDevice({ ...deviceFromBluetooth(found), id: device.id, name: device.name, room: device.room });
    openDevice(current());
    return;
  }
  await startWifiPair(foundFromSaved(device));
}

function forgetPair(device) {
  if (!device) return;
  saveDevice({ ...device, token: null });
  render();
}

function dispatch(device, payload) {
  if (!runtime.caps.native || !device || device.demo) return Promise.resolve();
  return queue.push(() => send(device, payload));
}

async function send(device, payload) {
  if (device.transport === "ir") {
    if (!payload?.pattern) return;
    const sent = await nativeTransmit(payload.pattern, payload.frequency || 38000);
    if (!sent.ok) toast(runtime.caps.ir ? "No pude emitir IR" : "Este teléfono no tiene IR");
    return;
  }
  if (device.transport === "wifi" || device.transport === "bluetooth") {
    const sent = await nativeCommand({ ...payload, transport: device.transport });
    if (!sent.ok) {
      queue.clear();
      if (pairLost(sent.reason)) {
        forgetPair(device);
        toast("Hay que emparejar la TV otra vez");
        const saved = runtime.state.devices.find((item) => item.id === device.id);
        await pairSavedDevice(saved || device);
        return;
      }
      toast(sent.reason || (device.transport === "bluetooth" ? "La TV no aceptó el control Bluetooth" : "La TV no respondió por Wi-Fi"));
    }
  }
}

function runCommand(label, targetId) {
  const device = targetId ? savedDevice(targetId) : current();
  const command = commandId(label);
  const result = sendCommand(device, command, runtime.state.catalog);
  if (!result.ok) {
    toast(result.message);
    return;
  }
  haptic();
  const key = feedbackKey(command);
  if (device.kind === "ac") {
    setState({ ...runtime.state, devices: runtime.state.devices.map((item) => (item.id === device.id ? result.device : item)) });
    persist();
    renderControl();
    renderHome();
    feedback(key ? tx(key) : say(result.message));
  } else {
    feedback(key ? tx(key) : label);
  }
  dispatch(device, result.payload);
}

function savedDevice(id) {
  return runtime.state.devices.find((item) => item.id === id) || null;
}

async function openApp(appId, targetId) {
  const tv = targetId ? savedDevice(targetId) : tvDevice();
  if (tv) setState(setActiveDevice(runtime.state, tv.id));
  if (tv && !wifiLinked(tv)) {
    await pairSavedDevice(tv);
    return;
  }
  const result = launchApp(tv, runtime.state.catalog, appId);
  if (!result.ok) {
    toast(result.message);
    return;
  }
  haptic();
  show("tv");
  feedback(say(result.message));
  await dispatch(tv, { ...result.payload, command: "launch" });
}

async function retryPin() {
  const found = runtime.wifiSession?.found;
  if (!found || runtime.pairWaiting || runtime.pairChecking) return;
  resetPin();
  runtime.pairWaiting = true;
  renderPair();
  const started = await nativePairStart(found);
  runtime.pairWaiting = false;
  if (!started.ok) resetPin(started.reason || "La TV no mostró el PIN", true);
  renderPair();
  if (started.ok) toast("Mira el PIN en la TV");
}

async function confirmPair() {
  if (runtime.pairWaiting || runtime.pairChecking || !runtime.wifiSession) return;
  const found = runtime.wifiSession.found;
  const pinFlow = usesPinPair(found);
  const pin = document.querySelector("#pin-input")?.value || "";
  const fail = (reason, retry = false) => {
    if (pinFlow) resetPin(reason, retry);
    else toast(reason);
    renderPair();
  };
  const native = isNativeApp() && !found.demo && !found.pin;
  if (pinFlow) {
    const formatError = pinReady(found, pin);
    if (formatError) return fail(formatError);
  }
  if (native) {
    runtime.pairChecking = true;
    renderPair();
    const paired = await nativePairFinish(found, pin);
    runtime.pairChecking = false;
    if (activeScreen() !== "pair" && !paired.ok) return;
    if (!paired.ok || !paired.token || String(paired.token).endsWith("-token")) {
      const reason = paired.reason || (pinFlow ? "PIN incorrecto" : "No pude emparejar esta TV");
      return fail(reason, pinExpired(reason));
    }
    if (paired.platform) found.platform = paired.platform;
    runtime.wifiSession = { step: "ready", found, token: paired.token };
    resetPin();
    finishWifiPair();
    return;
  }
  runtime.wifiSession = confirmWifiPair(runtime.wifiSession, pin);
  if (runtime.wifiSession.error) return fail(runtime.wifiSession.error);
  resetPin();
  finishWifiPair();
}

async function refreshLinks() {
  if (!isNativeApp()) return;
  let changed = false;
  const devices = [];
  for (const device of runtime.state.devices) {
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
  setState({ ...runtime.state, devices });
  persist();
  render();
}

document.addEventListener("click", async (event) => {
  const formBtn = event.target.closest("[data-form]");
  if (formBtn) {
    setForm(formBtn.dataset.form);
    fitPad();
    return;
  }
  if (event.target.closest("[data-lang]")) {
    applyLanguage(runtime.lang === "es" ? "en" : "es");
    render();
    refreshScanCopy();
    return;
  }
  const themeToggle = event.target.closest("#theme-toggle");
  if (themeToggle) {
    const grid = document.querySelector("#theme-grid");
    grid.hidden = !grid.hidden;
    themeToggle.setAttribute("aria-expanded", String(!grid.hidden));
    return;
  }
  const palette = event.target.closest("[data-palette]");
  if (palette) {
    applyTheme(palette.dataset.palette);
    document.querySelector(`[data-palette="${runtime.theme}"]`)?.focus({ preventScroll: true });
    return;
  }
  const pref = [["[data-haptics]", "haptics"], ["[data-swipe-pref]", "swipe"], ["[data-live-pref]", "live"]].find(([selector]) => event.target.closest(selector));
  if (pref) {
    const name = pref[1];
    setPref(name, !runtime.prefs[name]);
    if (name === "swipe") setPadMode(runtime.prefs.swipe ? "touch" : "dpad");
    if (name === "live") runtime.syncKeyboard?.();
    if (name === "haptics") haptic();
    renderPrefs();
    return;
  }
  const mutePref = event.target.closest("[data-mute-pref]");
  if (mutePref) {
    const id = mutePref.dataset.mutePref;
    setState({ ...runtime.state, devices: runtime.state.devices.map((item) => (item.id === id ? { ...item, hideMute: !item.hideMute } : item)) });
    persist();
    render();
    [...document.querySelectorAll("[data-mute-pref]")].find((el) => el.dataset.mutePref === id)?.focus();
    return;
  }
  if (runtime.roomMenuOpen && !event.target.closest("#room-pick")) {
    runtime.roomMenuOpen = false;
    renderHome();
  }
  if (event.target.closest("[data-room-toggle]")) {
    runtime.roomMenuOpen = !runtime.roomMenuOpen;
    renderHome();
    document.querySelector("[data-room-toggle]")?.focus();
    return;
  }
  const roomBtn = event.target.closest("[data-room]");
  if (roomBtn) {
    runtime.roomFilter = roomBtn.dataset.room;
    runtime.roomMenuOpen = false;
    renderHome();
    return;
  }
  const mode = event.target.closest("[data-mode]");
  if (mode) {
    setPadMode(mode.dataset.mode);
    return;
  }
  const kindBtn = event.target.closest("[data-kind]");
  if (kindBtn) {
    runtime.irKind = kindBtn.dataset.kind;
    renderBrands();
    return;
  }
  const foundBtn = event.target.closest("[data-found]");
  if (foundBtn) {
    const found = runtime.foundDevices.find((item) => item.id === foundBtn.dataset.found);
    if (!found) return;
    if (found.transport === "bluetooth") {
      if (isNativeApp() && !found.demo) {
        const started = await nativePairStart(found);
        if (!started.ok) {
          toast(started.reason || "La TV no aceptó el control Bluetooth");
          return;
        }
      }
      runtime.pendingDevice = deviceFromBluetooth(found);
      show("guardar");
      return;
    }
    await startWifiPair(found);
    return;
  }
  const pairBtn = event.target.closest("[data-pair]");
  if (pairBtn) {
    const device = runtime.state.devices.find((item) => item.id === pairBtn.dataset.pair);
    await pairSavedDevice(device);
    return;
  }
  const brandBtn = event.target.closest("[data-brand]");
  if (brandBtn) {
    runtime.irSession = beginIrProbe(runtime.state.catalog, runtime.irKind, brandBtn.dataset.brand);
    show("probar");
    const probe = powerProbe(runtime.irSession.codeset);
    if (runtime.caps.ir && probe) {
      nativeTransmit(probe.pattern, probe.frequency).then((result) => {
        toast(result.ok ? "Power IR enviado" : "No pude emitir IR");
      });
    } else if (runtime.caps.native) {
      toast("Este teléfono no tiene IR");
    }
    return;
  }
  if (event.target.closest("#scan-demo")) {
    renderScan(true);
    return;
  }
  const deleteBtn = event.target.closest("[data-delete]");
  if (deleteBtn) {
    runtime.confirmDelete = deleteBtn.dataset.delete;
    render();
    return;
  }
  if (event.target.closest("[data-delete-no]")) {
    runtime.confirmDelete = "";
    render();
    return;
  }
  const deleteYes = event.target.closest("[data-delete-yes]");
  if (deleteYes) {
    setState(removeDevice(runtime.state, deleteYes.dataset.deleteYes));
    runtime.confirmDelete = "";
    persist();
    render();
    toast("Dispositivo eliminado");
    return;
  }
  if (event.target.closest("#scan-again")) {
    if (runtime.scanTransport === "bluetooth") await startBluetoothScan();
    else await startRescan();
    return;
  }
  if (event.target.closest("#tv-rescan")) {
    setSheet(false);
    if (current()?.transport === "bluetooth") await startBluetoothScan();
    else await startRescan();
    return;
  }
  const deviceBtn = event.target.closest("[data-device]");
  if (deviceBtn) {
    const device = savedDevice(deviceBtn.dataset.device);
    if (device) openDevice(device);
    return;
  }
  const appBtn = event.target.closest("[data-app]");
  if (appBtn) {
    openApp(appBtn.dataset.app, appBtn.dataset.target);
    return;
  }
  if (event.target.closest("#pair-retry")) {
    await retryPin();
    return;
  }
  if (event.target.closest("#pair-confirm")) {
    await confirmPair();
    return;
  }
  if (event.target.closest("#probe-yes") || event.target.closest("#probe-no")) {
    const yes = Boolean(event.target.closest("#probe-yes"));
    runtime.irSession = answerIrProbe(runtime.state.catalog, runtime.irSession, yes);
    if (runtime.irSession.step === "ready") {
      runtime.pendingDevice = deviceFromIr(runtime.irSession);
      show("guardar");
      return;
    }
    renderProbe();
    if (runtime.irSession.step === "exhausted") toast("No hubo respuesta");
    else if (runtime.caps.ir) {
      const nextProbe = powerProbe(runtime.irSession.codeset);
      if (nextProbe) nativeTransmit(nextProbe.pattern, nextProbe.frequency);
    }
    return;
  }
  if (event.target.closest("#save-device")) {
    const name = document.querySelector("#save-name").value.trim() || runtime.pendingDevice.name;
    const room = document.querySelector("#save-room").value.trim() || tx("living");
    runtime.pendingDevice = { ...runtime.pendingDevice, name, room };
    saveDevice(runtime.pendingDevice);
    openDevice(current());
    return;
  }
  if (event.target.closest("#catalog-update")) {
    const result = updateCatalog(runtime.state);
    setState(result.state);
    persist();
    renderCatalog();
    toast(result.message);
    return;
  }
  const press = event.target.closest("[data-press]");
  if (press) {
    if (press.closest(".sheet")) setSheet(false);
    runCommand(press.dataset.press, press.dataset.target);
    return;
  }
  const go = event.target.closest("[data-go]");
  if (go) {
    const next = go.dataset.go;
    if (next === "scan") {
      runtime.scanTransport = "wifi";
      renderScan();
    }
    if (next === "bluetooth") {
      startBluetoothScan();
      return;
    }
    if (next === "control" || next === "tv" || next === "teclado") {
      const active = current();
      const remoteOf = active && active.kind !== "ac" ? active : tvDevice();
      const device = next === "control" ? active : next === "tv" ? remoteOf : tvDevice();
      if (!device) {
        show("add");
        return;
      }
      if (next !== "teclado") {
        await openDevice(device);
        return;
      }
      if (!wifiLinked(device)) {
        await pairSavedDevice(device);
        return;
      }
      if (device.transport === "ir") {
        toast("El teclado necesita Wi-Fi");
        return;
      }
      setState(setActiveDevice(runtime.state, device.id));
    }
    show(next);
    return;
  }
  if (event.target.closest("[data-sheet]")) setSheet(true);
  if (event.target.closest("[data-close-sheet]")) setSheet(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setSheet(false);
    if (runtime.roomMenuOpen) {
      runtime.roomMenuOpen = false;
      renderHome();
    }
  }
});

window.pulsoBack = () => {
  if (document.querySelector(".sheet.on")) {
    setSheet(false);
    return true;
  }
  if (runtime.roomMenuOpen) {
    runtime.roomMenuOpen = false;
    renderHome();
    return true;
  }
  if (runtime.confirmDelete) {
    runtime.confirmDelete = "";
    renderHome();
    return true;
  }
  const next = backTarget(activeScreen());
  if (!next) return false;
  show(next);
  return true;
};

document.querySelectorAll(".touch").forEach((touchPad) => {
  let touchStart = null;
  touchPad.addEventListener("pointerdown", (event) => {
    touchStart = { x: event.clientX, y: event.clientY };
    touchPad.setPointerCapture?.(event.pointerId);
  });
  touchPad.addEventListener("pointerup", (event) => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    runCommand(touchCommand(dx, dy));
  });
  touchPad.addEventListener("pointercancel", () => {
    touchStart = null;
  });
  touchPad.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") runCommand("OK");
  });
});

mountIcons();
mountKeyboard(dispatch);
mountPair();
setPadMode(runtime.prefs.swipe ? "touch" : "dpad");

if (isNativeApp()) document.body.classList.add("native");
ensureChrome();
mountPreview();
applyTheme(savedThemeId(localStorage));
applyLanguage(runtime.lang);
nativeCapabilities().then(async (result) => {
  runtime.caps = result;
  runtime.irNote = runtime.caps.native ? (runtime.caps.ir ? tx("irReady") : tx("noIr")) : tx("brandMeta");
  const irMeta = document.querySelector('[data-go="marca"] .meta');
  if (irMeta) irMeta.textContent = runtime.irNote;
  await refreshLinks();
});
show("home");
window.addEventListener("resize", () => {
  fitPreview();
  fitPad();
});
