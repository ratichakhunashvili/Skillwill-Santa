import { defineConfig } from "@playwright/test";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

// End-to-end journeys against a running app (default: local dev server on :3000).
// Run: npx playwright test            (needs `npx next dev -p 3000` running)
//      E2E_BASE_URL=https://... npx playwright test
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 240_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    locale: "ka-GE",
    timezoneId: "Asia/Tbilisi",
    trace: "retain-on-failure",
  },
});
