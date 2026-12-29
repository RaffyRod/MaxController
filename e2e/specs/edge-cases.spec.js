import { BASE_CATALOG } from "../../src/logic/index.js";
import { test, expect } from "../fixtures.js";

/** Starts a paired Fire TV and opens the app with it already saved. */
async function savedFire(lab, options = {}, name = "Toshiba") {
  const tv = await lab.fire({ profile: "tv", ...options });
  lab.saved({ id: "fire", name, brand: "Toshiba", platform: "firetv", host: tv.host, token: tv.pair() });
  return tv;
}

async function openRemote(lab, name = "Toshiba") {
  await lab.button(new RegExp(`^${name}`)).click();
  await expect(lab.remote("Inicio")).toBeVisible();
}

test.describe("Edge cases: pairing", () => {
  test("retries once when the Fire TV is busy showing the PIN", async ({ lab }) => {
    const tv = await lab.fire();
    tv.refuseDisplay = 1;
    await lab.open();
    await lab.pair(tv, "Busy");
    expect(tv.pinRequests).toBe(2);
  });

  test("blocks PIN entry when the TV cannot show a code and recovers on retry", async ({ lab }) => {
    const tv = await lab.fire();
    tv.hidePin = true;
    await lab.open();
    await lab.scan();
    await lab.found(tv).click();
    await expect(lab.button("Pedir PIN otra vez")).toBeVisible();
    await lab.remote("1").click();
    await expect(lab.page.getByLabel("PIN")).toHaveValue("");
    await expect(lab.button("Confirmar PIN")).toBeDisabled();
    tv.hidePin = false;
    await lab.retryPin(tv);
    await lab.enterPin(tv.pin);
    await lab.saveAs("Recovered");
    await expect(lab.remote("Inicio")).toBeVisible();
  });

  test("ignores extra PIN digits and erases the last one", async ({ lab, page }) => {
    const tv = await lab.fire();
    await lab.open();
    await lab.scan();
    await lab.found(tv).click();
    for (const digit of "123456") await lab.remote(digit).click();
    const input = page.getByLabel("PIN");
    await expect(input).toHaveValue("1234");
    await lab.remote("Borrar").click();
    await expect(input).toHaveValue("123");
    await expect(lab.button("Confirmar PIN")).toBeDisabled();
  });

  test("sends a single confirmation when Confirm PIN is double tapped", async ({ lab }) => {
    const tv = await lab.fire();
    await lab.open();
    await lab.scan();
    await lab.found(tv).click();
    await expect.poll(() => tv.pin).toBeTruthy();
    for (const digit of tv.pin) await lab.remote(digit).click();
    await lab.button("Confirmar PIN").evaluate((button) => {
      button.click();
      button.click();
    });
    await expect(lab.button("Guardar y controlar")).toBeVisible();
    expect(lab.calls.filter((call) => call.method === "pairFinish")).toHaveLength(1);
  });

  test("stays on Home when the user leaves while the PIN is being requested", async ({ lab, page }) => {
    const tv = await lab.fire();
    let release;
    tv.gate = new Promise((resolve) => (release = resolve));
    await lab.open();
    await lab.scan();
    await lab.found(tv).click();
    await expect(lab.button("Pidiendo el PIN…")).toBeVisible();
    await lab.remote("Casa").click();
    release();
    await expect.poll(() => page.evaluate(async () => (await import("/app/runtime.js")).runtime.pairWaiting)).toBe(false);
    await expect(page.getByRole("heading", { name: "Mi casa" })).toBeVisible();
    expect((await lab.state()).devices).toHaveLength(0);
  });

  test("accepts a lowercase Google TV code typed from a physical keyboard", async ({ lab, page }) => {
    const tv = await lab.google();
    await lab.open();
    await lab.scan();
    await lab.found(tv).click();
    await expect.poll(() => tv.pin).toHaveLength(6);
    await expect(lab.remote("A")).toBeVisible();
    await page.getByLabel("PIN").fill(tv.pin.toLowerCase());
    await lab.button("Confirmar PIN").click();
    await expect(lab.button("Guardar y controlar")).toBeVisible();
  });

  test("clears a stuck Vizio pairing request before asking for the PIN", async ({ lab }) => {
    const tv = await lab.vizio();
    tv.blocked = true;
    await lab.open();
    await lab.pair(tv, "Vizio");
    expect(tv.requests.some((request) => request.raw === "/pairing/cancel")).toBe(true);
  });

  test("validates a Fire TV token through the app list when status is missing", async ({ lab }) => {
    const tv = await lab.fire();
    tv.noStatus = true;
    await lab.open();
    await lab.pair(tv, "Older firmware");
    await lab.remote("Inicio").click();
    await expect.poll(() => tv.keys).toEqual(["home"]);
  });
});

test.describe("Edge cases: connectivity", () => {
  test("keeps the pairing of a Fire TV that is switched off", async ({ lab, page }) => {
    const tv = await savedFire(lab);
    await lab.offline(tv);
    await lab.open();
    await expect.poll(() => lab.calls.some((call) => call.method === "checkLink")).toBe(true);
    await lab.stats();
    await expect(page.getByText("Equipos listos: 1")).toBeVisible();
    expect((await lab.state()).devices[0].token).toBeTruthy();
  });

  test("reports a TV that went offline and works again once it returns", async ({ lab }) => {
    const tv = await savedFire(lab);
    await lab.open();
    await openRemote(lab);
    await lab.offline(tv);
    await lab.remote("Inicio").click();
    await expect(lab.toast("La TV no respondió en la red")).toBeVisible();
    await lab.online(tv);
    await lab.remote("Inicio").click();
    await expect.poll(() => tv.keys).toEqual(["home"]);
  });

  test("offers the demo network when no TV is found", async ({ lab, page }) => {
    await lab.open();
    await lab.scan();
    await expect(page.getByText("No encontré TV en esta red.")).toBeVisible();
    await lab.remote("Usar red de prueba").click();
    await lab.button(/Sin PIN/).first().click();
    await lab.saveAs("Demo");
    await lab.remote("Vol +").click();
    expect((await lab.state()).devices[0].demo).toBe(true);
    expect(lab.commands()).toEqual([]);
  });

  test("delivers a burst of twenty presses in order", async ({ lab }) => {
    const roku = await lab.roku();
    lab.saved({ name: "Roku", brand: "JVC", platform: "roku", host: roku.host, token: `roku-${roku.host}` });
    await lab.open();
    await openRemote(lab, "Roku");
    await lab.page.evaluate(() => {
      const keys = ["up", "down"].map((icon) => document.querySelector(`.screen.on [data-i18n-aria="${icon}"]`));
      for (let i = 0; i < 20; i++) keys[i % 2].click();
    });
    await expect.poll(() => roku.keys).toEqual(Array.from({ length: 20 }, (_, i) => (i % 2 ? "Down" : "Up")));
  });

  test("reconnects to a Google TV that dropped an idle session", async ({ lab }) => {
    const tv = await lab.google();
    await lab.open();
    await lab.pair(tv, "JVC");
    const sessions = tv.sessions;
    tv.dropControl();
    await expect.poll(async () => {
      await lab.remote("Inicio").click();
      return tv.sessions;
    }).toBeGreaterThan(sessions);
    await expect.poll(() => tv.keys.length).toBeGreaterThan(0);
  });

  test("limits control features to what the Google TV supports", async ({ lab }) => {
    const tv = await lab.google({ supported: 3 });
    await lab.open();
    await lab.pair(tv, "JVC");
    expect(tv.features).toBe(3);
  });
});

test.describe("Edge cases: remote and keyboard", () => {
  test("treats a small swipe drift as OK and treats a mostly vertical swipe as down", async ({ lab }) => {
    const tv = await savedFire(lab);
    lab.prefs["pulso-swipe"] = "on";
    await lab.open();
    await openRemote(lab);
    await lab.swipe(10, 10);
    await lab.swipe(30, 90);
    await expect.poll(() => tv.keys).toEqual(["select", "dpad_down"]);
  });

  test("does not send empty or whitespace-only searches", async ({ lab, page }) => {
    const tv = await savedFire(lab);
    await lab.open();
    await openRemote(lab);
    await lab.remote("Teclado").click();
    await lab.remote("Espacio").click();
    await lab.remote("Espacio").click();
    await lab.remote("Enviar").click();
    await expect(lab.toast("Escribe algo para buscar")).toBeVisible();
    await expect(page.getByLabel("Buscar", { exact: true })).toHaveValue("  ");
    expect(tv.text).toBe("");
  });

  test("sends quotes, accents and backslashes intact to a Fire TV", async ({ lab, page }) => {
    const tv = await savedFire(lab);
    await lab.open();
    await openRemote(lab);
    await lab.remote("Teclado").click();
    await lab.remote("Usar el teclado del teléfono").click();
    await page.getByLabel("Buscar", { exact: true }).fill('niño "x" \\ y');
    await lab.remote("Enviar").click();
    await expect.poll(() => tv.text).toBe('niño "x" \\ y');
  });

  test("ignores Fire TV apps listed as not installed", async ({ lab }) => {
    const tv = await savedFire(lab, { apps: [{ name: "Netflix", appId: "com.netflix.ninja", isInstalled: false }] });
    await lab.open();
    await lab.openApp("Netflix");
    await expect(lab.toast("Esa app no está instalada en esta TV")).toBeVisible();
    expect(tv.launched).toEqual([]);
  });

  test("shows a specific warning when HBO Max is missing", async ({ lab }) => {
    await savedFire(lab, { apps: [{ name: "Netflix", appId: "com.netflix.ninja" }] });
    await lab.open();
    await lab.openApp("HBO Max");
    await expect(lab.toast("HBO Max no está instalada en esta TV")).toBeVisible();
  });

  test("closes More functions with Escape and the system back action", async ({ lab, page }) => {
    await savedFire(lab);
    await lab.open();
    await openRemote(lab);
    const sheet = page.getByRole("dialog");
    await lab.remote("Más").click();
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await lab.remote("Más").click();
    expect(await page.evaluate(() => window.pulsoBack())).toBe(true);
    await expect(sheet).toBeHidden();
    expect(await page.evaluate(() => window.pulsoBack())).toBe(true);
    await expect(page.getByRole("heading", { name: "Mi casa" })).toBeVisible();
    expect(await page.evaluate(() => window.pulsoBack())).toBe(false);
  });
});

test.describe("Edge cases: devices and storage", () => {
  test("renders device names containing HTML as plain text", async ({ lab, page }) => {
    const name = '<img src=x onerror="window.pwned=1">';
    await savedFire(lab, {}, name);
    await lab.open();
    await expect(lab.button(`${name} Toshiba · Wi-Fi`, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => window.pwned)).toBeUndefined();
  });

  test("falls back to the discovered name and Sala when both fields are cleared", async ({ lab, page }) => {
    const roku = await lab.roku({ name: "Roku Original" });
    await lab.open();
    await lab.scan();
    await lab.found(roku).click();
    await page.getByLabel("Nombre").fill("   ");
    await page.getByLabel("Habitación").fill("");
    await lab.remote("Guardar y controlar").click();
    expect((await lab.state()).devices[0]).toMatchObject({ name: "Roku Original", room: "Sala" });
  });

  test("does not duplicate a device that is added again from the scan", async ({ lab }) => {
    const tv = await savedFire(lab);
    await lab.open();
    await lab.scan();
    await lab.found(tv).click();
    await expect.poll(() => tv.pin).toBeTruthy();
    await lab.enterPin(tv.pin);
    await expect(lab.remote("Inicio")).toBeVisible();
    expect((await lab.state()).devices.map((device) => device.name)).toEqual(["Toshiba"]);
  });

  test("returns to the empty state after deleting the last device", async ({ lab, page }) => {
    await savedFire(lab);
    await lab.open();
    await lab.remote("Eliminar Toshiba").click();
    await lab.remote("Eliminar").click();
    await expect(page.getByText("Todavía no hay dispositivos guardados.")).toBeVisible();
    await lab.nav("Mando").click();
    await expect(page.getByRole("heading", { name: "Agregar equipo" })).toBeVisible();
  });

  test("asks to add a TV when opening an app with no devices", async ({ lab }) => {
    await lab.open();
    await lab.openApp("Netflix");
    await expect(lab.toast("No hay TV activa")).toBeVisible();
  });

  test("uses the default theme when the saved theme is unknown", async ({ lab }) => {
    lab.prefs["pulso-palette"] = "removed-theme";
    await lab.open();
    await lab.nav("Ajustes").click();
    await expect(lab.button(/^Tema/)).toContainText("Brisa Caribe");
  });

  test("clamps AC temperature and restores power state", async ({ lab, page }) => {
    await lab.enableIr();
    const codeset = BASE_CATALOG.codesets.find((item) => item.kind === "ac" && item.brand === "Mabe");
    lab.saved({ name: "Mabe", brand: "Mabe", kind: "ac", transport: "ir", codesetId: codeset.id, acState: { power: true, mode: "cool", temp: 30, fan: "auto" } });
    await lab.open();
    await lab.button(/^Mabe/).click();
    await lab.remote("+1°").click();
    await expect(page.getByText("30°", { exact: true })).toBeVisible();
    await lab.remote("Apagar").click();
    expect((await lab.state()).devices[0].acState).toMatchObject({ temp: 30, power: false });
    await page.reload();
    await expect(lab.button(/^Mabe/)).toContainText("Apagar");
  });

  test("warns when the phone has no infrared emitter", async ({ lab }) => {
    await lab.open();
    await lab.scan(/Por marca · IR/);
    await lab.remote("Samsung").click();
    await expect(lab.toast("Este teléfono no tiene IR")).toBeVisible();
  });

  test("stops the Bluetooth flow when the TV rejects the link", async ({ lab, page }) => {
    await lab.enableBluetooth({ enabled: true, reject: true, devices: [{ name: "Mi TV", host: "AA:BB:CC" }] });
    await lab.open();
    await lab.scan(/^Bluetooth/);
    await lab.button(/Mi TV/).click();
    await expect(lab.toast("La TV no aceptó el control Bluetooth")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Bluetooth cercano" })).toBeVisible();
    expect((await lab.state()).devices).toHaveLength(0);
  });
});
