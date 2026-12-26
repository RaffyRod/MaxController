export const NUMBER_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
export const LETTERS = "qwertyuiopasdfghjklñzxcvbnm".split("");
export const SYMBOL_KEYS = ["@", "#", "$", "%", "&", "*", "-", "_", ".", ",", "?", "!", "/", ":", ";", "(", ")", "+", "=", "'", "\"", "¿", "¡"];

export function letterKeys(shiftOn) {
  return shiftOn ? LETTERS.map((key) => key.toUpperCase()) : LETTERS.slice();
}
