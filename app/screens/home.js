import { BASE_CATALOG, activeDevice } from "../../src/logic/index.js";
import { icon } from "../icons.js";
import { runtime, tx } from "../runtime.js";
import { deviceConfirmMarkup, deviceListMarkup, homeLead, homeSessionMarkup, roomMenuMarkup, roomNames } from "../views.js";

export function renderHome() {
  const list = document.querySelector("#device-list");
  const lead = document.querySelector("#home-lead");
  const menu = document.querySelector("#room-pick");
  const devices = runtime.state.devices;
  if (runtime.roomFilter && !roomNames(devices, tx).includes(runtime.roomFilter)) runtime.roomFilter = "";
  if (!devices.length) runtime.roomMenuOpen = false;
  if (lead) lead.textContent = homeLead(devices, tx);
  if (menu) {
    menu.hidden = !devices.length;
    menu.innerHTML = roomMenuMarkup(devices, runtime.roomFilter, runtime.roomMenuOpen, tx);
  }
  if (!list) return;
  const doomed = runtime.confirmDelete && devices.find((item) => item.id === runtime.confirmDelete);
  const empty = devices.length ? "" : `<button class="session" data-go="add">${homeSessionMarkup(null, tx).html}</button>`;
  const add = devices.length ? `<button class="dev dev-add wide-add" data-go="add">${icon("plus")}<span>${tx("addDeviceTitle")}</span></button>` : "";
  list.innerHTML =
    (doomed ? deviceConfirmMarkup(doomed, tx) : "") +
    empty +
    deviceListMarkup(devices, tx, { activeId: activeDevice(runtime.state)?.id, room: runtime.roomFilter }) +
    add;
  list.querySelectorAll(".quick-apps [data-app]").forEach((btn) => {
    const app = (runtime.state.catalog.apps || BASE_CATALOG.apps)[btn.dataset.app];
    if (app) btn.setAttribute("aria-label", app.label);
  });
  if (doomed) list.scrollTop = 0;
}
