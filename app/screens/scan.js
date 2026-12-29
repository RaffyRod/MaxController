import { scanBluetooth, scanNetwork } from "../../src/logic/index.js";
import { isNativeApp, nativeBluetoothScan, nativeScan } from "../native.js";
import { runtime, say, tx } from "../runtime.js";
import { esc, scanButtonsMarkup, scanListMarkup } from "../views.js";

export async function renderScan(useDemo = false) {
  const list = document.querySelector("#scan-list");
  const title = document.querySelector(".h1-scan");
  if (!list) return;
  const bluetooth = runtime.scanTransport === "bluetooth";
  if (title) {
    title.dataset.i18n = bluetooth ? "bluetoothNearby" : "onNetwork";
    title.textContent = bluetooth ? tx("bluetoothNearby") : tx("onNetwork");
  }
  const seq = ++runtime.scanSeq;
  delete list.dataset.reason;
  list.innerHTML = `<p class="muted">${bluetooth ? tx("scanningBluetooth") : tx("scanning")}</p>`;
  if (bluetooth) {
    if (!isNativeApp() || useDemo) {
      runtime.foundDevices = scanBluetooth();
    } else {
      const result = await nativeBluetoothScan();
      runtime.foundDevices = result.devices;
      if (!result.ok && result.reason) list.dataset.reason = result.reason;
    }
  } else if (!isNativeApp() || useDemo) {
    runtime.foundDevices = scanNetwork();
  } else {
    const hosts = runtime.state.devices.map((device) => device.host).filter(Boolean);
    runtime.foundDevices = await nativeScan(hosts);
    runtime.foundDevices = runtime.foundDevices.map((item) => {
      const saved = runtime.state.devices.find((device) => device.host && device.host === item.host && (!device.platform || !item.platform || device.platform === item.platform));
      return saved ? { ...item, name: saved.name, brand: saved.brand || item.brand } : item;
    });
  }
  if (seq !== runtime.scanSeq) return;
  if (bluetooth && !runtime.foundDevices.length && list.dataset.reason) {
    const reason = say(list.dataset.reason);
    list.innerHTML = `<p class="muted">${esc(reason || tx("bluetoothScanFailed"))}</p><button class="btn ghost block" id="scan-demo">${tx("demoBluetooth")}</button>`;
    return;
  }
  list.innerHTML = runtime.foundDevices.length
    ? scanListMarkup(runtime.foundDevices, tx, { native: isNativeApp(), bluetooth })
    : scanListMarkup([], tx, { bluetooth });
}

export function refreshScanCopy() {
  if (!document.querySelector('[data-screen="scan"].on')) return;
  const list = document.querySelector("#scan-list");
  if (!list) return;
  const bluetooth = runtime.scanTransport === "bluetooth";
  if (!runtime.foundDevices.length) {
    list.innerHTML = list.querySelector(".muted") && !list.querySelector("#scan-demo")
      ? `<p class="muted">${bluetooth ? tx("scanningBluetooth") : tx("scanning")}</p>`
      : scanListMarkup([], tx, { bluetooth });
    return;
  }
  list.innerHTML = `${scanButtonsMarkup(runtime.foundDevices, tx)}${isNativeApp() || list.querySelector("#scan-demo") ? `<button class="btn ghost block" id="scan-demo">${bluetooth ? tx("demoBluetooth") : tx("demoNetwork")}</button>` : ""}`;
}
