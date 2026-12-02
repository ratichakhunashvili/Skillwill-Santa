// Database-layer load test: the shared bottleneck (Vercel adds function instances; there is one database).
// Drives the real server modules against the Neon "dev" branch from .env.local. Never point it at production.
//
//   LOAD_TEST_CONFIRM_DEV=1 npx tsx --env-file=.env.local --conditions=react-server scripts/load-test.ts [people=500] [concurrency=100]
//
// Scenarios: QR rush (everyone joins one event at once), the draw, everyone opening their recipient at once,
// everyone marking their gift ready, and an admin approving a burst of gifts. Reports p50/p95/max per operation.
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { pool } from "../src/server/db";
import { createEvent, getEventForViewer, joinEvent } from "../src/server/events/service";
import { runDraw } from "../src/server/draw/run-draw";
import { getMyAssignment } from "../src/server/draw/assignment";
import { approveGift, getIncomingGift, markGiftReady } from "../src/server/draw/gifts";
import { AVATARS } from "../src/contracts";

const PEOPLE = Number(process.argv[2] ?? 500);
const CONCURRENCY = Number(process.argv[3] ?? 100);

// Never run against production: it writes and deletes hundreds of rows. Set PRODUCTION_DATABASE_HOST (the production
// host name, kept out of the repo) to make this guard refuse it, and confirm you mean a test branch.
const prodHost = process.env.PRODUCTION_DATABASE_HOST;
if (prodHost && (process.env.DATABASE_URL ?? "").includes(prodHost)) throw new Error("refusing to load-test the production database");
if (process.env.LOAD_TEST_CONFIRM_DEV !== "1") throw new Error("set LOAD_TEST_CONFIRM_DEV=1 to confirm DATABASE_URL points at a test branch");

function pct(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

async function run<T>(label: string, items: T[], fn: (item: T) => Promise<unknown>, limit = CONCURRENCY) {
  const times: number[] = [];
  let failures = 0;
  let next = 0;
  const t0 = performance.now();
  async function worker() {
    while (next < items.length) {
      const item = items[next++];
      const s = performance.now();
      try {
        const r = (await fn(item)) as { ok?: boolean } | null;
        if (r && typeof r === "object" && "ok" in r && r.ok === false) failures++;
      } catch {
        failures++;
      }
      times.push(performance.now() - s);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  const wall = (performance.now() - t0) / 1000;
  times.sort((a, b) => a - b);
  console.log(
    `${label.padEnd(34)} n=${String(items.length).padStart(4)}  ok=${items.length - failures}  ` +
      `p50=${pct(times, 50).toFixed(0)}ms  p95=${pct(times, 95).toFixed(0)}ms  max=${times[times.length - 1].toFixed(0)}ms  ` +
      `throughput=${(items.length / wall).toFixed(0)}/s  wall=${wall.toFixed(1)}s`,
  );
  return failures;
}

async function main() {
  console.log(`load test: ${PEOPLE} people, ${CONCURRENCY} concurrent, pool max 10 (one Vercel instance)\n`);
  const ids: string[] = [];
  const admin = randomUUID();
  const rows = [admin, ...Array.from({ length: PEOPLE }, () => randomUUID())];
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const values = chunk.map((_, j) => `($${j * 3 + 1}, 'Load test', $${j * 3 + 2}, $${j * 3 + 3})`).join(",");
    await pool.query(
      `insert into profiles (user_id, display_name, alias, avatar) values ${values}`,
      chunk.flatMap((id, j) => [id, `ტესტი ${id}`, AVATARS[(i + j) % AVATARS.length].slug]),
    );
  }
  ids.push(...rows.slice(1));
  await pool.query("insert into admins (user_id) values ($1)", [admin]);
  const local = new Date(Date.now() + 4 * 3600_000 + 2 * 86400_000).toISOString().slice(0, 16);
  const created = await createEvent(admin, {
    name: "Load test",
    budgetGel: 50,
    capacity: Math.max(3, PEOPLE),
    exchangeDate: local.slice(0, 10),
    drawAtLocal: local,
  });
  if (!created.ok) throw new Error(`createEvent failed: ${created.error}`);
  const { eventId, joinCode } = created.data;

  let failed = 0;
  try {
    failed += await run("QR rush: join one event", ids, (id) => joinEvent(id, joinCode));
    const { rows: m } = await pool.query("select count(*)::int n from event_members where event_id = $1", [eventId]);
    console.log(`  members after rush: ${m[0].n} (expected ${PEOPLE})`);

    const t = performance.now();
    const out = await runDraw(eventId, "manual", admin);
    console.log(`${"draw".padEnd(34)} ${out.outcome} ${PEOPLE} people in ${(performance.now() - t).toFixed(0)}ms`);

    failed += await run("open recipient page (3 reads)", ids, async (id) => {
      await getEventForViewer(id, eventId);
      await Promise.all([getMyAssignment(id, eventId), getIncomingGift(id, eventId)]);
    });
    failed += await run("mark gift ready", ids, (id) => markGiftReady(id, eventId, true));
    const approvals = ids.slice(0, Math.min(200, ids.length));
    failed += await run("admin approves gifts", approvals, (id) => approveGift(admin, eventId, id), 20);
    const { rows: o } = await pool.query("select count(*)::int n from email_outbox where event_id = $1", [eventId]);
    console.log(`  outbox rows: ${o[0].n} (expected ${approvals.length})`);
  } finally {
    await pool.query("delete from email_outbox where event_id = $1", [eventId]);
    await pool.query("delete from events where id = $1", [eventId]);
    await pool.query("delete from admins where user_id = $1", [admin]);
    await pool.query("delete from profiles where user_id = any($1::uuid[])", [[admin, ...ids]]);
    await pool.end();
  }
  console.log(failed ? `\n${failed} operations failed` : "\nall operations succeeded");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
