import { wifiLinked } from "../src/logic/index.js";
import { icon } from "./icons.js";
import { THEMES, themeKey } from "./themes.js";
import { displayRoom, platformLabel } from "./nav.js";

const QUICK_APPS = ["netflix", "youtube", "prime", "disney", "max"];

/** Escapes user and network strings before they go into markup. */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function needsPair(device) {
  return (device.transport === "wifi" || device.transport === "bluetooth") && !wifiLinked(device);
}

function appLogo(appId) {
  const symbol = appId === "appletv" ? "apple" : appId;
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#ico-${symbol}"/></svg>`;
}

export function appsMarkup(apps) {
  return Object.entries(apps)
    .map(([id, app]) => `<button class="app-ico" data-app="${id}">${appLogo(id)}<span>${esc(app.label)}</span></button>`)
    .join("");
}

export function linkMeta(device, tx, withBrand = true) {
  const linked = wifiLinked(device);
  const transport = device.transport === "bluetooth" ? "Bluetooth" : device.transport === "wifi" ? (linked ? "Wi-Fi" : tx("unpaired")) : "IR";
  const brand = withBrand && device.brand ? `${esc(device.brand)} · ` : "";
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
      html: `<div><b>${esc(tv.name)}</b><div class="meta">${linkMeta(tv, tx)}</div></div><span class="btn">${tx("pair")}</span>`,
      go: "",
      deviceId: "",
      pairId: tv.id,
    };
  }
  return {
    html: `<div><b>${esc(tv.name)}</b><div class="meta">${linkMeta(tv, tx)}</div></div><span class="btn">${tx("control")}</span>`,
    go: "",
    deviceId: tv.id,
    pairId: "",
  };
}

export function homeLead(devices, tx) {
  if (!devices.length) return tx("homeLead");
  const pending = devices.filter(needsPair).length;
  const ready = devices.length - pending;
  return pending ? tx("leadPending", { ready, pending }) : tx("leadReady", { ready });
}

export function roomNames(devices, tx) {
  return [...new Set(devices.map((device) => displayRoom(device.room, tx)))];
}

export function roomMenuMarkup(devices, selected, open, tx) {
  const label = selected || tx("all");
  const option = (value, text) =>
    `<button class="room-option${value === selected ? " on" : ""}" role="option" data-room="${esc(value)}" aria-selected="${value === selected}">${esc(text)}</button>`;
  const options = option("", tx("all")) + roomNames(devices, tx).map((room) => option(room, room)).join("");
  return `<button type="button" class="room-toggle" data-room-toggle aria-expanded="${open}" aria-controls="room-options" aria-label="${esc(tx("rooms"))}"><span>${esc(label)}</span>${icon("down")}</button><div class="room-options" id="room-options" role="listbox" aria-label="${esc(tx("rooms"))}"${open ? "" : " hidden"}>${options}</div>`;
}

function quickButton(id, press, name, label) {
  return `<button data-target="${id}" data-press="${press}" aria-label="${esc(label)}">${icon(name)}</button>`;
}

function deviceCard(device, tx, activeId) {
  const id = esc(device.id);
  const name = esc(device.name);
  const ac = device.kind === "ac";
  const pair = needsPair(device);
  const kind = ac ? "snow" : device.kind === "audio" ? "audio" : "tv";
  const active = device.id === activeId && !pair;
  const wide = active && device.kind === "tv";
  const target = pair ? `data-pair="${id}"` : `data-device="${id}"`;
  const detail = ac
    ? `<span class="dot${device.acState?.power === false ? " off" : ""}"></span> IR · ${device.acState?.power === false ? tx("off") : `${device.acState?.temp ?? 24}°`}`
    : linkMeta(device, tx, device.transport !== "bluetooth");
  const open = `<button class="dev-open" ${target}><b>${name}</b><span class="meta${pair ? " warn" : ""}">${detail}</span></button>`;
  const remove = `<button class="dev-more" data-delete="${id}" aria-label="${tx("delete")} ${name}">${icon("trash")}</button>`;
  const head = `<div class="dev-top"><span class="dev-ico">${icon(kind)}</span>${wide ? open : ""}${remove}</div>`;

  let quick;
  if (pair) {
    quick = `<button data-pair="${id}">${tx("pair")}</button>`;
  } else if (ac) {
    quick = quickButton(id, "−1°", "minus", "−1°") + quickButton(id, "+1°", "plus", "+1°");
  } else if (wide) {
    quick =
      quickButton(id, "Vol −", "minus", tx("volDown")) +
      quickButton(id, "Play/Pause", "play", tx("playPause")) +
      quickButton(id, "Vol +", "plus", tx("volUp")) +
      quickButton(id, "Power", "power", tx("power"));
  } else {
    quick = quickButton(id, "Power", "power", tx("power"));
    if (!device.hideMute) quick += quickButton(id, "Mute", "mute", tx("muteShort"));
  }
  const apps =
    wide && device.transport === "wifi"
      ? `<div class="quick-apps">${QUICK_APPS.map((app) => `<button data-target="${id}" data-app="${app}" aria-label="${app}">${appLogo(app)}</button>`).join("")}</div>`
      : "";
  return `<div class="dev${wide ? " wide" : ""}${active ? " on" : ""}">${head}${wide ? "" : open}${apps}<div class="quick">${quick}</div></div>`;
}

export function deviceListMarkup(devices, tx, options = {}) {
  if (!devices.length) return `<p class="muted empty">${tx("noSaved")}</p>`;
  const rooms = options.room ? [options.room] : roomNames(devices, tx);
  return rooms
    .map((room) => {
      const inRoom = devices
        .filter((device) => displayRoom(device.room, tx) === room)
        .sort((a, b) => Number(b.id === options.activeId) - Number(a.id === options.activeId));
      if (!inRoom.length) return "";
      return `<h2 class="room-t">${esc(room)}</h2><div class="dev-grid">${inRoom.map((device) => deviceCard(device, tx, options.activeId)).join("")}</div>`;
    })
    .join("");
}

/** Builds one switch per remote device to show or hide its mute button. */
export function mutePrefsMarkup(devices, tx) {
  return devices
    .filter((device) => device.kind !== "ac")
    .map((device) => {
      const name = esc(device.name);
      const shown = !device.hideMute;
      return `<div class="setrow">${icon("mute")}<div class="grow">${name}<small>${tx(shown ? "muteShown" : "muteHidden")}</small></div><button class="switch" data-mute-pref="${esc(device.id)}" role="switch" aria-checked="${shown}" aria-label="${tx("muteButton")} ${name}"></button></div>`;
    })
    .join("");
}

/** Builds the colour theme picker. */
export function themePickerMarkup(selected, tx) {
  return THEMES.map((theme) => {
    const on = theme.id === selected;
    const swatch = `background:linear-gradient(135deg,${theme.bg} 0 50%,${theme.card} 50%)`;
    return `<button class="swatch" data-palette="${theme.id}" aria-pressed="${on}"><span class="dotc" style="${swatch}"><i style="background:${theme.accentImage || theme.accent}"></i></span><span>${tx(themeKey(theme.id))}</span></button>`;
  }).join("");
}

export function deviceConfirmMarkup(device, tx) {
  if (!device) return "";
  return `<div class="confirm"><b>${esc(device.name)}</b><p class="muted">${tx("deleteAsk")}</p><div class="grid-2"><button class="btn ghost" data-delete-no>${tx("cancel")}</button><button class="btn danger" data-delete-yes="${esc(device.id)}">${tx("delete")}</button></div></div>`;
}

export function scanButtonsMarkup(items, tx) {
  return items
    .map((item) => {
      const hint = item.pair === "pin" ? tx("needsPin") : item.pair === "none" ? tx("noPin") : tx("acceptOnTv");
      const label = platformLabel(item) || "";
      return `<button class="found" data-found="${esc(item.id)}"><div class="avatar">${icon(item.transport === "bluetooth" ? "bt" : "tv")}</div><div><b>${esc(item.name)}</b><div class="meta">${esc(label)} · ${hint} · ${esc(item.host || "")}</div></div>${icon("right")}</button>`;
    })
    .join("");
}

export function scanListMarkup(items, tx, options = {}) {
  const demo = `<button class="btn ghost block" id="scan-demo">${options.bluetooth ? tx("demoBluetooth") : tx("demoNetwork")}</button>`;
  if (!items.length) return `<p class="muted">${options.bluetooth ? tx("noneBluetooth") : tx("noneFound")}</p>${demo}`;
  return `${scanButtonsMarkup(items, tx)}${options.native || options.keepDemo ? demo : ""}`;
}
