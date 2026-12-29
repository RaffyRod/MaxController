import { patternFor } from "../src/logic/ir.js";

export const COMMANDS = {
  "Vol +": "vol-up",
  Mute: "mute",
  "Vol −": "vol-down",
  "Canal +": "ch-up",
  "Canal −": "ch-down",
  Atrás: "back",
  Home: "home",
  Guía: "guide",
  Menú: "menu",
  Power: "power",
  Arriba: "up",
  Abajo: "down",
  Izquierda: "left",
  Derecha: "right",
  OK: "ok",
  "Play/Pause": "play",
  Retroceder: "rewind",
  Adelantar: "forward",
  Entradas: "input",
  Configuración: "settings",
  "Entrada HDMI 1": "hdmi1",
  "Entrada HDMI 2": "hdmi2",
  "Entrada HDMI 3": "hdmi3",
  "Entrada TV": "input-tv",
  "Entrada AV": "av",
  "Entrada USB": "usb",
  "Modo frío": "mode-cool",
  "Modo calor": "mode-heat",
  Swing: "swing",
  Ventilador: "fan",
  "Modo seco": "mode-dry",
  "Apagar AC": "power-off",
  "Encender AC": "power-on",
  "−1°": "temp-down",
  "+1°": "temp-up",
};

const FEEDBACK = {
  "vol-up": "volUp",
  "vol-down": "volDown",
  mute: "muteShort",
  "ch-up": "chUp",
  "ch-down": "chDown",
  back: "back",
  home: "tvHome",
  guide: "guide",
  menu: "tvMenu",
  power: "power",
  up: "up",
  down: "down",
  left: "left",
  right: "right",
  play: "playPause",
  rewind: "rewind",
  forward: "forward",
  input: "inputs",
  settings: "tvSettings",
  "mode-cool": "cool",
  "mode-heat": "heat",
  "mode-dry": "dry",
  swing: "swing",
  fan: "fan",
};

const UNSUPPORTED = {
  firetv: ["ch-up", "ch-down", "delete"],
  vizio: ["guide", "settings", "delete"],
  roku: ["guide", "settings"],
  samsung: ["delete"],
  lg: ["settings", "delete"],
  bluetooth: ["input", "guide", "settings"],
};

export function commandId(label) {
  return COMMANDS[label] || label;
}

/** Returns the i18n key describing a remote command. */
export function feedbackKey(command) {
  return FEEDBACK[command] || "";
}

/** Tells whether a device can carry out an optional remote command. */
export function supportsCommand(device, command, catalog) {
  if (!device) return true;
  if (command === "mute" && device.hideMute) return false;
  if (device.transport === "ir") {
    const codeset = catalog?.codesets?.find((item) => item.id === device.codesetId);
    return Boolean(patternFor(codeset, command));
  }
  const platform = device.transport === "bluetooth" ? "bluetooth" : device.platform;
  return !(UNSUPPORTED[platform] || []).includes(command);
}

export function touchCommand(dx, dy) {
  if (Math.hypot(dx, dy) < 24) return "OK";
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "Derecha" : "Izquierda";
  return dy > 0 ? "Abajo" : "Arriba";
}

/** Runs tasks one after another and drops the excess when too many are waiting. */
export function createQueue(limit = 32) {
  let tail = Promise.resolve();
  let waiting = 0;
  let generation = 0;
  return {
    push(task) {
      if (waiting >= limit) return Promise.resolve(false);
      waiting += 1;
      const mine = generation;
      tail = tail
        .then(() => (mine === generation ? task() : false))
        .catch(() => false)
        .finally(() => {
          waiting -= 1;
        });
      return tail;
    },
    clear() {
      generation += 1;
    },
  };
}
