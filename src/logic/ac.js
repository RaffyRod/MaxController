const MODES = ["cool", "heat", "dry", "fan"];
const FANS = ["auto", "low", "mid", "high"];

export function defaultAcState() {
  return {
    power: true,
    mode: "cool",
    temp: 24,
    fan: "auto",
    swing: false,
  };
}

export function applyAcCommand(state, command) {
  const next = { ...defaultAcState(), ...state };
  if (command === "power-off") next.power = false;
  if (command === "power-on") next.power = true;
  if (command === "temp-up") next.temp = Math.min(30, next.temp + 1);
  if (command === "temp-down") next.temp = Math.max(16, next.temp - 1);
  if (command === "mode-cool") next.mode = "cool";
  if (command === "mode-heat") next.mode = "heat";
  if (command === "mode-dry") next.mode = "dry";
  if (command === "mode-fan") next.mode = "fan";
  if (command === "swing") next.swing = !next.swing;
  if (command === "fan") {
    const index = FANS.indexOf(next.fan);
    next.fan = FANS[(index + 1) % FANS.length];
  }
  if (!MODES.includes(next.mode)) next.mode = "cool";
  return next;
}

export function encodeAcFrame(brand, codesetId, state) {
  return {
    brand,
    codesetId,
    power: state.power,
    mode: state.mode,
    temp: state.temp,
    fan: state.fan,
    swing: state.swing,
  };
}
