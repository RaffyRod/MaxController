import { isNativeApp, nativeTheme } from "../native.js";
import { runtime, tx } from "../runtime.js";
import { THEME_STORAGE_KEY, THEME_TOKENS, themeById, themeKey } from "../themes.js";
import { themePickerMarkup } from "../views.js";

export function applyTheme(id) {
  const theme = themeById(id);
  const root = document.documentElement;
  runtime.theme = theme.id;
  root.classList.toggle("dark", theme.dark);
  THEME_TOKENS.forEach((name) => (theme.tokens ? root.style.setProperty(name, theme.tokens[name]) : root.style.removeProperty(name)));
  localStorage.setItem(THEME_STORAGE_KEY, theme.id);
  renderThemes();
  if (isNativeApp()) nativeTheme(theme.dark, theme.bg);
}

export function renderThemes() {
  const picker = document.querySelector("#theme-grid");
  if (!picker || !runtime.theme) return;
  picker.innerHTML = themePickerMarkup(runtime.theme, tx);
  document.querySelector("#theme-name").textContent = tx(themeKey(runtime.theme));
}

export function applyLanguage(next = runtime.lang) {
  runtime.lang = next === "en" ? "en" : "es";
  localStorage.setItem("pulso-lang", runtime.lang);
  document.documentElement.lang = runtime.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = tx(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    el.innerHTML = tx(el.dataset.i18nHtml);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", tx(el.dataset.i18nAria));
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.setAttribute("placeholder", tx(el.dataset.i18nPlaceholder));
  });
  const langBtn = document.querySelector("[data-lang]");
  if (langBtn) {
    langBtn.textContent = tx("langCode");
    langBtn.setAttribute("aria-label", tx("switchToEnglish"));
  }
  runtime.irNote = runtime.caps.native ? (runtime.caps.ir ? tx("irReady") : tx("noIr")) : tx("brandMeta");
  const irMeta = document.querySelector('[data-go="marca"] .meta');
  if (irMeta) irMeta.textContent = runtime.irNote;
  const roomField = document.querySelector("#save-room");
  if (roomField && ["Sala", "Living"].includes(roomField.value)) roomField.value = tx("living");
  document.querySelectorAll("[data-form]").forEach((btn) => {
    btn.textContent = btn.dataset.form === "tablet" ? tx("tablet") : tx("phone");
  });
  const proposals = document.querySelector(".studio-bar a");
  if (proposals) proposals.textContent = tx("proposals");
}

export function fitPreview() {
  if (!document.body.classList.contains("preview")) return;
  const slot = document.querySelector(".handset-slot");
  const handset = document.querySelector(".handset");
  if (!slot || !handset) return;
  const tablet = document.body.classList.contains("form-tablet");
  const w = tablet ? 820 : 390;
  const h = tablet ? 1024 : 844;
  handset.style.width = w + "px";
  handset.style.height = h + "px";
  const barH = document.querySelector(".studio-bar")?.getBoundingClientRect().height || 40;
  const scale = Math.min(1, (window.innerWidth - 28) / w, (window.innerHeight - barH - 40) / h);
  handset.style.transform = "scale(" + scale + ")";
  slot.style.width = w * scale + "px";
  slot.style.height = h * scale + "px";
}

export function setForm(form) {
  document.body.classList.toggle("form-tablet", form === "tablet");
  document.querySelectorAll("[data-form]").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.form === form);
  });
  fitPreview();
}

export function mountPreview() {
  if (isNativeApp()) return;
  if (!window.matchMedia("(min-width: 560px)").matches || document.body.classList.contains("preview")) return;
  document.body.classList.add("preview");
  const studio = document.createElement("div");
  studio.className = "studio";
  studio.innerHTML = `
    <div class="studio-bar">
      <a href="../design/mocks/index.html">${tx("proposals")}</a>
      <button type="button" data-form="phone" class="on">${tx("phone")}</button>
      <button type="button" data-form="tablet">${tx("tablet")}</button>
    </div>
    <div class="handset-slot"><div class="handset"></div></div>
  `;
  document.body.prepend(studio);
  studio.querySelector(".handset").append(runtime.app);
  fitPreview();
}

export function ensureChrome() {
  if (!isNativeApp() && !runtime.app.querySelector(".status")) {
    const status = document.createElement("div");
    status.className = "status";
    status.innerHTML = "<span>9:41</span><span class='sys'>LTE ▮▮▮</span>";
    runtime.app.prepend(status);
  }
  if (!isNativeApp() && !runtime.app.querySelector(".home-ind")) {
    const ind = document.createElement("div");
    ind.className = "home-ind";
    ind.innerHTML = "<i></i>";
    runtime.app.append(ind);
  }
  [".backdrop", ".sheet", ".toast"].forEach((sel) => {
    const el = document.querySelector(sel);
    if (el && el.parentElement !== runtime.app) runtime.app.append(el);
  });
}
