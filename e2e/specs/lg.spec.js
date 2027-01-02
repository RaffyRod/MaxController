import { test, expect } from "../fixtures.js";

test.describe("LG", () => {
  test("keeps the approval prompt open until the TV is accepted", async ({ lab, page }) => {
    const tv = await lab.lg({ name: "LG Sala" });
    await lab.open();
    await lab.scan();
    await expect(lab.found(tv)).toContainText("Aceptar en TV");
    await lab.found(tv).click();
    await expect(page.getByText("Acepta el aviso en la pantalla.")).toBeVisible();
    await expect.poll(() => tv.prompt).toBe(true);
    expect(tv.manifest).toBe(true);
    tv.accept();
    await lab.button("Ya acepté").click();
    await lab.saveAs("LG Sala");
    expect((await lab.state()).devices[0]).toMatchObject({ platform: "lg", token: tv.key });
  });

  test("finds an LG that answers only on the control port", async ({ lab }) => {
    const tv = await lab.lg({ name: "LG Colmado", announce: false });
    await lab.open();
    await lab.scan();
    await expect(lab.found(tv)).toBeVisible();
    await lab.pair(tv, "Colmado");
    expect((await lab.state()).devices[0].platform).toBe("lg");
  });

  test("pairs with the 8-digit PIN shown by the TV", async ({ lab }) => {
    const tv = await lab.lg({ name: "LG PIN", pairing: "PIN" });
    await lab.open();
    await lab.pair(tv, "LG PIN");
    expect((await lab.state()).devices[0].token).toBe(tv.key);
  });

  test("sends remote buttons, power and apps after pairing", async ({ lab }) => {
    const tv = await lab.lg();
    await lab.open();
    await lab.pair(tv, "LG");
    for (const key of ["Arriba", "OK", "Vol +", "Silencio", "Inicio"]) await lab.remote(key).click();
    await lab.remote("Apagar").click();
    await lab.openApp("Netflix");
    await expect.poll(() => tv.keys).toEqual(["UP", "ENTER", "VOLUMEUP", "MUTE", "HOME"]);
    await expect.poll(() => tv.powered).toBe(false);
    await expect.poll(() => tv.launched).toEqual(["netflix"]);
  });

  test("types text on the TV keyboard", async ({ lab }) => {
    const tv = await lab.lg();
    lab.prefs["pulso-live"] = "on";
    await lab.open();
    await lab.pair(tv, "LG");
    await lab.remote("Teclado").click();
    await lab.remote("a").click();
    await expect.poll(() => tv.text).toBe("a");
  });
});
