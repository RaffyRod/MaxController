import { test, expect } from "../fixtures.js";

test.describe("Google TV", () => {
  test("pairs on the first attempt with the six-character code", async ({ lab }) => {
    const tv = await lab.google();
    await lab.open();
    await lab.pair(tv, "JVC");
    expect(tv.pairings).toBe(1);
    expect((await lab.state()).devices[0].token).toBe("androidtv-cert");
    expect(tv.features & 4).toBe(4);
    await lab.remote("Inicio").click();
    await expect.poll(() => tv.keys).toEqual([3]);
  });

  test("retries once when the TV closes the first pairing request", async ({ lab }) => {
    const tv = await lab.google();
    tv.rejectFirstPairing = true;
    await lab.open();
    await lab.pair(tv, "JVC");
    expect(tv.pairings).toBe(2);
  });

  test("keeps the same code usable after a typo", async ({ lab, page }) => {
    const tv = await lab.google();
    await lab.open();
    await lab.scan();
    await lab.found(tv).click();
    await expect.poll(() => tv.pin).toHaveLength(6);
    const wrong = ((parseInt(tv.pin.slice(0, 2), 16) + 1) % 256).toString(16).toUpperCase().padStart(2, "0") + tv.pin.slice(2);
    await lab.enterPin(wrong);
    await expect(lab.toast("PIN incorrecto")).toBeVisible();
    await lab.enterPin(tv.pin);
    await expect(page.getByRole("heading", { name: "Guardar" })).toBeVisible();
  });

  test("asks for a new code when the TV ends pairing", async ({ lab, page }) => {
    const tv = await lab.google();
    await lab.open();
    await lab.scan();
    await lab.found(tv).click();
    await expect.poll(() => tv.pin).toHaveLength(6);
    tv.expirePin();
    await lab.enterPin(tv.pin);
    await expect(lab.toast("Pide el PIN otra vez")).toBeVisible();
    await lab.retryPin(tv);
    expect(tv.pairings).toBe(2);
    await lab.enterPin(tv.pin);
    await expect(page.getByRole("heading", { name: "Guardar" })).toBeVisible();
  });

  test("reuses one connection for navigation, volume and mute", async ({ lab }) => {
    const tv = await lab.google();
    await lab.open();
    await lab.pair(tv, "JVC");
    const sessions = tv.sessions;
    for (const key of ["Arriba", "Abajo", "Izquierda", "Derecha", "OK", "Atrás", "Vol +", "Vol −", "Silencio", "Apagar"]) await lab.remote(key).click();
    await expect.poll(() => tv.keys).toEqual([19, 20, 21, 22, 23, 4, 24, 25, 164, 26]);
    expect(tv.sessions).toBe(sessions);
  });

  test("sends text with the TV input counters and deletes live characters", async ({ lab }) => {
    const tv = await lab.google();
    lab.prefs["pulso-live"] = "on";
    await lab.open();
    await lab.pair(tv, "JVC");
    await lab.remote("Teclado").click();
    await lab.remote("h").click();
    await lab.remote("i").click();
    await expect.poll(() => tv.text).toBe("hi");
    expect(tv.texts[0]).toEqual({ ime: tv.ime, field: tv.field, value: "h" });
    await lab.remote("Borrar").click();
    await expect.poll(() => tv.text).toBe("h");
  });

  test("opens apps through their deep links from Home and Apps", async ({ lab }) => {
    const tv = await lab.google();
    await lab.open();
    await lab.pair(tv, "JVC");
    await lab.openApp("YouTube");
    await lab.nav("Casa").click();
    await lab.button("Netflix", { exact: true }).click();
    await expect.poll(() => tv.launched).toEqual(["https://www.youtube.com", "https://www.netflix.com/title"]);
  });

  test("asks to pair again when the Google TV forgets the remote", async ({ lab, page }) => {
    const tv = await lab.google();
    await lab.open();
    await lab.pair(tv, "JVC");
    tv.forget();
    await page.reload();
    await lab.button("Emparejar", { exact: true }).click();
    await expect.poll(() => tv.pin).toHaveLength(6);
    await lab.enterPin(tv.pin);
    await lab.remote("Inicio").click();
    await expect.poll(() => tv.keys).toEqual([3]);
  });
});

test.describe("Vizio", () => {
  test("pairs with the four-digit PIN and controls the TV", async ({ lab }) => {
    const tv = await lab.vizio();
    await lab.open();
    await lab.scan();
    await lab.found(tv).click();
    await expect.poll(() => tv.pin).toBeTruthy();
    await lab.enterPin("1111");
    await expect(lab.toast("PIN incorrecto")).toBeVisible();
    await lab.enterPin(tv.pin);
    await lab.saveAs("Vizio");
    await lab.remote("Vol +").click();
    await expect.poll(() => tv.keys).toEqual(["5:1"]);
    await lab.openApp("Netflix");
    await expect.poll(() => tv.launched).toEqual(["3:1"]);
  });
});
