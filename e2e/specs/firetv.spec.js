import { test, expect } from "../fixtures.js";

test.describe("Fire TV", () => {
  test("pairs a Fire Stick with the PIN shown on screen", async ({ lab }) => {
    const stick = await lab.fire({ profile: "stick" });
    await lab.open();
    await lab.pair(stick, "Stick");
    expect(stick.pinRequests).toBe(1);
    expect((await lab.state()).devices[0]).toMatchObject({ platform: "firetv", host: stick.host });
  });

  test("detects a Toshiba Fire TV that announces itself as a generic DIAL device", async ({ lab }) => {
    const tv = await lab.fire({ profile: "tv", name: "Sala", manufacturer: "TPV" });
    await lab.open();
    await lab.scan();
    await expect(lab.found(tv)).toContainText("Fire TV · Pide PIN");
  });

  test("finds a Fire TV even when it does not answer SSDP", async ({ lab }) => {
    const stick = await lab.fire({ announce: false });
    await lab.open();
    await lab.scan();
    await expect(lab.found(stick)).toContainText("Fire TV");
  });

  test("opens the PIN screen immediately while the TV prepares the code", async ({ lab, page }) => {
    const tv = await lab.fire();
    let release;
    tv.gate = new Promise((resolve) => (release = resolve));
    await lab.open();
    await lab.scan();
    await lab.found(tv).click();
    await expect(page.getByRole("heading", { name: "Escribe el PIN" })).toBeVisible();
    await expect(lab.button("Pidiendo el PIN…")).toBeDisabled();
    release();
    await expect(lab.button("Confirmar PIN")).toBeVisible();
    await expect(lab.button("Pedir PIN otra vez")).toBeVisible();
  });

  test("does not save a TV when the PIN is empty or wrong", async ({ lab, page }) => {
    const tv = await lab.fire();
    await lab.open();
    await lab.scan();
    await lab.found(tv).click();
    await expect.poll(() => tv.pin).toBeTruthy();
    await expect(lab.button("Confirmar PIN")).toBeDisabled();
    await lab.enterPin("0000");
    await expect(lab.toast("PIN incorrecto")).toBeVisible();
    expect((await lab.state()).devices).toHaveLength(0);
    await lab.retryPin(tv);
    expect(tv.pinRequests).toBe(2);
    await lab.enterPin(tv.pin);
    await expect(page.getByRole("heading", { name: "Guardar" })).toBeVisible();
  });

  test("sends one press and releases the key for every direction", async ({ lab, page }) => {
    const stick = await lab.fire();
    await lab.open();
    await lab.pair(stick, "Stick");
    for (const key of ["Arriba", "Abajo", "Izquierda", "Derecha", "OK", "Atrás", "Inicio"]) await lab.remote(key).click();
    await expect.poll(() => stick.keys).toEqual(["dpad_up", "dpad_down", "dpad_left", "dpad_right", "select", "back", "home"]);
    expect(stick.held.size).toBe(0);
    await expect(page.getByRole("heading", { name: "Stick", exact: true })).toBeVisible();
  });

  test("moves once per swipe and confirms with a tap in swipe mode", async ({ lab }) => {
    const stick = await lab.fire();
    await lab.open();
    await lab.pair(stick, "Stick");
    await lab.button("Deslizar").click();
    await lab.swipe(80, 0);
    await lab.swipe(0, -80);
    await lab.swipe(0, 0);
    await expect.poll(() => stick.keys).toEqual(["dpad_right", "dpad_up", "select"]);
  });

  test("raises the volume three times and sends a dedicated mute command", async ({ lab }) => {
    const tv = await lab.fire({ profile: "tv" });
    await lab.open();
    await lab.pair(tv, "Toshiba");
    for (let i = 0; i < 3; i++) await lab.remote("Vol +").click();
    await lab.remote("Silencio").click();
    await expect.poll(() => tv.keys).toEqual(["volume_up", "volume_up", "volume_up", "mute"]);
    expect(tv.volume).toBe(13);
    expect(tv.muted).toBe(true);
    await expect(lab.remote("Canal +")).toBeHidden();
  });

  test("reports an unsupported button on a Fire Stick without losing the remote", async ({ lab, page }) => {
    const stick = await lab.fire({ profile: "stick" });
    await lab.open();
    await lab.pair(stick, "Stick");
    await lab.remote("Vol +").click();
    await expect(lab.toast("La TV no aceptó ese botón")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Stick", exact: true })).toBeVisible();
  });

  test("controls playback through the media endpoints", async ({ lab }) => {
    const stick = await lab.fire();
    await lab.open();
    await lab.pair(stick, "Stick");
    for (const key of ["Play o pausa", "Adelantar", "Retroceder"]) await lab.remote(key).click();
    await expect.poll(() => stick.media).toEqual(["play", "forward", "backward"]);
  });

  test("launches installed apps, Prime Video and HBO Max under another package", async ({ lab }) => {
    const tv = await lab.fire({ profile: "tv" });
    await lab.open();
    await lab.pair(tv, "Toshiba");
    for (const app of ["YouTube", "Netflix", "Prime Video", "HBO Max"]) await lab.openApp(app);
    await expect.poll(() => tv.launched).toEqual(["com.amazon.firetv.youtube", "com.netflix.ninja", "com.amazon.firebat", "com.wbd.max.other"]);
  });

  test("refuses to launch an app that is not installed", async ({ lab }) => {
    const stick = await lab.fire();
    await lab.open();
    await lab.pair(stick, "Stick");
    await lab.openApp("Spotify");
    await expect(lab.toast("Esa app no está instalada en esta TV")).toBeVisible();
    expect(stick.launched).toEqual([]);
  });

  test("types text on the TV and falls back to the legacy text endpoint", async ({ lab, page }) => {
    const stick = await lab.fire({ keyboard: false });
    await lab.open();
    await lab.pair(stick, "Stick");
    await lab.remote("Teclado").click();
    for (const key of ["o", "l", "a"]) await lab.remote(key).click();
    await lab.remote("Enviar").click();
    await expect.poll(() => stick.text).toBe("ola");
    await expect(page.getByLabel("Buscar", { exact: true })).toHaveValue("");
  });

  test("opens the TV side menu and releases every key", async ({ lab }) => {
    const tv = await lab.fire({ profile: "tv" });
    await lab.open();
    await lab.pair(tv, "Toshiba");
    await lab.more("Menú TV");
    await expect.poll(() => tv.keys.at(-1), { timeout: 20_000 }).toBe("select");
    expect(tv.keys).toEqual(["home", ...Array(8).fill("dpad_left"), "select"]);
    await expect.poll(() => tv.held.size).toBe(0);
  });

  test("keeps a paired TV after reopening and asks again when the token expires", async ({ lab, page }) => {
    const tv = await lab.fire({ profile: "tv" });
    lab.saved({ name: "Toshiba", brand: "Toshiba", platform: "firetv", host: tv.host, token: tv.pair() });
    await lab.open();
    await lab.button(/^Toshiba/).click();
    await lab.remote("Inicio").click();
    await expect.poll(() => tv.keys).toEqual(["home"]);

    tv.tokens.clear();
    await page.reload();
    await lab.button("Emparejar", { exact: true }).click();
    await expect.poll(() => tv.pin).toBeTruthy();
    await lab.enterPin(tv.pin);
    await lab.remote("Inicio").click();
    await expect.poll(() => tv.keys).toEqual(["home", "home"]);
    expect((await lab.state()).devices).toHaveLength(1);
  });

  test("returns to pairing when the TV revokes access mid-session", async ({ lab }) => {
    const tv = await lab.fire({ profile: "tv" });
    lab.saved({ name: "Toshiba", brand: "Toshiba", platform: "firetv", host: tv.host, token: tv.pair() });
    await lab.open();
    await lab.button(/^Toshiba/).click();
    tv.tokens.clear();
    await lab.remote("Inicio").click();
    await expect(lab.button("Confirmar PIN")).toBeVisible();
    expect((await lab.state()).devices[0].token).toBeNull();
  });
});
