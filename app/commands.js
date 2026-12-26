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
  "−1°": "temp-down",
  "+1°": "temp-up",
};

export function commandId(label) {
  return COMMANDS[label] || label;
}

export function touchCommand(dx, dy) {
  if (Math.hypot(dx, dy) < 24) return "OK";
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "Derecha" : "Izquierda";
  return dy > 0 ? "Abajo" : "Arriba";
}
