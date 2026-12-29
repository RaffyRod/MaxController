import { test, expect } from "../fixtures.js";

test.describe("Roku", () => {
  test("saves a JVC Roku without asking for a PIN", async ({ lab }) => {
    const roku = await lab.roku({ name: "JVC Roku", announce: false });
    await lab.open();
    await lab.scan();
    await expect(lab.found(roku)).toContainText("Roku · Sin PIN");
    await lab.found(roku).click();
    await lab.saveAs("JVC");
    expect((await lab.state()).devices[0]).toMatchObject({ platform: "roku", brand: "JVC", token: `roku-${roku.host}` });
  });

  test("maps every remote button to its ECP key", async ({ lab }) => {
    const roku = await lab.roku();
    await lab.open();
    await lab.pair(roku, "Roku");
    const presses = ["Arriba", "Abajo", "Izquierda", "Derecha", "OK", "Atrás", "Inicio", "Vol +", "Vol −", "Silencio", "Canal +", "Canal −", "Play o pausa", "Adelantar", "Retroceder"];
    for (const key of presses) await lab.remote(key).click();
    await lab.more("Menú TV");
    await expect.poll(() => roku.keys).toEqual(["Up", "Down", "Left", "Right", "Select", "Back", "Home", "VolumeUp", "VolumeDown", "VolumeMute", "ChannelUp", "ChannelDown", "Play", "Fwd", "Rev", "Info"]);
    expect(roku.muted).toBe(true);
  });

  test("hides Guide and TV settings that Roku does not offer", async ({ lab, page }) => {
    const roku = await lab.roku();
    await lab.open();
    await lab.pair(roku, "Roku");
    await lab.remote("Más").click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByRole("button", { name: "Menú TV" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Guía" })).toBeHidden();
    await expect(sheet.getByRole("button", { name: "Config. TV" })).toBeHidden();
  });

  test("launches apps by their Roku channel id", async ({ lab }) => {
    const roku = await lab.roku();
    await lab.open();
    await lab.pair(roku, "Roku");
    await lab.openApp("Netflix");
    await lab.openApp("YouTube");
    await expect.poll(() => roku.launched).toEqual(["12", "837"]);
    expect(roku.active).toBe("837");
  });

  test("types spaces and symbols and deletes characters in live mode", async ({ lab, page }) => {
    const roku = await lab.roku();
    lab.prefs["pulso-live"] = "on";
    await lab.open();
    await lab.pair(roku, "Roku");
    await lab.remote("Teclado").click();
    await lab.remote("a").click();
    await lab.remote("Espacio").click();
    await lab.remote("Símbolos").click();
    await lab.remote("#").click();
    await expect.poll(() => roku.text).toBe("a #");
    await lab.remote("Borrar").click();
    await expect.poll(() => roku.text).toBe("a ");
    await expect(page.getByRole("button", { name: "Enviar" })).toBeHidden();
  });

  test("explains how to allow mobile control when Roku is in Limited mode", async ({ lab }) => {
    const roku = await lab.roku({ limited: true });
    await lab.open();
    await lab.pair(roku, "Roku");
    await lab.remote("Inicio").click();
    await expect(lab.toast("En la Roku activa Control por apps móviles")).toBeVisible();
  });

  test("finds a saved JVC on the current network instead of another house's address", async ({ lab, page }) => {
    const roku = await lab.roku({ name: "JVC Roku" });
    lab.saved({ name: "JVC", brand: "JVC", platform: "firetv", host: "192.168.50.9", token: "oldtoken" });
    await lab.open();
    await lab.button(/^JVC/).click();
    await expect(page.getByRole("heading", { name: "JVC", exact: true })).toBeVisible();
    expect((await lab.state()).devices[0]).toMatchObject({ host: roku.host, platform: "roku" });
    await lab.remote("Inicio").click();
    await expect.poll(() => roku.keys).toEqual(["Home"]);
  });

  test("does not replace a saved Toshiba from another house with the Roku nearby", async ({ lab }) => {
    const roku = await lab.roku({ name: "JVC Roku" });
    lab.saved({ name: "Toshiba", brand: "Toshiba", platform: "firetv", host: "192.168.50.9", token: "hometoken" });
    await lab.open();
    await lab.button(/^Toshiba/).click();
    await expect(lab.found(roku)).toBeVisible();
    expect((await lab.state()).devices[0]).toMatchObject({ host: "192.168.50.9", platform: "firetv", token: "hometoken" });
  });
});
