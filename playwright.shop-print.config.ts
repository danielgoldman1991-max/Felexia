import { defineConfig, devices } from "@playwright/test";

const port = 3199;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: ["shop-ticket-print.spec.ts", "shop-standalone.spec.ts"],
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    locale: "fr-FR",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: `SHOP_PRINT_FIXTURE=1 npx next dev --port ${port}`,
    url: `${baseURL}/boutique/impression/fixture/ticket`,
    timeout: 180_000,
    reuseExistingServer: false,
  },
});
