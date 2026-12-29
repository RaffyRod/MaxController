const TV_KEYS = {
  power: 0x02,
  "vol-up": 0x07,
  "vol-down": 0x0b,
  mute: 0x0f,
  "ch-up": 0x12,
  "ch-down": 0x10,
  up: 0x60,
  down: 0x61,
  left: 0x65,
  right: 0x62,
  ok: 0x68,
  back: 0x58,
  home: 0x79,
  menu: 0x1a,
  guide: 0x4f,
  play: 0x47,
  rewind: 0x45,
  forward: 0x48,
  input: 0x01,
  hdmi1: 0x01,
  hdmi2: 0x01,
  "input-tv": 0x01,
};

const SONY_KEYS = {
  power: 0x15,
  "vol-up": 0x12,
  "vol-down": 0x13,
  mute: 0x14,
  "ch-up": 0x10,
  "ch-down": 0x11,
  up: 0x74,
  down: 0x75,
  left: 0x34,
  right: 0x33,
  ok: 0x65,
  back: 0x23,
  home: 0x60,
  menu: 0x3a,
  play: 0x1a,
};

const FIRE_KEYS = {
  power: 0x46,
  home: 0x9f,
  menu: 0x45,
  back: 0x0d,
  up: 0x48,
  down: 0x4d,
  left: 0x4e,
  right: 0x49,
  ok: 0x4a,
  "vol-up": 0x0c,
  "vol-down": 0x19,
  mute: 0x4c,
  rewind: 0x16,
  play: 0x5b,
  forward: 0x17,
  guide: 0x14,
  "ch-up": 0x0f,
  "ch-down": 0x5a,
};

const AC_KEYS = {
  "power-off": 0x08,
  "power-on": 0x08,
  "temp-up": 0x0a,
  "temp-down": 0x0c,
  "mode-cool": 0x10,
  "mode-heat": 0x11,
  swing: 0x14,
  fan: 0x16,
  "mode-dry": 0x18,
};

const AUDIO_KEYS = {
  power: 0x15,
  "vol-up": 0x12,
  "vol-down": 0x13,
  mute: 0x14,
  play: 0x1a,
  input: 0x25,
  hdmi1: 0x25,
};

function bitsNec(address, command, extended) {
  const bytes = extended
    ? [address[0], address[1], command, command ^ 0xff]
    : [address, (~address) & 0xff, command, command ^ 0xff];
  const pattern = [9000, 4500];
  for (const byte of bytes) {
    for (let bit = 0; bit < 8; bit += 1) {
      pattern.push(560, byte & (1 << bit) ? 1690 : 560);
    }
  }
  pattern.push(560);
  return pattern;
}

function bitsSirc(command, device = 1) {
  const pattern = [];
  for (let repeat = 0; repeat < 3; repeat += 1) {
    pattern.push(2400, 600);
    const value = (command & 0x7f) | ((device & 0x1f) << 7);
    for (let bit = 0; bit < 12; bit += 1) {
      pattern.push(value & (1 << bit) ? 1200 : 600, 600);
    }
    pattern.push(24000);
  }
  return pattern;
}

export function patternFor(codeset, command) {
  if (!codeset) return null;
  const table = codeset.kind === "ac" ? AC_KEYS : codeset.kind === "audio" ? AUDIO_KEYS : codeset.protocol === "sirc" ? SONY_KEYS : codeset.protocol === "fire" ? FIRE_KEYS : TV_KEYS;
  const code = table[command];
  if (code == null) return null;
  if (codeset.protocol === "sirc") {
    return { frequency: 40000, pattern: bitsSirc(code, codeset.device || 1) };
  }
  if (codeset.protocol === "fire") {
    return { frequency: 38000, pattern: bitsNec(codeset.address, code, true) };
  }
  return { frequency: codeset.frequency || 38000, pattern: bitsNec(codeset.address, code, Array.isArray(codeset.address)) };
}

export function powerProbe(codeset) {
  return patternFor(codeset, codeset?.kind === "ac" ? "power-on" : "power");
}
