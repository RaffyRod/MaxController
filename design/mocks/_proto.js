(function () {
  const screens = [...document.querySelectorAll("[data-screen]")];
  const toastEl = document.querySelector(".toast");
  const app = document.querySelector(".app");

  function isPreviewHost() {
    return window.matchMedia("(min-width: 560px)").matches;
  }

  function ensureChrome() {
    if (!app) return;
    if (!app.querySelector(".status")) {
      const status = document.createElement("div");
      status.className = "status";
      status.innerHTML = "<span>9:41</span><span class='sys'>LTE ▮▮▮</span>";
      app.prepend(status);
    }
    if (!app.querySelector(".home-ind")) {
      const ind = document.createElement("div");
      ind.className = "home-ind";
      ind.innerHTML = "<i></i>";
      app.append(ind);
    }
    [".backdrop", ".sheet", ".toast"].forEach((sel) => {
      const el = document.querySelector(sel);
      if (el && el.parentElement !== app) app.append(el);
    });
  }

  function mountPreview() {
    if (!isPreviewHost() || document.body.classList.contains("preview")) return;
    document.body.classList.add("preview");
    const studio = document.createElement("div");
    studio.className = "studio";
    studio.innerHTML = `
      <div class="studio-bar">
        <a href="index.html">← Propuestas</a>
        <button type="button" data-form="phone" class="on">Teléfono</button>
        <button type="button" data-form="tablet">Tablet</button>
      </div>
      <div class="handset-slot"><div class="handset"></div></div>
    `;
    document.body.prepend(studio);
    studio.querySelector(".handset").append(app);
    fitPreview();
  }

  function fitPreview() {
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

  function setForm(form) {
    document.body.classList.toggle("form-tablet", form === "tablet");
    document.querySelectorAll("[data-form]").forEach((btn) => {
      btn.classList.toggle("on", btn.dataset.form === form);
    });
    fitPreview();
  }

  function navName(name) {
    if (["tv", "ac", "teclado"].includes(name)) return "control";
    if (["scan", "add", "marca", "pair", "probar", "guardar"].includes(name)) return "home";
    return name;
  }

  function show(name) {
    screens.forEach((el) => el.classList.toggle("on", el.dataset.screen === name));
    const nav = navName(name);
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.classList.toggle("on", el.dataset.nav === nav);
    });
    app?.querySelector(".stage")?.scrollTo(0, 0);
  }

  function applyTheme(theme) {
    const dark = theme === "dark";
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("pulso-theme", dark ? "dark" : "light");
    const btn = document.querySelector("[data-theme]");
    if (btn) {
      btn.innerHTML = dark
        ? '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="3.4" fill="currentColor"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.6v2.4M12 19v2.4M2.6 12h2.4M19 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7"/></g></svg>'
        : '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M14.5 3.1A8.5 8.5 0 1 0 20.9 14 7 7 0 0 1 14.5 3.1z"/></svg>';
      btn.setAttribute("aria-label", dark ? "Modo claro" : "Modo oscuro");
    }
  }

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => toastEl.classList.remove("on"), 1400);
  }

  document.addEventListener("click", (e) => {
    const formBtn = e.target.closest("[data-form]");
    if (formBtn) {
      setForm(formBtn.dataset.form);
      return;
    }
    const themeBtn = e.target.closest("[data-theme]");
    if (themeBtn) {
      applyTheme(document.documentElement.classList.contains("dark") ? "light" : "dark");
      return;
    }
    const mode = e.target.closest("[data-mode]");
    if (mode) {
      mode.parentElement.querySelectorAll("[data-mode]").forEach((btn) => {
        btn.classList.toggle("on", btn === mode);
      });
      document.querySelectorAll("[data-pad]").forEach((pad) => {
        pad.hidden = pad.dataset.pad !== mode.dataset.mode;
      });
      return;
    }
    const go = e.target.closest("[data-go]");
    const press = e.target.closest("[data-press]");
    if (press) {
      if (navigator.vibrate) navigator.vibrate(12);
      toast(press.dataset.press);
      if (press.closest(".sheet")) {
        document.querySelector(".sheet")?.classList.remove("on");
        document.querySelector(".backdrop")?.classList.remove("on");
      }
    }
    if (go) {
      show(go.dataset.go);
      return;
    }
    const sheet = e.target.closest("[data-sheet]");
    if (sheet) {
      document.querySelector(".sheet")?.classList.add("on");
      document.querySelector(".backdrop")?.classList.add("on");
    }
    if (e.target.closest("[data-close-sheet]") || e.target.classList.contains("backdrop")) {
      document.querySelector(".sheet")?.classList.remove("on");
      document.querySelector(".backdrop")?.classList.remove("on");
    }
  });

  ensureChrome();
  mountPreview();
  if (window.matchMedia("(min-width: 700px) and (pointer: coarse)").matches) {
    document.body.classList.add("native-tablet");
  }

  const params = new URLSearchParams(location.search);
  applyTheme(params.get("theme") || localStorage.getItem("pulso-theme") || "light");
  show(params.get("s") || document.body.dataset.start || "home");
  if (params.get("form") === "tablet") setForm("tablet");
  window.addEventListener("resize", fitPreview);
  window.Pulso = { show, toast, setForm };
})();
