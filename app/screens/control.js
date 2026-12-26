import { catalogNotes, current, runtime, say, tx } from "../runtime.js";
import { displayRoom } from "../nav.js";
import { linkMeta } from "../views.js";

export function renderControl() {
  const device = current();
  const title = document.querySelector('[data-screen="tv"] .tv-head b');
  const meta = document.querySelector('[data-screen="tv"] .tv-head .meta');
  if (title) title.textContent = device?.name || tx("noTv");
  if (meta) meta.innerHTML = device ? linkMeta(device, tx) : tx("addTv");
  const homeRoom = document.querySelector("#home-room");
  const appsRoom = document.querySelector("#apps-room");
  const room = displayRoom(device?.room || runtime.state.devices.find((item) => item.kind === "tv")?.room || "Sala", tx);
  if (homeRoom) homeRoom.textContent = room.toUpperCase();
  if (appsRoom) appsRoom.textContent = `TV ${room.toUpperCase()}`;
  const rescan = document.querySelector("#tv-rescan");
  if (rescan) rescan.hidden = device?.transport !== "wifi" && device?.transport !== "bluetooth";
  const acTitle = document.querySelector('[data-screen="ac"] .h1');
  const temp = document.querySelector('[data-screen="ac"] .temp');
  if (device?.kind === "ac") {
    if (acTitle) acTitle.textContent = device.name;
    if (temp) temp.textContent = `${device.acState.temp}°`;
  }
}

export function renderBrands() {
  const list = document.querySelector("#brand-list");
  if (!list) return;
  const brands = runtime.state.catalog.brands[runtime.irKind] || [];
  list.innerHTML = brands.map((brand) => `<button class="tile" data-brand="${brand}">${brand}</button>`).join("");
  document.querySelectorAll("[data-kind]").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.kind === runtime.irKind);
  });
}

export function renderCatalog() {
  const status = catalogNotes();
  const version = document.querySelector("#catalog-version");
  const notes = document.querySelector("#catalog-notes");
  if (version) version.textContent = status.version;
  if (notes) notes.textContent = tx("codesets", { notes: say(status.notes), count: status.brands });
}
