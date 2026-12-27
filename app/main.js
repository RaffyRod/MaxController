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
import { commandId, touchCommand } from "./commands.js";
import { navName, pairLost } from "./nav.js";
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
import { current, persist, runtime, saveDevice, setState, toast, tx } from "./runtime.js";
import { applyLanguage, applyTheme, ensureChrome, fitPreview, mountPreview, setForm } from "./screens/chrome.js";
import { renderBrands, renderCatalog, renderControl } from "./screens/control.js";
import { renderHome } from "./screens/home.js";
import { mountKeyboard } from "./screens/keyboard.js";
import { renderPair, renderProbe, renderSave } from "./screens/pair.js";
import { refreshScanCopy, renderScan } from "./screens/scan.js";

function render() {
  renderHome();
  renderControl();
  renderBrands();
  renderPair();
  renderProbe();
  renderSave();
  renderCatalog();
}

function show(name) {
  runtime.screens.forEach((el) => el.classList.toggle("on", el.dataset.screen === name));
  const nav = navName(name);
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.classList.toggle("on", el.dataset.nav === nav);
  });
  runtime.app?.querySelector(".stage")?.scrollTo(0, 0);
  render();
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
  runtime.wifiSession = beginWifiPair(found);
  if ((!isNativeApp() || found.demo) && runtime.wifiSession.step === "ready" && !usesPinPair(found)) {
    finishWifiPair();
    return;
  }
  if (isNativeApp() && !found.demo && !found.pin) {
    runtime.wifiSession = beginWifiPair(found);
    runtime.pairWaiting = true;
    if (found.platform !== "roku") {
      show("pair");
      renderPair();
    }
    const started = await nativePairStart(found);
    runtime.pairWaiting = false;
    if (!started.ok) {
      if (usesPinPair(found)) {
        renderPair();
        toast(started.reason || "La TV no mostró el PIN");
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
    if (started.platform === "firetv" || started.platform === "androidtv" || started.platform === "vizio") found.pair = "pin";
    runtime.wifiSession = beginWifiPair(found);
    show("pair");
    renderPair();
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

async function dispatch(device, payload) {
  if (!runtime.caps.native || !device) return;
  if (device.transport === "ir") {
    if (!payload?.pattern) return;
    const sent = await nativeTransmit(payload.pattern, payload.frequency || 38000);
    if (!sent.ok) toast(runtime.caps.ir ? "No pude emitir IR" : "Este teléfono no tiene IR");
    return;
  }
  if (device.transport === "wifi" || device.transport === "bluetooth") {
    const sent = await nativeCommand({ ...payload, transport: device.transport });
    if (!sent.ok) {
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

async function runCommand(label) {
  if (runtime.remoteBusy) return;
  runtime.remoteBusy = true;
  try {
    const device = current();
    const result = sendCommand(device, commandId(label), runtime.state.catalog);
    if (result.device) saveDevice(result.device);
    toast(result.message);
    render();
    await dispatch(device, result.payload);
  } finally {
    runtime.remoteBusy = false;
  }
}

function tvDevice() {
  const device = current();
  if (device?.kind === "tv") return device;
  return runtime.state.devices.find((item) => item.kind === "tv") || null;
}

async function openApp(appId) {
  const tv = tvDevice();
  if (tv) setState(setActiveDevice(runtime.state, tv.id));
  const result = launchApp(tv, runtime.state.catalog, appId);
  toast(result.message);
  if (result.ok) {
    show("tv");
    await dispatch(tv, { ...result.payload, command: "launch" });
  }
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
    return;
  }
  if (event.target.closest("[data-lang]")) {
    applyLanguage(runtime.lang === "es" ? "en" : "es");
    render();
    refreshScanCopy();
    return;
  }
  if (event.target.closest("[data-theme]")) {
    applyTheme(document.documentElement.classList.contains("dark") ? "light" : "dark");
    return;
  }
  const mode = event.target.closest("[data-mode]");
  if (mode) {
    mode.parentElement.querySelectorAll("[data-mode]").forEach((btn) => btn.classList.toggle("on", btn === mode));
    document.querySelectorAll("[data-pad]").forEach((pad) => {
      pad.hidden = pad.dataset.pad !== mode.dataset.mode;
    });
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
    if (current()?.transport === "bluetooth") await startBluetoothScan();
    else await startRescan();
    return;
  }
  if (event.target.closest("#add-rescan")) {
    await startRescan();
    return;
  }
  const deviceBtn = event.target.closest("[data-device]");
  if (deviceBtn) {
    const device = runtime.state.devices.find((item) => item.id === deviceBtn.dataset.device);
    if (device) openDevice(device);
    return;
  }
  const appBtn = event.target.closest("[data-app]");
  if (appBtn) {
    openApp(appBtn.dataset.app);
    return;
  }
  if (event.target.closest("#pair-retry")) {
    if (!runtime.wifiSession?.found || runtime.pairWaiting) return;
    runtime.pairWaiting = true;
    renderPair();
    const started = await nativePairStart(runtime.wifiSession.found);
    runtime.pairWaiting = false;
    renderPair();
    toast(started.ok ? "Mira el PIN en la TV" : started.reason || "La TV no mostró el PIN");
    return;
  }
  if (event.target.closest("#pair-confirm")) {
    if (runtime.pairWaiting) return;
    const pin = document.querySelector("#pin-input")?.value || "";
    if (usesPinPair(runtime.wifiSession.found) && !String(pin).trim()) {
      toast("Escribe el PIN de la TV");
      return;
    }
    if (usesPinPair(runtime.wifiSession.found) && isNativeApp() && !runtime.wifiSession.found.demo && !runtime.wifiSession.found.pin) {
      const formatError = pinReady(runtime.wifiSession.found, pin);
      if (formatError) {
        toast(formatError);
        return;
      }
    }
    if (isNativeApp() && !runtime.wifiSession.found.demo && !runtime.wifiSession.found.pin) {
      const paired = await nativePairFinish(runtime.wifiSession.found, pin);
      if (!paired.ok || !paired.token || String(paired.token).endsWith("-token")) {
        toast(paired.reason || "PIN incorrecto");
        return;
      }
      if (paired.platform) runtime.wifiSession.found.platform = paired.platform;
      runtime.wifiSession = { step: "ready", found: runtime.wifiSession.found, token: paired.token };
      finishWifiPair();
      return;
    }
    runtime.wifiSession = confirmWifiPair(runtime.wifiSession, pin);
    if (runtime.wifiSession.error) {
      toast(runtime.wifiSession.error);
      return;
    }
    finishWifiPair();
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
  if (press) runCommand(press.dataset.press);
  const go = event.target.closest("[data-go]");
  if (go) {
    if (go.dataset.go === "scan") {
      runtime.scanTransport = "wifi";
      renderScan();
    }
    if (go.dataset.go === "bluetooth") {
      startBluetoothScan();
      return;
    }
    if (go.dataset.go === "marca") renderBrands();
    if (go.dataset.go === "tv" || go.dataset.go === "control") {
      const tv = runtime.state.devices.find((item) => item.kind === "tv") || current();
      if (tv) {
        await openDevice(tv);
        return;
      }
    }
    if (go.dataset.go === "ac") {
      const ac = runtime.state.devices.find((item) => item.kind === "ac");
      if (ac) setState(setActiveDevice(runtime.state, ac.id));
    }
    show(go.dataset.go);
    return;
  }
  if (event.target.closest("[data-sheet]")) {
    document.querySelector(".sheet")?.classList.add("on");
    document.querySelector(".backdrop")?.classList.add("on");
  }
  if (event.target.closest("[data-close-sheet]") || event.target.classList.contains("backdrop")) {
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
  runCommand(touchCommand(dx, dy));
});
touchPad?.addEventListener("pointercancel", () => {
  touchStart = null;
});

mountKeyboard(dispatch);

if (isNativeApp()) document.body.classList.add("native");
ensureChrome();
mountPreview();
applyTheme(localStorage.getItem("pulso-theme") || "light");
applyLanguage(runtime.lang);
nativeCapabilities().then(async (result) => {
  runtime.caps = result;
  runtime.irNote = runtime.caps.native ? (runtime.caps.ir ? tx("irReady") : tx("noIr")) : tx("brandMeta");
  const irMeta = document.querySelector('[data-go="marca"] .meta');
  if (irMeta) irMeta.textContent = runtime.irNote;
  await refreshLinks();
});
show("home");
window.addEventListener("resize", fitPreview);
