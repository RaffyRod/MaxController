import { defineConfig, devices } from "@playwright/test";

const port = 4317;
const phone = { ...devices["Pixel 7"] };

export default defineConfig({
  testDir: "./e2e/specs",
  outputDir: "./reports/artifacts",
  globalSetup: "./e2e/global-setup.js",
  fullyParallel: true,
  workers: 4,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "reports/e2e", open: "never" }],
    ["json", { outputFile: "reports/e2e.json" }],
  ],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    locale: "es-ES",
    actionTimeout: 12_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [{ name: "phone-chromium", use: phone }],
  webServer: {
    command: "node e2e/server.js",
    url: `http://127.0.0.1:${port}/app/index.html`,
    reuseExistingServer: false,
  },
});
