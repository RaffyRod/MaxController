export const NUMBER_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
export const LETTERS = "qwertyuiopasdfghjklñzxcvbnm".split("");
export const SYMBOL_KEYS = ["@", "#", "$", "%", "&", "*", "-", "_", ".", ",", "?", "!", "/", ":", ";", "(", ")", "+", "=", "'", "\"", "¿", "¡"];

export function letterKeys(shiftOn) {
  return shiftOn ? LETTERS.map((key) => key.toUpperCase()) : LETTERS.slice();
}

/** Splits a keyboard layer into the rows shown on screen. */
export function keyRows(layer, shiftOn) {
  if (layer === "num") return [NUMBER_KEYS.slice(0, 5), NUMBER_KEYS.slice(5)];
  if (layer === "sym") return [SYMBOL_KEYS.slice(0, 8), SYMBOL_KEYS.slice(8, 16), SYMBOL_KEYS.slice(16)];
  const keys = letterKeys(shiftOn);
  return [keys.slice(0, 10), keys.slice(10, 20), keys.slice(20)];
}
