import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  workers: 2,
  reporter: "list",
  // CHROMIUM names a browser that is there already, instead of Playwright's own.
  use: { launchOptions: { executablePath: process.env.CHROMIUM || undefined }, baseURL: "http://localhost:5220", locale: "de-DE", timezoneId: "Europe/Berlin", contextOptions: { reducedMotion: "reduce" } },
  projects: [{ name: "desk", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: { command: "npm run dev", url: "http://localhost:5220", reuseExistingServer: true },
});
