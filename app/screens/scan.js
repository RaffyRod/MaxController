import { scanNetwork } from "../../src/logic/index.js";
import { isNativeApp, nativeScan } from "../native.js";
import { runtime, tx } from "../runtime.js";
import { scanButtonsMarkup, scanListMarkup } from "../views.js";

export async function renderScan(useDemo = false) {
  const list = document.querySelector("#scan-list");
  if (!list) return;
  const seq = ++runtime.scanSeq;
  list.innerHTML = `<p class="muted">${tx("scanning")}</p>`;
  if (!isNativeApp() || useDemo) {
    runtime.foundDevices = scanNetwork();
  } else {
    const hosts = runtime.state.devices.map((device) => device.host).filter(Boolean);
    runtime.foundDevices = await nativeScan(hosts);
    runtime.foundDevices = runtime.foundDevices.map((item) => {
      const saved = runtime.state.devices.find((device) => device.host && device.host === item.host);
      return saved ? { ...item, name: saved.name, brand: saved.brand || item.brand } : item;
    });
  }
  if (seq !== runtime.scanSeq) return;
  list.innerHTML = runtime.foundDevices.length
    ? scanListMarkup(runtime.foundDevices, tx, { native: isNativeApp() })
    : scanListMarkup([], tx);
}

export function refreshScanCopy() {
  if (!document.querySelector('[data-screen="scan"].on')) return;
  const list = document.querySelector("#scan-list");
  if (!list) return;
  if (!runtime.foundDevices.length) {
    list.innerHTML = list.querySelector(".muted") && !list.querySelector("#scan-demo")
      ? `<p class="muted">${tx("scanning")}</p>`
      : scanListMarkup([], tx);
    return;
  }
  list.innerHTML = `${scanButtonsMarkup(runtime.foundDevices, tx)}${isNativeApp() || list.querySelector("#scan-demo") ? `<button class="btn ghost block" id="scan-demo">${tx("demoNetwork")}</button>` : ""}`;
}
