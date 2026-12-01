// Sends one sample "your gift is ready" email through the same template and Resend transport the app uses.
// Usage (after `vercel env pull .env.production.local --environment=production`):
//   npx tsx --conditions=react-server scripts/send-test-email.ts <to-address> [--env .env.production.local]
// Needs RESEND_API_KEY and EMAIL_FROM. Before the sender domain is verified in Resend, use
// EMAIL_FROM="Skillwill Santa <onboarding@resend.dev>"; Resend then only delivers to the Resend account owner's address.
import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import { giftReadyEmail } from "../src/server/email/templates";
import { sendViaResend } from "../src/server/email/resend";

const args = process.argv.slice(2);
const envIdx = args.indexOf("--env");
config({ path: envIdx >= 0 ? args[envIdx + 1] : ".env.local", quiet: true });
const to = args.find((a, i) => !a.startsWith("--") && (envIdx < 0 || i !== envIdx + 1));

async function main() {
  if (!to || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) throw new Error("usage: send-test-email.ts <to-address> [--env file]");
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey) throw new Error("RESEND_API_KEY is not set (connect Resend and pull the env first)");
  if (!from) throw new Error("EMAIL_FROM is not set");
  const mail = giftReadyEmail({
    recipientName: null,
    eventName: "სატესტო ღონისძიება",
    pickupNote: "მე-2 სართული, ოთახი 204 (სატესტო წერილი)",
    eventUrl: process.env.APP_URL ? `${process.env.APP_URL.replace(/\/+$/, "")}/events` : null,
  });
  const res = await sendViaResend(apiKey, { from, to, ...mail, idempotencyKey: `test/${randomUUID()}` });
  if (res.ok) console.log(`sent: provider id ${res.providerId}`);
  else {
    console.error(`failed (HTTP ${res.httpStatus ?? "-"}): ${res.error}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error((err as Error).message);
  process.exit(1);
});
