// Forgot password: one-time code by email (Neon Auth email OTP), new password, signed straight in.
// The test address cannot receive mail; see plantOtp (dev branch only).
import { test, expect } from "@playwright/test";
import { createHash, randomBytes } from "node:crypto";
import { Client } from "pg";

/**
 * Neon Auth stores the code hashed (base64url SHA-256 + ":attempts"), so the test cannot read it. On the dev branch
 * only, it waits for the reset request's row and swaps in the hash of a known code.
 */
async function plantOtp(email: string, otp: string): Promise<boolean> {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    const hash = createHash("sha256").update(otp).digest("base64url");
    const r = await c.query(
      `update neon_auth.verification set value = $2 where identifier = $1`,
      [`forget-password-otp-${email.toLowerCase()}`, `${hash}:0`],
    );
    return (r.rowCount ?? 0) > 0;
  } finally {
    await c.end();
  }
}

test("forgot password: code by email, new password, signed in", async ({ page }) => {
  const run = randomBytes(3).toString("hex");
  const email = `santa-e2e-${run}-reset@example.com`;
  const oldPassword = `old-${randomBytes(8).toString("base64url")}`;
  const newPassword = `new-${randomBytes(8).toString("base64url")}`;

  await page.goto("/sign-up");
  await page.locator("#name").fill(`Reset ${run}`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(oldPassword);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/events$/);
  await page.context().clearCookies();

  await page.goto("/sign-in");
  await page.getByRole("link", { name: "დაგავიწყდა პაროლი?" }).click();
  await page.waitForURL(/\/forgot-password/);
  await page.locator("#reset-email").fill(email);
  await page.getByRole("button", { name: "კოდის გაგზავნა" }).click();
  await expect(page.getByText(/6-ნიშნა კოდი გამოგიგზავნეთ/)).toBeVisible();

  const otp = "482915";
  await expect.poll(() => plantOtp(email, otp), { timeout: 20_000 }).toBe(true);

  // A wrong code is rejected in Georgian.
  await page.locator("#otp").fill("000000");
  await page.locator("#new-password").fill(newPassword);
  await page.locator("#confirm-password").fill(newPassword);
  await page.getByRole("button", { name: "პაროლის შეცვლა" }).click();
  await expect(page.getByRole("alert")).toBeVisible();

  // The right code resets the password and signs in.
  await page.locator("#otp").fill(otp);
  await page.getByRole("button", { name: "პაროლის შეცვლა" }).click();
  await page.waitForURL(/\/events$/);

  // The new password works and the old one does not.
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(oldPassword);
  await page.locator('button[type="submit"]').click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.locator("#password").fill(newPassword);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/events$/);
});
