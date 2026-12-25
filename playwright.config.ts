import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  fullyParallel: true, // each browser has a bakery of its own (mock/server.ts)
  workers: 4,
  reporter: "list",
  // The whole browser: the small one for tests knows no messages from a server.
  // CHROMIUM names one that is there already, instead of Playwright's own.
  use: { ...(process.env.CHROMIUM ? { launchOptions: { executablePath: process.env.CHROMIUM } } : { channel: "chromium" }), baseURL: "http://localhost:5220", locale: "de-DE", timezoneId: "Europe/Berlin", contextOptions: { reducedMotion: "reduce" } },
  projects: [{ name: "desk", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: { command: "npm run dev", url: "http://localhost:5220", reuseExistingServer: true },
});
