(function () {
  var ICONS = {
    power: '<path d="M12 3v8"/><path d="M7 6.3a7.5 7.5 0 1 0 10 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    back: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    chevl: '<path d="m15 5-7 7 7 7"/>',
    chevr: '<path d="m9 5 7 7-7 7"/>',
    chevu: '<path d="m5 15 7-7 7 7"/>',
    chevd: '<path d="m5 9 7 7 7-7"/>',
    home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
    play: '<path d="M8 5.5v13L18.5 12z" fill="currentColor"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3.2"/>',
    rew: '<path d="M11 7l-6 5 6 5zM19 7l-6 5 6 5z" fill="currentColor"/>',
    ff: '<path d="M13 7l6 5-6 5zM5 7l6 5-6 5z" fill="currentColor"/>',
    vol: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>',
    mute: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="m16 10 5 5M21 10l-5 5"/>',
    keyboard: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.01M10.5 10h.01M14 10h.01M17 10h.01M8 14h8"/>',
    more: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor"/>',
    tv: '<rect x="3" y="5" width="18" height="12.5" rx="2.5"/><path d="M9 21h6"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/>',
    fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10c-1-4 1-7 3.5-6s1 4.5-2 6.5M14 12c4-1 7 1 6 3.5s-4.5 1-6.5-2M12 14c1 4-1 7-3.5 6s-1-4.5 2-6.5M10 12c-4 1-7-1-6-3.5s4.5-1 6.5 2"/>',
    drop: '<path d="M12 3.5s6 6.5 6 10.5a6 6 0 0 1-12 0c0-4 6-10.5 6-10.5z"/>',
    swing: '<path d="M4 9c3-3 5-3 8 0s5 3 8 0M4 15c3-3 5-3 8 0s5 3 8 0"/>',
    wifi: '<path d="M4 9.5a11.5 11.5 0 0 1 16 0M7 13a7 7 0 0 1 10 0"/><circle cx="12" cy="17" r="1.2" fill="currentColor"/>',
    bt: '<path d="m7 7 10 10-5 4V3l5 4L7 17"/>',
    ir: '<circle cx="12" cy="12" r="2"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.5 5a10 10 0 0 0 0 14M19.5 5a10 10 0 0 1 0 14"/>',
    remote: '<rect x="7" y="2.5" width="10" height="19" rx="4"/><circle cx="12" cy="8" r="1.8"/><path d="M10.5 14h3M10.5 17.5h3"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>',
    input: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M8 12h8M13 9l3 3-3 3"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    shift: '<path d="M12 4 4.5 12H9v7h6v-7h4.5z"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    haptic: '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4.5 9v6M19.5 9v6"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    dpad: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',
    swipe: '<path d="M9 12V5.5a1.5 1.5 0 0 1 3 0V11l5.5 1.2a2 2 0 0 1 1.5 2.3L18 19.5H10L6.5 14a1.5 1.5 0 0 1 2.5-1.6"/>',
    refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5V9H15"/>',
    backspace: '<path d="M8 5h12v14H8l-5-7z"/><path d="m11.5 9.5 5 5M16.5 9.5l-5 5"/>',
    speaker: '<rect x="6" y="3" width="12" height="18" rx="3"/><circle cx="12" cy="14" r="3"/><circle cx="12" cy="7.5" r=".8" fill="currentColor"/>'
  };

  var symbols = Object.keys(ICONS).map(function (name) {
    return '<symbol id="i-' + name + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</symbol>';
  }).join('');
  document.body.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true">' + symbols + (window.PULSO_APPS || '') + '</svg>');

  document.querySelectorAll('[data-i]').forEach(function (el) {
    el.outerHTML = '<svg class="i ' + (el.className || '') + '" aria-hidden="true"><use href="#i-' + el.dataset.i + '"/></svg>';
  });

  var APPS = [
    ['netflix', 'Netflix'], ['youtube', 'YouTube'], ['prime', 'Prime'], ['disney', 'Disney+'],
    ['max', 'HBO Max'], ['spotify', 'Spotify'], ['apple', 'Apple TV'], ['vix', 'ViX'], ['pluto', 'Pluto']
  ];
  document.querySelectorAll('[data-apps]').forEach(function (box) {
    var count = Number(box.dataset.apps) || APPS.length;
    var labels = box.hasAttribute('data-labels');
    box.innerHTML = APPS.slice(0, count).map(function (app) {
      return '<button type="button" class="app-ico" data-press="Abriendo ' + app[1] + '" aria-label="Abrir ' + app[1] + '"><svg class="logo" aria-hidden="true"><use href="#ico-' + app[0] + '"/></svg>' + (labels ? '<span>' + app[1] + '</span>' : '') + '</button>';
    }).join('');
  });

  var phone = document.querySelector('.phone');
  var status = phone.querySelector('.status');
  if (status) status.innerHTML = '<span>9:41</span><span class="sys"><svg class="i" aria-hidden="true"><use href="#i-wifi"/></svg><b></b></span>';

  /** Shows one mock screen and syncs tabs. */
  function go(name) {
    phone.querySelectorAll('[data-screen]').forEach(function (el) { el.hidden = el.dataset.screen !== name; });
    document.querySelectorAll('[data-tab]').forEach(function (el) {
      var on = el.dataset.tab.split(' ').indexOf(name) >= 0;
      el.classList.toggle('on', on);
      if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    });
    document.querySelectorAll('.picker [data-go]').forEach(function (el) { el.classList.toggle('on', el.dataset.go === name); });
    closeSheets();
  }

  /** Hides every open bottom sheet. */
  function closeSheets() {
    phone.querySelectorAll('.sheet.on, .veil.on').forEach(function (el) { el.classList.remove('on'); });
  }

  /** Confirms a key press on the button itself and in a fixed status line. */
  function feedback(btn) {
    btn.classList.remove('hit');
    void btn.offsetWidth;
    btn.classList.add('hit');
    if (navigator.vibrate) navigator.vibrate(10);
    phone.querySelectorAll('[data-feedback]').forEach(function (line) {
      line.textContent = btn.dataset.press;
      line.classList.add('on');
      clearTimeout(line._t);
      line._t = setTimeout(function () { line.classList.remove('on'); }, 900);
    });
  }

  document.querySelectorAll('[data-pin]').forEach(function (pin) {
    var code = '';
    var cells = pin.querySelector('.cells');
    var pad = pin.querySelector('.hexpad');
    var error = pin.querySelector('.pin-msg');
    var confirm = pin.querySelector('[data-confirm]');
    pad.innerHTML = '1234567890ABCDEF'.split('').map(function (k) { return '<button type="button" data-k="' + k + '">' + k + '</button>'; }).join('') +
      '<button type="button" class="wide" data-k="del" aria-label="Borrar"><svg class="i" aria-hidden="true"><use href="#i-backspace"/></svg></button>';
    function draw() {
      cells.innerHTML = [0, 1, 2, 3, 4, 5].map(function (n) {
        return '<span class="' + (n === code.length ? 'cur' : '') + '">' + (code[n] || '') + '</span>';
      }).join('');
      confirm.disabled = code.length < 6;
    }
    pin.addEventListener('click', function (event) {
      var key = event.target.closest('[data-k]');
      if (key) {
        pin.classList.remove('bad');
        error.textContent = error.dataset.help;
        code = key.dataset.k === 'del' ? code.slice(0, -1) : (code + key.dataset.k).slice(0, 6);
        draw();
      }
      if (event.target.closest('[data-confirm]')) {
        if (code === '4F2A9C') { code = ''; draw(); go(confirm.dataset.confirm); return; }
        pin.classList.add('bad');
        error.textContent = 'Ese código no coincide. Revisa el de la TV.';
      }
    });
    draw();
  });

  var temp = 23;
  document.addEventListener('click', function (event) {
    var t = event.target.closest('button, [data-go], .veil');
    if (!t) return;
    if (t.classList.contains('veil') || t.hasAttribute('data-close')) { closeSheets(); return; }
    if (t.dataset.press) feedback(t);
    if (t.dataset.sheet) {
      closeSheets();
      phone.querySelector('.veil').classList.add('on');
      phone.querySelector('.sheet[data-name="' + t.dataset.sheet + '"]').classList.add('on');
    }
    if (t.dataset.go) go(t.dataset.go);
    if (t.hasAttribute('data-toggle')) t.setAttribute('aria-pressed', String(t.getAttribute('aria-pressed') !== 'true'));
    if (t.closest('[data-group]')) {
      var group = t.closest('[data-group]');
      group.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === t)); });
      if (t.dataset.mode) phone.querySelectorAll('[data-pane]').forEach(function (p) { p.hidden = p.dataset.pane !== t.dataset.mode; });
      if (t.dataset.room !== undefined) {
        phone.querySelectorAll('[data-inroom]').forEach(function (r) { r.hidden = t.dataset.room !== 'all' && r.dataset.inroom !== t.dataset.room; });
      }
    }
    if (t.dataset.power) {
      var target = document.getElementById(t.dataset.power);
      var on = target.classList.toggle('is-on');
      target.querySelectorAll('[data-state]').forEach(function (s) { s.textContent = on ? s.dataset.on : s.dataset.off; });
    }
    if (t.dataset.temp) {
      temp = Math.min(30, Math.max(16, temp + Number(t.dataset.temp)));
      phone.querySelectorAll('[data-tempval]').forEach(function (v) { v.textContent = temp; });
      phone.style.setProperty('--temp', ((temp - 16) / 14).toFixed(2));
    }
  });

  phone.querySelectorAll('[data-swipepad]').forEach(function (pad) {
    var start = null;
    pad.addEventListener('pointerdown', function (e) { start = [e.clientX, e.clientY]; });
    pad.addEventListener('pointerup', function (e) {
      if (!start) return;
      var dx = e.clientX - start[0];
      var dy = e.clientY - start[1];
      start = null;
      pad.dataset.press = Math.hypot(dx, dy) < 24 ? 'OK' : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'Derecha' : 'Izquierda') : (dy > 0 ? 'Abajo' : 'Arriba');
    });
  });

  phone.querySelectorAll('[data-hybrid]').forEach(function (area) {
    var start = null;
    area.addEventListener('pointerdown', function (e) { start = [e.clientX, e.clientY]; });
    area.addEventListener('pointerup', function (e) {
      if (!start) return;
      var dx = e.clientX - start[0];
      var dy = e.clientY - start[1];
      start = null;
      if (Math.hypot(dx, dy) < 24) return;
      var name = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'Derecha' : 'Izquierda') : (dy > 0 ? 'Abajo' : 'Arriba');
      feedback(area.querySelector('[data-press="' + name + '"]'));
      area._swiped = Date.now();
    });
    area.addEventListener('click', function (e) { if (area._swiped && Date.now() - area._swiped < 400) e.stopPropagation(); }, true);
  });
  phone.querySelectorAll('[data-slider]').forEach(function (slider) {
    slider.addEventListener('pointerup', function (e) {
      var box = slider.getBoundingClientRect();
      slider.dataset.press = e.clientX < box.left + box.width / 2 ? 'Bajar volumen' : 'Subir volumen';
    });
  });

  var keys = phone.querySelector('[data-keys]');
  if (keys) {
    var LAYERS = { abc: ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm'], num: ['1234567890'], sym: ['@#$%&*-_', '.,?!/:;()', '+=\'"¿¡'] };
    var layer = 'abc';
    var shift = false;
    var input = phone.querySelector('[data-kbinput]');
    var kbScreen = input.closest('.screen');
    /** Draws the active keyboard layer. */
    function drawKeys() {
      keys.className = 'kbkeys ' + layer;
      keys.innerHTML = LAYERS[layer].map(function (row) {
        return row.split('').map(function (k) {
          var shown = shift ? k.toUpperCase() : k;
          var safe = shown.replace('&', '&amp;').replace('"', '&quot;');
          return '<button type="button" data-key="' + safe + '">' + safe + '</button>';
        }).join('');
      }).join('<span class="line"></span>');
    }
    kbScreen.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.layer) { layer = b.dataset.layer; drawKeys(); }
      if (b.hasAttribute('data-shift')) { shift = !shift; drawKeys(); }
      if (b.dataset.key) input.value += b.dataset.key;
      if (b.hasAttribute('data-del')) input.value = input.value.slice(0, -1);
      if (b.hasAttribute('data-kbsend')) input.value = '';
      if (b.hasAttribute('data-phonekb')) { input.inputMode = 'text'; input.focus(); }
    });
    drawKeys();
  }

  var picker = document.querySelector('.picker');
  if (picker) {
    picker.innerHTML = Array.prototype.map.call(phone.querySelectorAll('[data-screen]'), function (s) {
      return '<button type="button" data-go="' + s.dataset.screen + '">' + s.dataset.label + '</button>';
    }).join('');
  }

  var params = new URLSearchParams(location.search);
  if (params.has('embed')) document.body.classList.add('embed');
  phone.style.setProperty('--temp', ((temp - 16) / 14).toFixed(2));
  go(params.get('s') || document.body.dataset.start);

  /** Scales the phone frame to fit the viewport. */
  function fit() {
    var slot = phone.parentElement;
    var embed = document.body.classList.contains('embed');
    var scale = embed ? window.innerWidth / 390 : Math.min(1, (window.innerHeight - 40) / 844, (window.innerWidth - 24) / 390);
    phone.style.transform = 'scale(' + scale + ')';
    slot.style.width = 390 * scale + 'px';
    slot.style.height = 844 * scale + 'px';
  }
  window.addEventListener('resize', fit);
  fit();
})();
