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
  removeDevice,
  deviceFromBluetooth,
  scanBluetooth,
  updateCatalog,
  patternFor,
  wifiLinked,
  foundFromSaved,
  pinHint,
  pinReady,
  matchSavedTv,
  sameLan,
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

test("pairing the same Wi-Fi TV again replaces the saved device", () => {
  const found = scanNetwork().find((item) => item.platform === "roku");
  const first = deviceFromWifi(confirmWifiPair(beginWifiPair(found)));
  const second = { ...deviceFromWifi(confirmWifiPair(beginWifiPair(found))), token: "roku-nuevo" };
  const state = upsertDevice(upsertDevice(emptyState(), first), second);
  assert.equal(state.devices.length, 1);
  assert.equal(state.devices[0].id, first.id);
  assert.equal(state.devices[0].token, "roku-nuevo");
});

test("LG Wi-Fi pairing waits for approval and rejects a placeholder token", () => {
  const found = scanNetwork().find((item) => item.platform === "lg");
  const session = beginWifiPair(found);
  assert.equal(session.step, "approve");
  assert.equal(pinHint({ platform: "lg", pair: "pin" }), "Mira la TV. Debe salir un PIN de 8 números.");
  assert.equal(pinReady({ platform: "lg" }, "1234567"), "PIN incorrecto");
  assert.equal(pinReady({ platform: "lg" }, "12345678"), "");
  const ready = confirmWifiPair(session);
  assert.equal(ready.step, "ready");
  assert.equal(deviceFromWifi(ready).token, "lg-browser");
  assert.equal(wifiLinked({ transport: "wifi", platform: "lg", token: "lg-token" }), false);
  assert.equal(wifiLinked({ transport: "wifi", platform: "lg", token: "lg-browser" }), true);
  assert.equal(wifiLinked({ transport: "wifi", platform: "lg", token: "client-key" }), true);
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

test("Google TV and Vizio PIN screens ask for the code that platform shows", () => {
  const android = { platform: "androidtv" };
  const vizio = { platform: "vizio" };
  assert.equal(pinHint(android), "Mira la TV. Debe salir un código de 6 caracteres.");
  assert.equal(pinHint(vizio), "Mira la TV. Debe salir un PIN de 4 números.");
  assert.equal(pinReady(android, "A1B2"), "PIN incorrecto");
  assert.equal(pinReady(android, "A1B2C3"), "");
  assert.equal(pinReady(vizio, "739"), "PIN incorrecto");
  assert.equal(pinReady(vizio, "7390"), "");
});

test("Vizio pairing rejects a wrong PIN and stays disconnected without a real token", () => {
  const found = scanNetwork().find((item) => item.platform === "vizio");
  const session = beginWifiPair(found);
  assert.equal(session.step, "pin");
  assert.equal(confirmWifiPair(session, "0000").error, "PIN incorrecto");
  assert.equal(confirmWifiPair(session, "7390").step, "ready");
  assert.equal(wifiLinked({ transport: "wifi", platform: "vizio", token: "vizio-token" }), false);
  assert.equal(wifiLinked({ transport: "wifi", platform: "androidtv", token: "androidtv-token" }), false);
  assert.equal(wifiLinked({ transport: "wifi", platform: "vizio", token: "AUTH1234" }), true);
  assert.equal(wifiLinked({ transport: "wifi", platform: "androidtv", token: "androidtv-cert" }), true);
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
  const vizioFound = scanNetwork().find((item) => item.platform === "vizio");
  const vizio = deviceFromWifi(confirmWifiPair(beginWifiPair(vizioFound), vizioFound.pin));
  assert.equal(launchApp(vizio, BASE_CATALOG, "youtube").payload.target, "5:1");
  const androidFound = scanNetwork().find((item) => item.platform === "androidtv");
  const android = deviceFromWifi(confirmWifiPair(beginWifiPair(androidFound), androidFound.pin));
  assert.equal(launchApp(android, BASE_CATALOG, "netflix").payload.target, "com.netflix.ninja");
  const fireFound = scanNetwork().find((item) => item.platform === "firetv");
  const fire = deviceFromWifi(confirmWifiPair(beginWifiPair(fireFound), fireFound.pin));
  assert.equal(launchApp(fire, BASE_CATALOG, "max").payload.target, "com.hbo.hbonow");
  assert.equal(launchApp(fire, BASE_CATALOG, "prime").payload.target, "com.amazon.firebat");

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
  stale.catalog = { ...stale.catalog, version: "2026.12.3" };
  const first = updateCatalog(stale, NEXT_CATALOG);
  assert.equal(first.changed, true);
  assert.equal(first.state.catalog.version, "2026.12.6");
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

test("a saved Fire TV starts pairing from the stored host and still asks for a PIN", () => {
  const found = foundFromSaved({
    id: "tv-fire",
    name: "Fire TV de Raffy",
    brand: "Toshiba",
    kind: "tv",
    platform: "firetv",
    transport: "wifi",
    host: "10.0.0.135",
  });
  assert.equal(found.host, "10.0.0.135");
  assert.equal(found.pair, "pin");
  assert.equal(beginWifiPair(found).step, "pin");
});

test("a saved TV on another subnet is not treated as the current Wi-Fi", () => {
  assert.equal(sameLan(["192.168.100.164"], "10.0.0.135"), false);
  assert.equal(sameLan(["10.0.0.4"], "10.0.0.135"), true);
});

test("pairing a saved JVC uses the Roku found on the current scan", () => {
  const saved = { name: "JVC", brand: "JVC", platform: "firetv", host: "10.0.0.135" };
  const found = [
    { name: "Fire TV 10.0.0.20", brand: "Fire TV", platform: "firetv", host: "10.0.0.20" },
    { name: "JVC Roku", brand: "JVC", platform: "roku", host: "192.168.100.20" },
  ];
  const match = matchSavedTv(saved, found);
  assert.equal(match.host, "192.168.100.20");
  assert.equal(match.platform, "roku");
  assert.equal(beginWifiPair(match).step, "ready");
});

test("a saved Toshiba from another house does not become the JVC on this network", () => {
  const saved = { name: "Fire TV de Raffy", brand: "Toshiba", platform: "firetv", host: "10.0.0.135" };
  const found = [{ name: "JVC Roku", brand: "JVC", platform: "roku", host: "192.168.100.20" }];
  assert.equal(matchSavedTv(saved, found), null);
});

test("JVC Roku pairing finishes without asking for a PIN", () => {
  const found = scanNetwork().find((item) => item.brand === "JVC");
  const session = beginWifiPair(found);
  assert.equal(session.step, "ready");
  const device = deviceFromWifi(session);
  assert.equal(device.platform, "roku");
  assert.equal(wifiLinked(device), true);
});

test("deleting a linked device removes it and keeps another remote active", () => {
  const roku = deviceFromWifi(confirmWifiPair(beginWifiPair(scanNetwork().find((item) => item.platform === "roku"))));
  const fire = deviceFromWifi(confirmWifiPair(beginWifiPair(scanNetwork().find((item) => item.platform === "firetv")), "4821"));
  const saved = upsertDevice(upsertDevice(emptyState(), roku), fire);
  const next = removeDevice(saved, fire.id);
  assert.equal(next.devices.length, 1);
  assert.equal(next.devices[0].id, roku.id);
  assert.equal(activeDevice(next).id, roku.id);
});

test("Bluetooth pairing saves a linked remote that can type but cannot open apps", () => {
  const found = scanBluetooth()[0];
  const device = deviceFromBluetooth(found);
  assert.equal(device.transport, "bluetooth");
  assert.equal(wifiLinked(device), true);
  assert.equal(sendText(device, "Duna").ok, true);
  assert.equal(launchApp(device, BASE_CATALOG, "netflix").ok, false);
});
