import test from "node:test";
import assert from "node:assert/strict";
import { commandId, touchCommand } from "../app/commands.js";
import { letterKeys, NUMBER_KEYS, SYMBOL_KEYS } from "../app/keyboard-layout.js";
import { backTarget, displayRoom, greetingKey, navName, pairLost, platformLabel } from "../app/nav.js";
import { pairView } from "../app/pair-view.js";
import { deviceListMarkup, homeSessionMarkup, roomMenuMarkup, scanButtonsMarkup } from "../app/views.js";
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
  assert.equal(backTarget("teclado"), "tv");
  assert.equal(backTarget("tv"), "home");
  assert.equal(backTarget("home"), "");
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

test("room menu lists every saved room under the current choice", () => {
  const devices = [
    { room: "Sala" },
    { room: "Colmado" },
    { room: "Sala San Juan" },
  ];
  const closed = roomMenuMarkup(devices, "", false, tx);
  assert.match(closed, /aria-expanded="false"/);
  assert.match(closed, /<span>Todas<\/span>/);
  assert.match(closed, /hidden/);
  const open = roomMenuMarkup(devices, "Colmado", true, tx);
  assert.match(open, /aria-expanded="true"/);
  assert.match(open, /<span>Colmado<\/span>/);
  assert.match(open, /data-room="Sala San Juan"/);
  assert.doesNotMatch(open, / hidden/);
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

test("optional commands follow what each platform supports", async () => {
  const { supportsCommand, feedbackKey } = await import("../app/commands.js");
  const fire = { transport: "wifi", platform: "firetv" };
  assert.equal(supportsCommand(fire, "ch-up"), false);
  assert.equal(supportsCommand(fire, "settings"), true);
  assert.equal(supportsCommand({ transport: "bluetooth" }, "input"), false);
  assert.equal(supportsCommand({ transport: "wifi", platform: "androidtv" }, "guide"), true);
  assert.equal(feedbackKey("vol-up"), "volUp");
});

test("the mute button can be hidden for a single device", async () => {
  const { supportsCommand } = await import("../app/commands.js");
  const { mutePrefsMarkup } = await import("../app/views.js");
  const fire = { id: "tv-1", name: "Toshiba", kind: "tv", transport: "wifi", platform: "firetv", token: "abc123" };
  const hidden = { ...fire, hideMute: true };
  assert.equal(supportsCommand(fire, "mute"), true);
  assert.equal(supportsCommand(hidden, "mute"), false);
  assert.equal(supportsCommand(hidden, "vol-up"), true);
  assert.match(deviceListMarkup([fire], tx), /data-press="Mute"/);
  assert.doesNotMatch(deviceListMarkup([hidden], tx), /data-press="Mute"/);
  const prefs = mutePrefsMarkup([hidden, { id: "ac-1", name: "Mabe", kind: "ac" }], tx);
  assert.match(prefs, /data-mute-pref="tv-1" role="switch" aria-checked="false"/);
  assert.doesNotMatch(prefs, /ac-1/);
});

test("colour themes are readable, translated and fall back to the default", async () => {
  const { THEMES, THEME_STORAGE_KEY, contrast, savedThemeId, themeById, themeKey } = await import("../app/themes.js");
  const { themePickerMarkup } = await import("../app/views.js");
  const store = (values) => ({ getItem: (key) => values[key] ?? null });
  assert.equal(THEMES.length, 13);
  assert.equal(themeById("missing").id, "caribe");
  assert.equal(savedThemeId(store({})), "caribe");
  assert.equal(savedThemeId(store({ "pulso-theme": "light" })), "caribe");
  assert.equal(savedThemeId(store({ "pulso-theme": "dark" })), "dark");
  assert.equal(savedThemeId(store({ "pulso-theme": "light", [THEME_STORAGE_KEY]: "light" })), "light");
  assert.equal(themeById("dark").dark, true);
  for (const theme of THEMES) {
    assert.notEqual(t("en", themeKey(theme.id)), themeKey(theme.id));
    if (!theme.tokens) continue;
    const tk = theme.tokens;
    assert.ok(contrast(tk["--muted"], tk["--surface"]) >= 4.5, theme.id);
    assert.ok(contrast(tk["--accent-text"], tk["--accent-soft"]) >= 4.5, theme.id);
    assert.ok(contrast(tk["--accent"], tk["--accent-ink"]) >= 3, theme.id);
  }
  assert.match(themePickerMarkup("neon", tx), /data-palette="neon" aria-pressed="true"/);
});

test("the command queue keeps presses in order", async () => {
  const { createQueue } = await import("../app/commands.js");
  const queue = createQueue();
  const seen = [];
  queue.push(async () => { await new Promise((done) => setTimeout(done, 5)); seen.push(1); });
  await queue.push(() => seen.push(2));
  assert.deepEqual(seen, [1, 2]);
});

test("PIN entry keeps only the characters each TV accepts", async () => {
  const { cleanPin, pinExpired, pinKeys } = await import("../app/pair-view.js");
  assert.equal(cleanPin("a1b2c3ff", 6), "A1B2C3");
  assert.equal(cleanPin("12a45", 4), "1245");
  assert.equal(cleanPin("12ab3456789", 8), "12345678");
  assert.equal(pinKeys(8).join(""), "1234567890");
  assert.equal(pinKeys(6).length, 16);
  assert.equal(pinExpired("Pide el PIN otra vez"), true);
  assert.equal(pinExpired("PIN incorrecto"), false);
});

test("every screen label has a translation", async () => {
  const fs = await import("node:fs");
  const html = fs.readFileSync("app/index.html", "utf8");
  const keys = [...html.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(keys.filter((key) => t("es", key) === key), []);
  const { COMMANDS } = await import("../app/commands.js");
  const presses = [...html.matchAll(/data-press="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(presses.filter((label) => !COMMANDS[label]), []);
});

test("keyboard rows keep every key of each layer", async () => {
  const { keyRows } = await import("../app/keyboard-layout.js");
  assert.deepEqual(keyRows("abc", false).flat(), letterKeys(false));
  assert.deepEqual(keyRows("num", false).flat(), NUMBER_KEYS);
  assert.deepEqual(keyRows("sym", false).flat(), SYMBOL_KEYS);
});