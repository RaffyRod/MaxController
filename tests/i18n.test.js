import test from "node:test";
import assert from "node:assert/strict";
import { detectLang, localizeMessage, sameKeys, t } from "../app/i18n.js";

test("Spanish and English dictionaries expose the same keys", () => {
  assert.equal(sameKeys(), true);
});

test("saved language wins over the browser language", () => {
  assert.equal(detectLang("en", "es-MX"), "en");
  assert.equal(detectLang("", "en-US"), "en");
  assert.equal(detectLang("", "es-DO"), "es");
});

test("English translates pairing and remote messages", () => {
  assert.equal(t("en", "linkedDevices"), "Linked devices");
  assert.equal(localizeMessage("en", "PIN incorrecto"), "Incorrect PIN");
  assert.equal(localizeMessage("en", "Abrir Netflix"), "Open Netflix");
  assert.equal(localizeMessage("es", "PIN incorrecto"), "PIN incorrecto");
});
