import { createHash, timingSafeEqual } from "node:crypto";
import { runDueDraws } from "@/server/draw/run-draw";
import { canSkipDueCheck, rememberNextDue } from "@/server/draw/next-due";

// Target of the Vercel Schedule "draw-due" (vercel.json, path target, POST, every 15 min UTC).
// A path target is publicly reachable, so every request must carry
// `Authorization: Bearer ${CRON_SECRET}`; Vercel adds that header when CRON_SECRET is set.
// The handler is idempotent: runDueDraws re-checks each event under its row lock.

const MIN_SECRET_LENGTH = 16;
const NO_STORE = { "cache-control": "no-store" };

function sha256(s: string): Buffer {
  return createHash("sha256").update(s, "utf8").digest();
}

function isAuthorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    console.error("[draw-due] CRON_SECRET is missing or too short; refusing all requests");
    return false;
  }
  if (!header) return false;
  // Hash both sides so the comparison is constant-time and length-independent.
  return timingSafeEqual(sha256(header), sha256(`Bearer ${secret}`));
}

export async function POST(request: Request): Promise<Response> {
  if (!isAuthorized(request.headers.get("authorization"))) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  // Nothing due yet (per the runtime cache): answer without touching the database, so it can stay asleep.
  if (await canSkipDueCheck()) {
    return Response.json({ processed: 0, drawn: 0, cancelled: 0, failed: 0, skipped: true }, { headers: NO_STORE });
  }
  const counts = await runDueDraws(); // counts only, never ids of people
  await rememberNextDue();
  return Response.json(counts, { headers: NO_STORE });
}
