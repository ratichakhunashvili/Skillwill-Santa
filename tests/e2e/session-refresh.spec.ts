// Slow check (~7 min): a signed-in person stays signed in after the 5-minute session-cookie cache expires.
// Run on demand:  npx playwright test session-refresh
import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";

test("session survives the session-data cookie cache expiry", async ({ page }) => {
  test.setTimeout(12 * 60_000);
  const run = randomBytes(3).toString("hex");
  await page.goto("/sign-up");
  await page.locator("#name").fill(`Session ${run}`);
  await page.locator("#email").fill(`santa-e2e-${run}-session@example.com`);
  await page.locator("#password").fill(`e2e-${randomBytes(9).toString("base64url")}`);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/events$/);

  await page.waitForTimeout(6.5 * 60_000); // longer than the 300 s session-data cache

  for (const path of ["/events", "/wishlist", "/profile"]) {
    await page.goto(path);
    await expect(page).not.toHaveURL(/\/sign-in/);
  }
  // And once more after the refresh round trip.
  await page.goto("/events");
  await expect(page).not.toHaveURL(/\/sign-in/);
});
