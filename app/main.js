import {
  answerIrProbe,
  beginIrProbe,
  beginWifiPair,
  confirmWifiPair,
  deviceFromIr,
  deviceFromWifi,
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
  show("scan");
  await renderScan();
}

function openDevice(device) {
  setState(setActiveDevice(runtime.state, device.id));
  persist();
  if (device.transport === "wifi" && !wifiLinked(device)) {
    startRescan();
    return;
  }
  show(device.kind === "ac" ? "ac" : "tv");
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
    runtime.wifiSession = beginWifiPair(found);
    if (runtime.wifiSession.step === "ready" && !usesPinPair(found)) {
      runtime.pendingDevice = deviceFromWifi(runtime.wifiSession);
      show("guardar");
    } else if (isNativeApp() && !found.demo && !found.pin) {
      runtime.wifiSession = beginWifiPair(found);
      runtime.pairWaiting = true;
      show("pair");
      renderPair();
      const started = await nativePairStart(found);
      runtime.pairWaiting = false;
      if (!started.ok) {
        renderPair();
        toast(started.reason || "La TV no mostró el PIN");
        return;
      }
      if (started.platform) found.platform = started.platform;
      if (started.platform === "firetv" || started.platform === "androidtv" || started.platform === "vizio") found.pair = "pin";
      runtime.wifiSession = beginWifiPair(found);
      renderPair();
    } else {
      show("pair");
      renderPair();
    }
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
  if (event.target.closest("#scan-again") || event.target.closest("#tv-rescan") || event.target.closest("#add-rescan")) {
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
      runtime.pendingDevice = deviceFromWifi(runtime.wifiSession);
      show("guardar");
      return;
    }
    runtime.wifiSession = confirmWifiPair(runtime.wifiSession, pin);
    if (runtime.wifiSession.error) {
      toast(runtime.wifiSession.error);
      return;
    }
    runtime.pendingDevice = deviceFromWifi(runtime.wifiSession);
    show("guardar");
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
    if (go.dataset.go === "scan") renderScan();
    if (go.dataset.go === "marca") renderBrands();
    if (go.dataset.go === "tv" || go.dataset.go === "control") {
      const tv = runtime.state.devices.find((item) => item.kind === "tv") || current();
      if (tv && tv.transport === "wifi" && !wifiLinked(tv)) {
        startRescan();
        return;
      }
      if (tv) setState(setActiveDevice(runtime.state, tv.id));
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
