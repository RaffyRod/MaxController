import test from "node:test";
import assert from "node:assert/strict";
import {
  BASE_CATALOG,
  NEXT_CATALOG,
  memoryStorage,
  loadState,
  saveState,
  emptyState,
  upsertDevice,
  activeDevice,
  scanNetwork,
  beginWifiPair,
  confirmWifiPair,
  deviceFromWifi,
  beginIrProbe,
  answerIrProbe,
  deviceFromIr,
  sendCommand,
  launchApp,
  sendText,
  updateCatalog,
  patternFor,
  wifiLinked,
} from "../src/logic/index.js";

test("saved devices survive a reload and become the active remote", () => {
  const storage = memoryStorage();
  const found = scanNetwork().find((item) => item.platform === "roku");
  const device = deviceFromWifi(confirmWifiPair(beginWifiPair(found)));
  saveState(storage, upsertDevice(emptyState(), device));

  const restored = loadState(storage);
  assert.equal(restored.devices.length, 1);
  assert.equal(activeDevice(restored).name, "Roku");
  assert.equal(activeDevice(restored).token, "roku-found-roku");
});

test("Samsung Wi-Fi pairing waits for approval on the TV", () => {
  const found = scanNetwork().find((item) => item.platform === "samsung");
  const session = beginWifiPair(found);
  assert.equal(session.step, "approve");
  const ready = confirmWifiPair(session);
  assert.equal(ready.step, "ready");
  assert.equal(deviceFromWifi(ready).platform, "samsung");
});

test("Android TV pairing rejects a wrong PIN and accepts the on-screen code", () => {
  const found = scanNetwork().find((item) => item.platform === "androidtv");
  const session = beginWifiPair(found);
  assert.equal(session.step, "pin");
  assert.equal(confirmWifiPair(session, "000000").error, "PIN incorrecto");
  assert.equal(confirmWifiPair(session, "a1b2c3").step, "ready");
});

test("PIN pairing stays disconnected when the code is empty or was never checked", () => {
  const found = scanNetwork().find((item) => item.platform === "firetv");
  const session = beginWifiPair({ ...found, pin: "", demo: false });
  assert.equal(session.step, "pin");
  assert.equal(confirmWifiPair(session, "").error, "Escribe el PIN de la TV");
  assert.equal(confirmWifiPair(session, "0000").error, "Falta verificar el PIN con la TV");
  assert.equal(confirmWifiPair(session, "4821").step, "pin");
  assert.throws(() => deviceFromWifi(session), /no terminó/);
  assert.equal(wifiLinked({ transport: "wifi", platform: "firetv", token: "firetv-token" }), false);
  assert.equal(wifiLinked({ transport: "wifi", platform: "firetv", token: "" }), false);
  assert.equal(wifiLinked({ transport: "wifi", platform: "firetv", token: "Wj9PP8I" }), true);
});

test("IR probe tries the next codeset until the TV responds", () => {
  let session = beginIrProbe(BASE_CATALOG, "tv", "Samsung");
  assert.equal(session.codeset.id, "samsung-tv-1");
  session = answerIrProbe(BASE_CATALOG, session, false);
  assert.equal(session.codeset.id, "samsung-tv-2");
  session = answerIrProbe(BASE_CATALOG, session, true);
  const device = deviceFromIr(session, "TV cuarto", "Cuarto");
  assert.equal(device.transport, "ir");
  assert.equal(device.codesetId, "samsung-tv-2");
});

test("AC commands resend the full state, including temperature limits", () => {
  const device = deviceFromIr(
    answerIrProbe(BASE_CATALOG, beginIrProbe(BASE_CATALOG, "ac", "Mabe"), true),
    "AC cuarto",
    "Cuarto",
  );
  const warmer = sendCommand(device, "temp-up", BASE_CATALOG);
  assert.equal(warmer.payload.temp, 25);
  assert.equal(warmer.payload.mode, "cool");
  assert.equal(warmer.payload.power, true);

  let current = warmer.device;
  for (let i = 0; i < 10; i += 1) current = sendCommand(current, "temp-up", BASE_CATALOG).device;
  assert.equal(current.acState.temp, 30);
});

test("streaming launch works on Wi-Fi TV and is blocked on IR-only TV", () => {
  const wifi = deviceFromWifi(confirmWifiPair(beginWifiPair(scanNetwork()[0])));
  const launched = launchApp(wifi, BASE_CATALOG, "netflix");
  assert.equal(launched.ok, true);
  assert.equal(launched.payload.target, "11101200001");

  const ir = deviceFromIr(answerIrProbe(BASE_CATALOG, beginIrProbe(BASE_CATALOG, "tv", "LG"), true), "TV IR");
  const blocked = launchApp(ir, BASE_CATALOG, "netflix");
  assert.equal(blocked.ok, false);
  assert.match(blocked.message, /IR/);
});

test("phone keyboard search requires a Wi-Fi TV and non-empty text", () => {
  const wifi = deviceFromWifi(confirmWifiPair(beginWifiPair(scanNetwork()[2])));
  assert.equal(sendText(wifi, "  ").ok, false);
  assert.equal(sendText(wifi, "Duna").payload.text, "Duna");
});

test("opening an older install upgrades the catalog and keeps saved devices", () => {
  const storage = memoryStorage();
  const found = scanNetwork().find((item) => item.platform === "roku");
  const device = deviceFromWifi(confirmWifiPair(beginWifiPair(found)));
  const stale = upsertDevice(emptyState(), device);
  stale.catalog = { ...stale.catalog, version: "2026.12.1", brands: { tv: ["Samsung"], ac: [], audio: [] }, codesets: [] };
  saveState(storage, stale);

  const restored = loadState(storage);
  assert.equal(restored.catalog.version, BASE_CATALOG.version);
  assert.equal(restored.devices.length, 1);
  assert.equal(activeDevice(restored).name, "Roku");
  assert.equal(JSON.parse(storage.getItem("maxcontroller.state.v1")).catalog.version, BASE_CATALOG.version);
});

test("an IR device whose codeset disappeared keeps working with the same brand", () => {
  const storage = memoryStorage();
  const device = deviceFromIr(answerIrProbe(BASE_CATALOG, beginIrProbe(BASE_CATALOG, "tv", "LG"), true), "TV IR");
  const stale = upsertDevice(emptyState(), { ...device, codesetId: "lg-old" });
  stale.catalog = { ...stale.catalog, version: "2026.12.1" };
  saveState(storage, stale);

  const restored = loadState(storage);
  assert.equal(restored.devices[0].codesetId, "lg-tv-1");
});

test("signature update installs the next catalog once", () => {
  const stale = emptyState();
  stale.catalog = { ...stale.catalog, version: "2026.12.2" };
  const first = updateCatalog(stale, NEXT_CATALOG);
  assert.equal(first.changed, true);
  assert.equal(first.state.catalog.version, "2026.12.3");
  const second = updateCatalog(first.state, NEXT_CATALOG);
  assert.equal(second.changed, false);
});

test("current TV, AC and radio brands all have probe codesets", () => {
  for (const brand of ["Toshiba", "JVC", "Vizio", "Philips"]) {
    assert.equal(BASE_CATALOG.brands.tv.includes(brand), true);
    assert.equal(BASE_CATALOG.codesets.some((item) => item.kind === "tv" && item.brand === brand), true);
  }
  for (const brand of ["Daikin", "Midea", "Gree", "Frikko"]) {
    assert.equal(BASE_CATALOG.brands.ac.includes(brand), true);
  }
  for (const brand of ["Bose", "JBL", "Yamaha", "Sonos"]) {
    assert.equal(BASE_CATALOG.brands.audio.includes(brand), true);
  }
});

test("IR power patterns exist for Toshiba Fire TV and a Bose radio", () => {
  const tv = BASE_CATALOG.codesets.find((item) => item.id === "toshiba-tv-1");
  const radio = BASE_CATALOG.codesets.find((item) => item.brand === "Bose" && item.kind === "audio");
  assert.equal(patternFor(tv, "power").pattern.length > 10, true);
  assert.equal(patternFor(radio, "vol-up").frequency, 38000);
});

test("demo network includes Toshiba Fire TV and JVC Roku", () => {
  const found = scanNetwork();
  assert.equal(found.some((item) => item.platform === "firetv" && item.brand === "Toshiba"), true);
  assert.equal(found.some((item) => item.brand === "JVC" && item.platform === "roku"), true);
});
