import { BASE_CATALOG } from "../../src/logic/index.js";
import { test, expect } from "../fixtures.js";

/** Adds a paired Roku and an active Toshiba Fire TV to the saved devices. */
async function withTwoTvs(lab) {
  const fire = await lab.fire({ profile: "tv" });
  const roku = await lab.roku({ name: "Roku Cuarto" });
  lab.saved({ id: "fire", name: "Toshiba", brand: "Toshiba", platform: "firetv", host: fire.host, token: fire.pair() });
  lab.saved({ id: "roku", name: "Roku", room: "Cuarto", brand: "Roku", platform: "roku", host: roku.host, token: `roku-${roku.host}` });
  return { fire, roku };
}

/** Fails when the active screen needs scrolling or cuts off a control. */
async function expectFits(page) {
  const overflow = await page.evaluate(() => {
    const screen = document.querySelector(".screen.on");
    const limit = window.innerHeight;
    const outside = [...screen.querySelectorAll("button, input")]
      .filter((el) => el.getClientRects().length && el.getBoundingClientRect().bottom > limit + 1)
      .map((el) => el.getAttribute("aria-label") || el.textContent.trim());
    return { outside, scrolls: document.documentElement.scrollHeight > limit + 1 || document.documentElement.scrollWidth > window.innerWidth + 1 };
  });
  expect(overflow).toEqual({ outside: [], scrolls: false });
}

test.describe("Home and devices", () => {
  test("lists saved devices by room and filters them", async ({ lab, page }) => {
    await withTwoTvs(lab);
    await lab.open();
    await expect(page.getByText("Equipos listos: 2")).toBeVisible();
    await page.getByRole("button", { name: "Habitaciones" }).click();
    await page.getByRole("option", { name: "Cuarto" }).click();
    await expect(lab.button(/^Toshiba/)).toBeHidden();
    await expect(lab.button(/^Roku/)).toBeVisible();
  });

  test("opens the room menu and filters the saved devices", async ({ lab, page }) => {
    const rooms = ["Sala", "Sala San Juan", "Colmado", "Patio", "Cuarto de huéspedes", "Cocina", "Terraza", "Oficina", "Habitación", "Balcón"];
    for (const [index, room] of rooms.entries()) {
      lab.saved({ id: `tv-${index}`, name: `TV ${index + 1}`, room, brand: "Roku", platform: "roku", host: `10.77.0.${30 + index}`, token: `roku-${index}` });
    }
    await lab.open();
    const toggle = page.getByRole("button", { name: "Habitaciones" });
    await expect(toggle).toHaveText("Todas");
    await expect(page.getByRole("listbox", { name: "Habitaciones" })).toBeHidden();
    await toggle.click();
    const menu = page.getByRole("listbox", { name: "Habitaciones" });
    await expect(menu).toBeVisible();
    for (const room of ["Todas", ...rooms]) await expect(menu.getByRole("option", { name: room, exact: true })).toBeVisible();
    await menu.getByRole("option", { name: "Colmado", exact: true }).click();
    await expect(toggle).toHaveText("Colmado");
    await expect(menu).toBeHidden();
    await expect(lab.button(/^TV 3/)).toBeVisible();
    await expect(lab.button(/^TV 1/)).toBeHidden();
  });

  test("runs quick actions on the chosen device", async ({ lab }) => {
    const { fire, roku } = await withTwoTvs(lab);
    await lab.open();
    await lab.remote("Silencio").click();
    await expect.poll(() => roku.keys).toEqual(["VolumeMute"]);
    expect(fire.keys).toEqual([]);
  });

  test("deletes a device only after confirmation", async ({ lab }) => {
    await withTwoTvs(lab);
    await lab.open();
    await lab.remote("Eliminar Toshiba").click();
    await lab.remote("Cancelar").click();
    await expect(lab.button(/^Toshiba/)).toBeVisible();
    await lab.remote("Eliminar Toshiba").click();
    await lab.remote("Eliminar").click();
    await expect(lab.button(/^Toshiba/)).toBeHidden();
    const state = await lab.state();
    expect(state.devices.map((device) => device.id)).toEqual(["roku"]);
    expect(state.activeDeviceId).toBe("roku");
  });

  test("rescans from the device list and from the remote", async ({ lab }) => {
    const { roku } = await withTwoTvs(lab);
    await lab.open();
    await lab.button(/^Toshiba/).click();
    await lab.more("Escanear de nuevo");
    await expect(lab.found(roku)).toBeVisible();
    const before = lab.calls.filter((call) => call.method === "scan").length;
    await lab.remote("Escanear de nuevo").click();
    await expect.poll(() => lab.calls.filter((call) => call.method === "scan").length).toBe(before + 1);
    await expect(lab.found(roku)).toBeVisible();
  });

  test("fits the remote, keyboard and PIN screens without scrolling", async ({ lab, page }) => {
    const { fire } = await withTwoTvs(lab);
    await lab.open();
    await lab.button(/^Toshiba/).click();
    await expectFits(page);
    await lab.remote("Teclado").click();
    for (const layer of ["ABC", "123", "Símbolos"]) {
      await lab.remote(layer).click();
      await expectFits(page);
    }
    fire.tokens.clear();
    await page.reload();
    await lab.button("Emparejar", { exact: true }).click();
    await expect(lab.button("Confirmar PIN")).toBeVisible();
    await expectFits(page);
  });

  test("renders icons and streaming logos", async ({ lab, page }) => {
    await withTwoTvs(lab);
    await lab.open();
    await lab.nav("Apps").click();
    for (const app of Object.values(BASE_CATALOG.apps)) await expect(lab.button(app.label, { exact: true })).toBeVisible();
    const broken = await page.evaluate(() => [...document.querySelectorAll("svg use")]
      .filter((use) => !document.querySelector(use.getAttribute("href"))).length
      + document.querySelectorAll("i[data-icon]").length
      + [...document.querySelectorAll("svg.i")].filter((svg) => !svg.childElementCount).length);
    expect(broken).toBe(0);
    await lab.nav("Mando").click();
    await expect(lab.remote("Apagar")).toBeVisible();
    expect(await lab.remote("Apagar").evaluate((el) => Boolean(el.querySelector("svg *")))).toBe(true);
  });

  test("gives inline feedback and haptics without covering the remote", async ({ lab, page }) => {
    const { fire } = await withTwoTvs(lab);
    await lab.open();
    await lab.button(/^Toshiba/).click();
    await lab.remote("Vol +").click();
    await expect(page.getByText("Vol +", { exact: true })).toBeVisible();
    await expect.poll(() => fire.keys).toEqual(["volume_up"]);
    await expect(page.getByRole("status")).toHaveCount(0);
    expect((await lab.stats()).haptics).toBeGreaterThan(0);
  });
});

test.describe("Keyboard", () => {
  test("types uppercase letters, numbers and symbols", async ({ lab }) => {
    const { fire } = await withTwoTvs(lab);
    await lab.open();
    await lab.button(/^Toshiba/).click();
    await lab.remote("Teclado").click();
    await lab.remote("Mayús").click();
    await lab.remote("H").click();
    await lab.remote("o").click();
    await lab.remote("123").click();
    await lab.remote("7").click();
    await lab.remote("Símbolos").click();
    await lab.remote("@").click();
    await lab.remote("Enviar").click();
    await expect.poll(() => fire.text).toBe("Ho7@");
  });

  test("accepts input from the phone keyboard", async ({ lab, page }) => {
    const { fire } = await withTwoTvs(lab);
    await lab.open();
    await lab.nav("Apps").click();
    await lab.button("Buscar con el teclado").click();
    await lab.remote("Usar el teclado del teléfono").click();
    const input = page.getByLabel("Buscar", { exact: true });
    await expect(input).toHaveAttribute("inputmode", "text");
    await input.fill("matrix");
    await input.press("Enter");
    await expect.poll(() => fire.text).toBe("matrix");
  });
});

test.describe("Settings", () => {
  test("hides Mute only for the selected device and remembers it", async ({ lab, page }) => {
    await withTwoTvs(lab);
    await lab.open();
    await lab.nav("Ajustes").click();
    await page.getByRole("switch", { name: "Botón Silencio Toshiba" }).click();
    await page.reload();
    await lab.button(/^Toshiba/).click();
    await expect(lab.remote("Inicio")).toBeVisible();
    await expect(lab.remote("Silencio")).toBeHidden();
    await lab.nav("Casa").click();
    await lab.button(/^Roku/).click();
    await expect(lab.remote("Silencio")).toBeVisible();
  });

  test("starts in Brisa Caribe and keeps the chosen theme", async ({ lab, page }) => {
    await lab.open();
    const bg = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());
    expect(await bg()).toBe("#edf6f5");
    await lab.nav("Ajustes").click();
    await lab.button(/^Tema/).click();
    await lab.remote("AMOLED Puro").click();
    expect(await bg()).toBe("#000000");
    await page.reload();
    await expect.poll(bg).toBe("#000000");
    await expect.poll(() => lab.calls.filter((call) => call.method === "theme").at(-1)?.args).toEqual({ dark: true, color: "#000000" });
  });

  test("applies each fire theme with its glowing background", async ({ lab, page }) => {
    await lab.open();
    await lab.nav("Ajustes").click();
    const picker = lab.button(/^Tema/);
    await picker.click();
    for (const [name, color] of [["Dark Fire", "#0a0605"], ["Fuego Azul", "#04060c"], ["Infierno", "#0c0306"]]) {
      const swatch = lab.remote(name);
      await swatch.click();
      await expect(swatch).toHaveAttribute("aria-pressed", "true");
      await expect(picker).toContainText(name);
      const background = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg-image"));
      expect(background).toContain("radial-gradient");
      await expect.poll(() => lab.calls.filter((call) => call.method === "theme").at(-1)?.args).toEqual({ dark: true, color });
    }
  });

  test("switches to English and remembers it", async ({ lab, page }) => {
    await lab.open();
    await lab.nav("Ajustes").click();
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "My home" })).toBeVisible();
  });

  test("opens the remote in swipe mode when chosen in settings", async ({ lab, page }) => {
    await withTwoTvs(lab);
    await lab.open();
    await lab.nav("Ajustes").click();
    await page.getByRole("switch", { name: "Navegar deslizando" }).click();
    await lab.nav("Mando").click();
    await expect(lab.button(/Desliza para moverte/)).toBeVisible();
  });
});

test.describe("Bluetooth and infrared", () => {
  test("links a Bluetooth TV and controls it without offering apps", async ({ lab }) => {
    await lab.enableBluetooth({ enabled: true, devices: [{ name: "Mi TV", host: "AA:BB:CC" }] });
    await lab.open();
    await lab.scan(/^Bluetooth/);
    await lab.button(/Mi TV/).click();
    await lab.saveAs("BT");
    await lab.remote("Arriba").click();
    await lab.remote("Vol +").click();
    await expect.poll(async () => (await lab.stats()).bluetooth).toEqual(["up", "vol-up"]);
    await lab.openApp("Netflix");
    await expect(lab.toast("Esta TV Bluetooth no abre apps")).toBeVisible();
  });

  test("explains when Bluetooth is off", async ({ lab, page }) => {
    await lab.open();
    await lab.scan(/^Bluetooth/);
    await expect(page.getByText("Enciende el Bluetooth del teléfono")).toBeVisible();
  });

  test("saves an infrared AC and adjusts its temperature", async ({ lab, page }) => {
    await lab.enableIr();
    await lab.open();
    await lab.scan(/Por marca · IR/);
    await lab.remote("AC").click();
    await lab.remote("Mabe").click();
    await lab.remote("Sí").click();
    await lab.saveAs("Mabe");
    await lab.remote("+1°").click();
    await expect(page.getByText("25°", { exact: true })).toBeVisible();
    await lab.remote("Calor").click();
    await expect(lab.remote("Calor")).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await lab.stats()).ir).toBeGreaterThanOrEqual(3);
  });

  test("warns that an infrared TV cannot open apps", async ({ lab }) => {
    await lab.enableIr();
    await lab.open();
    await lab.scan(/Por marca · IR/);
    await lab.remote("Samsung").click();
    await lab.remote("Sí").click();
    await lab.saveAs("IR");
    await lab.openApp("Netflix");
    await expect(lab.toast("Esta TV solo recibe IR y no abre apps")).toBeVisible();
  });
});
