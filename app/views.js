import { wifiLinked } from "../src/logic/index.js";
import { platformLabel } from "./nav.js";

export function linkMeta(device, tx, withBrand = true) {
  const linked = wifiLinked(device);
  const transport = device.transport === "bluetooth" ? "Bluetooth" : device.transport === "wifi" ? (linked ? "Wi-Fi" : tx("unpaired")) : "IR";
  const brand = withBrand && device.brand ? `${device.brand} · ` : "";
  return `<span class="dot${linked ? "" : " off"}"></span> ${brand}${transport}`;
}

export function homeSessionMarkup(tv, tx) {
  if (!tv) {
    return {
      html: `<div><b>${tx("noTv")}</b><div class="meta">${tx("addDevice")}</div></div><span class="btn">${tx("add")}</span>`,
      go: "add",
      deviceId: "",
      pairId: "",
    };
  }
  if (!wifiLinked(tv)) {
    return {
      html: `<div><b>${tv.name}</b><div class="meta">${linkMeta(tv, tx)}</div></div><span class="btn">${tx("pair")}</span>`,
      go: "",
      deviceId: "",
      pairId: tv.id,
    };
  }
  return {
    html: `<div><b>${tv.name}</b><div class="meta">${linkMeta(tv, tx)}</div></div><span class="btn">${tx("control")}</span>`,
    go: "",
    deviceId: tv.id,
    pairId: "",
  };
}

export function deviceListMarkup(devices, tx) {
  if (!devices.length) return `<p class="muted">${tx("noSaved")}</p>`;
  return devices
    .map((device) => {
      const detail =
        device.kind === "ac"
          ? `<span class="dot"></span> IR · ${device.acState?.temp ?? 24}°`
          : linkMeta(device, tx, false);
      const icon = device.kind === "ac" ? "ico-ac" : device.kind === "audio" ? "ico-audio" : "ico-tv";
      const needsPair = (device.transport === "wifi" || device.transport === "bluetooth") && !wifiLinked(device);
      const action = needsPair ? tx("pair") : tx("open");
      const target = needsPair ? `data-pair="${device.id}"` : `data-device="${device.id}"`;
      return `<div class="device-row"><button class="device" ${target}><div class="avatar"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${icon}"/></svg></div><div><b>${device.name}</b><div class="meta">${detail}</div></div><span class="go-ctl">${action}</span></button><button class="btn ghost device-del" data-delete="${device.id}">${tx("delete")}</button></div>`;
    })
    .join("");
}

export function deviceConfirmMarkup(device, tx) {
  if (!device) return "";
  return `<div class="card"><b>${device.name}</b><p class="muted">${tx("deleteAsk")}</p><div class="row"><button class="btn" data-delete-yes="${device.id}">${tx("delete")}</button><button class="btn ghost" data-delete-no>${tx("cancel")}</button></div></div>`;
}

export function scanButtonsMarkup(items, tx) {
  return items
    .map((item) => {
      const hint = item.pair === "pin" ? tx("needsPin") : item.pair === "none" ? tx("noPin") : tx("acceptOnTv");
      return `<button class="found" data-found="${item.id}"><div class="avatar"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ico-tv"/></svg></div><div><b>${item.name}</b><div class="meta">${platformLabel(item)} · ${hint} · ${item.host || ""}</div></div><span><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ico-next"/></svg></span></button>`;
    })
    .join("");
}

export function scanListMarkup(items, tx, options = {}) {
  const demo = `<button class="btn ghost block" id="scan-demo">${options.bluetooth ? tx("demoBluetooth") : tx("demoNetwork")}</button>`;
  if (!items.length) return `<p class="muted">${options.bluetooth ? tx("noneBluetooth") : tx("noneFound")}</p>${demo}`;
  return `${scanButtonsMarkup(items, tx)}${options.native || options.keepDemo ? demo : ""}`;
}
