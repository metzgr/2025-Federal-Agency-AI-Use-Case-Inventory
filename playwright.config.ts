import { defineConfig, devices } from "@playwright/test";

const e2ePort = Number(process.env.FEDERAL_INVENTORY_E2E_PORT ?? 4173);
const baseURL = `http://127.0.0.1:${e2ePort}`;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
    },
  ],
  webServer: {
    command: `pnpm exec concurrently --kill-others --names api,web "pnpm dev:server" "pnpm dev:web -- --host 127.0.0.1 --port ${e2ePort} --strictPort"`,
    url: `${baseURL}/catalog`,
    reuseExistingServer:
      process.env.FEDERAL_INVENTORY_E2E_REUSE_SERVER === "1",
    timeout: 120_000,
  },
});
