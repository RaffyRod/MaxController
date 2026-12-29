const PATHS = {
  power: '<path d="M12 3v8"/><path d="M7 6.3a7.5 7.5 0 1 0 10 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  back: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  up: '<path d="m5 15 7-7 7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  play: '<path d="M5 5.5v13l9-6.5z" fill="currentColor"/><path d="M17.5 6v12"/>',
  rew: '<path d="M11 7l-6 5 6 5zM19 7l-6 5 6 5z" fill="currentColor"/>',
  ff: '<path d="M13 7l6 5-6 5zM5 7l6 5-6 5z" fill="currentColor"/>',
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
  guide: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M3.5 9h17M9 9v11"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  haptic: '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4.5 9v6M19.5 9v6"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  dpad: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',
  swipe: '<path d="M9 12V5.5a1.5 1.5 0 0 1 3 0V11l5.5 1.2a2 2 0 0 1 1.5 2.3L18 19.5H10L6.5 14a1.5 1.5 0 0 1 2.5-1.6"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5V9H15"/>',
  backspace: '<path d="M8 5h12v14H8l-5-7z"/><path d="m11.5 9.5 5 5M16.5 9.5l-5 5"/>',
  shift: '<path d="M12 4 4.5 12H9v7h6v-7h4.5z"/>',
  audio: '<rect x="6" y="3" width="12" height="18" rx="3"/><circle cx="12" cy="14" r="3"/><circle cx="12" cy="7.5" r=".8" fill="currentColor"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.5-2.2-.6-1.4.3-2.8 1.8-2.8H17a4 4 0 0 0 4-4c0-5-4-9-9-9z"/><circle cx="7.5" cy="11" r="1" fill="currentColor"/><circle cx="11" cy="7.2" r="1" fill="currentColor"/><circle cx="15.8" cy="8.5" r="1" fill="currentColor"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
};

export function icon(name) {
  return `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ""}</svg>`;
}

export function mountIcons(root = document) {
  root.querySelectorAll("i[data-icon]").forEach((el) => {
    el.outerHTML = icon(el.dataset.icon);
  });
}
