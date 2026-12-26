import { activeDevice } from "../../src/logic/index.js";
import { runtime, tx } from "../runtime.js";
import { deviceListMarkup, homeSessionMarkup } from "../views.js";

export function renderHome() {
  const list = document.querySelector("#device-list");
  const session = document.querySelector(".session");
  const tv = runtime.state.devices.find((item) => item.kind === "tv") || activeDevice(runtime.state);
  if (session) {
    const card = homeSessionMarkup(tv, tx);
    session.innerHTML = card.html;
    if (card.go) session.dataset.go = card.go;
    else delete session.dataset.go;
    if (card.deviceId) session.dataset.device = card.deviceId;
    else delete session.dataset.device;
  }
  if (!list) return;
  list.innerHTML = deviceListMarkup(runtime.state.devices, tx);
}
