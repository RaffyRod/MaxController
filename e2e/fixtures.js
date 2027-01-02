import { test as base, expect } from "@playwright/test";
import { BASE_CATALOG, STORAGE_KEY, createDevice } from "../src/logic/index.js";
import { NativeBridge } from "./native/bridge.js";
import { identity } from "./native/build.js";
import { createFireTv } from "./simulators/firetv.js";
import { createGoogleTv } from "./simulators/googletv.js";
import { createRoku } from "./simulators/roku.js";
import { createLg } from "./simulators/lg.js";
import { createVizio } from "./simulators/vizio.js";

const BRIDGE_METHODS = ["capabilities", "haptic", "theme", "transmit", "bluetoothScan", "scan", "checkLink", "pairStart", "pairFinish", "command"];

export class Lab {
  constructor(page, bridge) {
    this.page = page;
    this.bridge = bridge;
    this.local = "10.77.0.10";
    this.devices = [];
    this.bluetooth = {};
    this.ir = false;
    this.calls = [];
    this.seed = [];
    this.prefs = {};
    const { cert, key } = identity("server");
    this.tls = { cert, key };
  }

  async sync() {
    await this.bridge.call("configure", {
      local: this.local,
      ir: this.ir,
      bluetooth: this.bluetooth,
      devices: this.devices.map((device) => ({
        host: device.host,
        ports: device.ports,
        ssdp: device.announce && device.ssdp ? device.ssdp(device.host) : "",
      })),
    });
  }

  async attach(device, host, announce = true) {
    device.host = host || `${this.local.slice(0, this.local.lastIndexOf("."))}.${20 + this.devices.length}`;
    device.announce = announce;
    this.devices.push(device);
    await this.sync();
    return device;
  }

  roku(options = {}) {
    return createRoku(options).then((device) => this.attach(device, options.host, options.announce));
  }

  fire(options = {}) {
    return createFireTv({ tls: this.tls, ...options }).then((device) => this.attach(device, options.host, options.announce));
  }

  google(options = {}) {
    return createGoogleTv({ tls: this.tls, ...options }).then((device) => this.attach(device, options.host));
  }

  vizio(options = {}) {
    return createVizio({ tls: this.tls }).then((device) => this.attach(device, options.host));
  }

  lg(options = {}) {
    return createLg(options).then((device) => this.attach(device, options.host, options.announce));
  }

  /** Makes a simulated device unreachable without destroying its state. */
  async offline(device) {
    device.onlinePorts = device.ports;
    device.ports = {};
    device.announce = false;
    await this.sync();
  }

  async online(device) {
    device.ports = device.onlinePorts;
    device.announce = true;
    await this.sync();
  }

  async enableBluetooth(bluetooth) {
    this.bluetooth = bluetooth;
    await this.sync();
  }

  async enableIr() {
    this.ir = true;
    await this.sync();
  }

  /** Stores a previously paired device before the app opens. */
  saved(device) {
    const stored = createDevice({ kind: "tv", transport: "wifi", ...device });
    this.seed.push(stored);
    return stored;
  }

  button(name, options = {}) {
    return this.page.getByRole("button", { name, ...options });
  }

  nav(name) {
    return this.page.getByRole("navigation").getByRole("button", { name, exact: true });
  }

  toast(text) {
    return this.page.getByRole("status").filter({ hasText: text });
  }

  async open() {
    await this.page.exposeFunction("__maxBridge", async (method, args) => {
      this.calls.push({ method, args });
      return this.bridge.call(method, args || {});
    });
    const entries = { "pulso-lang": "es", ...this.prefs };
    if (this.seed.length) entries[STORAGE_KEY] = JSON.stringify({ catalog: BASE_CATALOG, devices: this.seed, activeDeviceId: this.seed[0].id });
    await this.page.addInitScript(({ methods, entries }) => {
      if (!sessionStorage.getItem("__seeded")) {
        Object.entries(entries).forEach(([key, value]) => localStorage.setItem(key, value));
        sessionStorage.setItem("__seeded", "1");
      }
      const plugin = Object.fromEntries(methods.map((method) => [method, (args) => window.__maxBridge(method, args || {})]));
      window.Capacitor = { isNativePlatform: () => true, Plugins: { MaxBridge: plugin } };
    }, { methods: BRIDGE_METHODS, entries });
    await this.page.goto("/app/index.html");
    await expect(this.button("Agregar").first()).toBeVisible();
    await this.page.waitForFunction(async () => (await import("/app/runtime.js")).runtime.caps.native);
  }

  commands() {
    return this.calls.filter((call) => call.method === "command").map((call) => call.args);
  }

  stats() {
    return this.bridge.call("stats");
  }

  state() {
    return this.page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{"devices":[]}'), STORAGE_KEY);
  }

  async scan(kind = /Escanear Wi-Fi/) {
    await this.button("Agregar", { exact: true }).click();
    await this.button(kind).click();
  }

  found(device) {
    return this.button(new RegExp(`${device.host.replaceAll(".", "\\.")}$`));
  }

  /** Requests a fresh PIN and waits until the keypad accepts input again. */
  async retryPin(device) {
    device.pin = "";
    await this.button("Pedir PIN otra vez").click();
    await expect.poll(() => device.pin).toBeTruthy();
    await expect(this.toast("Mira el PIN en la TV")).toBeVisible();
  }

  async enterPin(pin) {
    for (const char of pin) await this.button(char, { exact: true }).click();
    await this.button("Confirmar PIN").click();
  }

  async saveAs(name, room) {
    await this.page.getByLabel("Nombre").fill(name);
    if (room) await this.button(room, { exact: true }).click();
    await this.button("Guardar y controlar").click();
  }

  /** Walks through discovery, pairing and saving for a simulated TV. */
  async pair(device, name = device.name) {
    await this.scan();
    await this.found(device).click();
    if (device.platform === "lg" && device.pairing !== "PIN") {
      await expect(this.button("Ya acepté")).toBeVisible();
      await expect.poll(() => device.prompt).toBe(true);
      device.accept();
      await this.button("Ya acepté").click();
    } else if (device.platform !== "roku") {
      await expect.poll(() => device.pin).toBeTruthy();
      await this.enterPin(device.pin);
    }
    await this.saveAs(name);
    await expect(this.page.getByRole("heading", { name, exact: true })).toBeVisible();
  }

  remote(name) {
    return this.button(name, { exact: true });
  }

  async more(name) {
    await this.remote("Más").click();
    await this.page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
  }

  async openApp(name) {
    await this.nav("Apps").click();
    await this.button(name, { exact: true }).click();
  }

  async swipe(dx, dy) {
    const pad = this.button(/Desliza para moverte/);
    const box = await pad.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await this.page.mouse.move(x, y);
    await this.page.mouse.down();
    await this.page.mouse.move(x + dx, y + dy, { steps: 4 });
    await this.page.mouse.up();
  }

  async close() {
    await Promise.all(this.devices.map((device) => device.close()));
  }
}

export const test = base.extend({
  bridge: [async ({}, use) => {
    const bridge = await new NativeBridge().start();
    await use(bridge);
    bridge.stop();
  }, { scope: "worker" }],
  lab: async ({ page, bridge }, use) => {
    await bridge.call("reset");
    const lab = new Lab(page, bridge);
    await lab.sync();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await use(lab);
    await lab.close();
    expect(errors, "Uncaught errors in the app").toEqual([]);
  },
});

export { expect };
