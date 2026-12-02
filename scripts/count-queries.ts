// Counts the database round trips (and time) each page's server work makes. Test branch only.
//   LOAD_TEST_CONFIRM_DEV=1 npx tsx --env-file=.env.local --conditions=react-server scripts/count-queries.ts <user-id> <drawn-event-id>
import pg from "pg";

if (process.env.LOAD_TEST_CONFIRM_DEV !== "1") throw new Error("set LOAD_TEST_CONFIRM_DEV=1 to confirm DATABASE_URL points at a test branch");
const prodHost = process.env.PRODUCTION_DATABASE_HOST;
if (prodHost && (process.env.DATABASE_URL ?? "").includes(prodHost)) throw new Error("refusing to run against the production database");

type Entry = { sql: string; ms: number };
let log: Entry[] = [];

// Wrap both Pool.query (one-off queries) and Client.query (queries on a checked-out client, e.g. transactions).
function wrap(proto: { query: (...a: unknown[]) => unknown }) {
  const orig = proto.query;
  proto.query = function (this: unknown, ...args: unknown[]) {
    const first = args[0] as string | { text?: string };
    const text = (typeof first === "string" ? first : first?.text ?? "").trim().replace(/s+/g, " ");
    const start = performance.now();
    const result = orig.apply(this, args) as Promise<unknown> | undefined;
    if (result && typeof result.then === "function") {
      return result.finally(() => log.push({ sql: text.slice(0, 70), ms: performance.now() - start }));
    }
    return result; // callback style: pg-pool's internal call, already counted at Pool.query
  };
}
wrap(pg.Pool.prototype as unknown as { query: (...a: unknown[]) => unknown });
wrap(pg.Client.prototype as unknown as { query: (...a: unknown[]) => unknown });

async function main() {
  const { ensureProfile } = await import("../src/server/auth/profile");
  const { listMyEvents, getEventForViewer } = await import("../src/server/events/service");
  const { getMyAssignment } = await import("../src/server/draw/assignment");
  const { getIncomingGift } = await import("../src/server/draw/gifts");
  const { listWishlist } = await import("../src/server/wishlist/read");
  const { pool } = await import("../src/server/db");

  const [userId, eventId] = process.argv.slice(2);
  if (!userId || !eventId) throw new Error("usage: count-queries.ts <user-id> <drawn-event-id>");

  async function measure(label: string, fn: () => Promise<unknown>) {
    log = [];
    const t = performance.now();
    await fn();
    const total = performance.now() - t;
    console.log(`\n${label}: ${log.length} queries, ${total.toFixed(0)} ms wall`);
    for (const e of log) console.log(`  ${e.ms.toFixed(0).padStart(4)} ms  ${e.sql}`);
}

  const { rows } = await pool.query("select display_name, email from profiles where user_id = $1", [userId]);
  const user = { id: userId, name: rows[0].display_name as string, email: (rows[0].email ?? "x@test.invalid") as string };

  await pool.query("select 1"); // warm the connection
  await measure("session profile (every signed-in page)", () => ensureProfile(user));
  await measure("/events page", () => listMyEvents(userId));
  await measure("/events/[id] drawn page", async () => {
    await getEventForViewer(userId, eventId);
    await Promise.all([getMyAssignment(userId, eventId), getIncomingGift(userId, eventId)]);
});
  await measure("/wishlist page", () => listWishlist(userId));
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
