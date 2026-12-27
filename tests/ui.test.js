import test from "node:test";
import assert from "node:assert/strict";
import { commandId, touchCommand } from "../app/commands.js";
import { letterKeys, NUMBER_KEYS, SYMBOL_KEYS } from "../app/keyboard-layout.js";
import { displayRoom, greetingKey, navName, pairLost, platformLabel } from "../app/nav.js";
import { pairView } from "../app/pair-view.js";
import { deviceListMarkup, homeSessionMarkup, scanButtonsMarkup } from "../app/views.js";
import { t } from "../app/i18n.js";

const tx = (key, vars) => t("es", key, vars);
const txEn = (key, vars) => t("en", key, vars);

test("remote labels keep the stable command ids", () => {
  assert.equal(commandId("Canal +"), "ch-up");
  assert.equal(commandId("Menú"), "menu");
  assert.equal(commandId("vol-up"), "vol-up");
  assert.equal(commandId("Mute"), "mute");
  assert.equal(commandId("Vol +"), "vol-up");
  assert.equal(commandId("Vol −"), "vol-down");
});

test("touch pad maps a tap to OK and a swipe to one direction", () => {
  assert.equal(touchCommand(4, 3), "OK");
  assert.equal(touchCommand(40, 8), "Derecha");
  assert.equal(touchCommand(-40, 8), "Izquierda");
  assert.equal(touchCommand(4, 40), "Abajo");
  assert.equal(touchCommand(4, -40), "Arriba");
});

test("navigation groups remote and setup screens", () => {
  assert.equal(navName("teclado"), "control");
  assert.equal(navName("pair"), "home");
  assert.equal(navName("apps"), "apps");
});

test("greeting follows the hour and rooms keep a translated label", () => {
  assert.equal(greetingKey(8), "goodMorning");
  assert.equal(greetingKey(15), "goodAfternoon");
  assert.equal(greetingKey(21), "goodEvening");
  assert.equal(displayRoom("Sala", txEn), "Living");
});

test("lost pairing is detected from TV and plugin reasons", () => {
  assert.equal(pairLost("La Fire TV ya no reconoce este control"), true);
  assert.equal(pairLost("Falta emparejar la Vizio"), true);
  assert.equal(pairLost("La TV no respondió por Wi-Fi"), false);
});

test("keyboard layout keeps numbers, ñ and symbols", () => {
  assert.deepEqual(NUMBER_KEYS, ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]);
  assert.equal(letterKeys(false).includes("ñ"), true);
  assert.equal(letterKeys(true).includes("Ñ"), true);
  assert.equal(SYMBOL_KEYS.includes("¿"), true);
});

test("home markup asks to pair an unlinked TV and lists saved devices", () => {
  const tv = { id: "tv-1", name: "Sala", brand: "Toshiba", transport: "wifi", platform: "firetv", token: null };
  const session = homeSessionMarkup(tv, tx);
  assert.equal(session.pairId, "tv-1");
  assert.match(session.html, /Emparejar/);
  assert.match(deviceListMarkup([tv], tx), /data-pair="tv-1"/);
  assert.match(deviceListMarkup([tv], tx), /data-delete="tv-1"/);
  assert.match(deviceListMarkup([], tx), /Todavía no hay dispositivos guardados/);
});

test("Bluetooth devices are labeled and unpaired ones ask to pair over Bluetooth", () => {
  const tv = { id: "bt-1", name: "TV Bluetooth", brand: "Bluetooth", transport: "bluetooth", platform: "bluetooth", token: null };
  const session = homeSessionMarkup(tv, tx);
  assert.equal(session.pairId, "bt-1");
  assert.match(deviceListMarkup([tv], tx), /Bluetooth/);
  assert.equal(platformLabel(tv), "Bluetooth");
  assert.equal(navName("bluetooth"), "home");
});

test("scan markup labels the platform and PIN requirement", () => {
  const html = scanButtonsMarkup([{ id: "found-1", name: "Fire", platform: "firetv", pair: "pin", host: "10.0.0.8" }], txEn);
  assert.match(html, /Fire TV/);
  assert.match(html, /Asks for PIN/);
  assert.equal(platformLabel({ platform: "androidtv" }), "Google TV");
});

test("pair view asks for the platform PIN and hides retry while waiting", () => {
  const view = pairView({ step: "pin", found: { platform: "androidtv" }, pin: "" }, true, txEn, (message) => message);
  assert.equal(view.title, "Enter the PIN");
  assert.equal(view.maxLength, 6);
  assert.equal(view.retryHidden, true);
  assert.equal(view.confirmDisabled, true);
});
