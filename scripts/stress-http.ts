// End-to-end HTTP stress test of a running copy of the site, with real sign-ups and real sessions.
// Setup and verification go straight to the Neon TEST branch (DATABASE_URL in .env.local); the HTTP load goes to
// STRESS_BASE_URL, which must be a throwaway copy of the site connected to that same test branch.
//
//   STRESS_CONFIRM_DEV=1 STRESS_BASE_URL=https://<throwaway-copy> \
//     npx tsx --env-file=.env.local --conditions=react-server scripts/stress-http.ts [users=60] [fillers=440] [rounds=5]
//
// It refuses to run against the production site or database.
import { randomBytes, randomUUID } from "node:crypto";
import { pool } from "../src/server/db";
import { createEvent, joinEvent } from "../src/server/events/service";
import { runDraw } from "../src/server/draw/run-draw";
import { AVATARS } from "../src/contracts";

const BASE = (process.env.STRESS_BASE_URL ?? "").replace(/\/+$/, "");
const USERS = Number(process.argv[2] ?? 60);
const FILLERS = Number(process.argv[3] ?? 440);
const ROUNDS = Number(process.argv[4] ?? 5);

if (!BASE) throw new Error("set STRESS_BASE_URL to the throwaway copy of the site");
if (process.env.STRESS_CONFIRM_DEV !== "1") throw new Error("set STRESS_CONFIRM_DEV=1 to confirm DATABASE_URL is a test branch and STRESS_BASE_URL a throwaway copy");
const host = new URL(BASE).host;
if (host === "skillwill-secret-santa.vercel.app" || /^skillwill-secret-santa-/.test(host)) throw new Error("refusing to stress the real site");
const prodHost = process.env.PRODUCTION_DATABASE_HOST;
if (prodHost && (process.env.DATABASE_URL ?? "").includes(prodHost)) throw new Error("refusing to run against the production database");

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const pct = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;

type Res = { status: number; ms: number; body: string; cookies: string[]; type: string };

async function http(method: string, path: string, o: { cookie?: string; json?: unknown } = {}): Promise<Res> {
  const t = performance.now();
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      redirect: "manual",
      headers: {
        origin: BASE,
        ...(o.json !== undefined ? { "content-type": "application/json" } : {}),
        ...(o.cookie ? { cookie: o.cookie } : {}),
      },
      body: o.json !== undefined ? JSON.stringify(o.json) : undefined,
    });
    const body = await res.text();
    return { status: res.status, ms: performance.now() - t, body, cookies: res.headers.getSetCookie?.() ?? [], type: res.headers.get("content-type") ?? "" };
  } catch {
    return { status: 0, ms: performance.now() - t, body: "", cookies: [], type: "" };
  }
}

function report(label: string, rs: { status: number; ms: number; body?: string }[], wallMs: number, extra = "") {
  const sizes = rs.map((r) => (r.body ? Buffer.byteLength(r.body) : 0)).filter(Boolean);
  const size = sizes.length ? ` page~${(sizes.reduce((a, b) => a + b, 0) / sizes.length / 1024).toFixed(0)}KB` : "";
  const ms = rs.map((r) => r.ms).sort((a, b) => a - b);
  const hist: Record<string, number> = {};
  for (const r of rs) hist[r.status] = (hist[r.status] ?? 0) + 1;
  const ok = rs.filter((r) => r.status === 200).length;
  console.log(
    `${label.padEnd(36)} n=${String(rs.length).padStart(4)} ok=${String(ok).padStart(4)} ` +
      `p50=${pct(ms, 50).toFixed(0).padStart(5)}ms p95=${pct(ms, 95).toFixed(0).padStart(5)}ms p99=${pct(ms, 99).toFixed(0).padStart(5)}ms ` +
      `max=${(ms[ms.length - 1] ?? 0).toFixed(0).padStart(5)}ms ${(rs.length / (wallMs / 1000)).toFixed(0).padStart(4)}/s ${JSON.stringify(hist)}${size} ${extra}`,
  );
}

async function hammer(label: string, total: number, concurrency: number, fn: (i: number) => Promise<Res>) {
  const rs: Res[] = [];
  let next = 0;
  const t0 = performance.now();
  await Promise.all(
    Array.from({ length: Math.min(concurrency, total) }, async () => {
      while (next < total) rs.push(await fn(next++));
    }),
  );
  report(label, rs, performance.now() - t0);
  return rs;
}

const jar = (cookies: string[]) => cookies.map((c) => c.split(";")[0]).join("; ");
const recipientOf = (html: string) => /data-testid="recipient-name"[^>]*>([^<]*)</.exec(html)?.[1]?.trim() ?? null;

async function main() {
  console.log(`stress test of ${BASE}: ${USERS} real signed-up users + ${FILLERS} fillers, ${ROUNDS} rounds\n`);
  const created: { events: string[]; profiles: string[]; admin: string; admins: string[] } = { events: [], profiles: [], admin: randomUUID(), admins: [] };
  try {
    // ---- setup: an admin and an event (database only)
    await pool.query("insert into profiles (user_id, display_name, alias, avatar) values ($1, 'Stress admin', $2, 'star')", [created.admin, `ტესტი ${created.admin}`]);
    await pool.query("insert into admins (user_id) values ($1)", [created.admin]);
    const local = new Date(Date.now() + 4 * 3600_000 + 2 * 86400_000).toISOString().slice(0, 16);
    const mk = async (name: string) => {
      const r = await createEvent(created.admin, { name, budgetGel: 50, capacity: USERS + FILLERS + 10, exchangeDate: local.slice(0, 10), drawAtLocal: local });
      if (!r.ok) throw new Error(`createEvent: ${r.error}`);
      created.events.push(r.data.eventId);
      return r.data;
    };
    const evA = await mk("Stress A");

    // ---- phase 1: public pages
    console.log("== 1. public pages (no login)");
    const publicPages: ReadonlyArray<readonly [string, string]> = process.env.STRESS_SKIP_PUBLIC === "1" ? [] : [["/ (home)", "/"], ["/sign-in", "/sign-in"], [`/j/{code} (database)`, `/j/${evA.joinCode}`], ["/avatars/star.webp (static)", "/avatars/star.webp"]];
    for (const [label, path] of publicPages) {
      await http("GET", path); // warm
      for (const conc of [25, 100, 250]) await hammer(`${label} x${conc}`, 600, conc, () => http("GET", path));
    }

    // ---- phase 2: sign-up rush with automatic retry (what the forms now do)
    console.log(`\n== 2. sign-up rush: ${USERS} people at the same moment, each retrying on 429 like the new forms`);
    const run = randomBytes(3).toString("hex");
    const users: { email: string; cookie: string; tries: number }[] = [];
    let first429 = 0;
    const t0 = performance.now();
    await Promise.all(
      Array.from({ length: USERS }, async (_, i) => {
        const email = `stress-${run}-${i}@example.com`;
        for (let attempt = 1; attempt <= 15; attempt++) {
          const r = await http("POST", "/api/auth/sign-up/email", { json: { email, password: `pw-${randomBytes(8).toString("base64url")}`, name: `Stress ${run} ${i}` } });
          if (r.status === 200) {
            users.push({ email, cookie: jar(r.cookies), tries: attempt });
            return;
          }
          if (r.status === 429) {
            if (attempt === 1) first429++;
            await sleep(4000 + Math.random() * 8000);
            continue;
          }
          return; // some other failure: that user is dropped and reported below
        }
      }),
    );
    const wall = (performance.now() - t0) / 1000;
    const tries = users.map((u) => u.tries).sort((a, b) => a - b);
    console.log(`signed up ${users.length}/${USERS} in ${wall.toFixed(0)} s; ${first429} were rate-limited on the first try; tries per person: median ${pct(tries, 50)}, max ${tries[tries.length - 1] ?? 0}`);
    if (users.length < 3) throw new Error("too few users signed up to continue");

    // ---- phase 3: first visit (creates each profile), join everyone, draw
    console.log("\n== 3. first sign-in visit, joining, and the draw");
    const first = await Promise.all(users.map((u) => http("GET", "/events", { cookie: u.cookie })));
    report("first /events visit (creates profile)", first, 1);
    const ids = (await pool.query<{ email: string; id: string }>(`select email, id from neon_auth."user" where email = any($1)`, [users.map((u) => u.email)])).rows;
    const idOf = new Map(ids.map((r) => [r.email, r.id]));
    const realIds = users.map((u) => idOf.get(u.email)!).filter(Boolean);
    const fillerIds = Array.from({ length: FILLERS }, () => randomUUID());
    for (let i = 0; i < fillerIds.length; i += 200) {
      const chunk = fillerIds.slice(i, i + 200);
      await pool.query(
        `insert into profiles (user_id, display_name, alias, avatar) select x, 'Stress filler', 'ტესტი ' || x, $2 from unnest($1::uuid[]) x`,
        [chunk, AVATARS[0].slug],
      );
    }
    created.profiles.push(...realIds, ...fillerIds);
    const tj = performance.now();
    await Promise.all([...realIds, ...fillerIds].map((id) => joinEvent(id, evA.joinCode)));
    console.log(`joined ${realIds.length + fillerIds.length} members in ${((performance.now() - tj) / 1000).toFixed(1)} s`);
    const td = performance.now();
    const drew = await runDraw(evA.eventId, "manual", created.admin);
    console.log(`draw: ${drew.outcome} in ${(performance.now() - td).toFixed(0)} ms`);
    const expected = new Map(
      (await pool.query<{ giver_id: string; alias: string }>(
        `select a.giver_id, p.alias from assignments a join profiles p on p.user_id = a.receiver_id where a.event_id = $1 and a.giver_id = any($2::uuid[])`,
        [evA.eventId, realIds],
      )).rows.map((r) => [r.giver_id, r.alias]),
    );

    // ---- phase 4: everyone checks their recipient at the same moment, repeatedly
    console.log(`\n== 4. reveal moment: all ${users.length} people open their pages at once, ${ROUNDS} rounds`);
    const byLabel: Record<string, Res[]> = { "event page (recipient)": [], "/events list": [], "/wishlist": [], "QR code svg": [] };
    let wrong = 0;
    const tr = performance.now();
    for (let round = 0; round < ROUNDS; round++) {
      await Promise.all(
        users.map(async (u) => {
          const me = idOf.get(u.email)!;
          const page = await http("GET", `/events/${evA.eventId}`, { cookie: u.cookie });
          byLabel["event page (recipient)"].push(page);
          if (page.status !== 200 || recipientOf(page.body) !== expected.get(me)) wrong++;
          byLabel["/events list"].push(await http("GET", "/events", { cookie: u.cookie }));
          byLabel["/wishlist"].push(await http("GET", "/wishlist", { cookie: u.cookie }));
          byLabel["QR code svg"].push(await http("GET", `/events/${evA.eventId}/qr`, { cookie: u.cookie }));
        }),
      );
    }
    const wall4 = performance.now() - tr;
    for (const [label, rs] of Object.entries(byLabel)) report(label, rs, wall4);
    console.log(`people who saw a wrong or missing recipient: ${wrong} (must be 0)`);

    // ---- phase 4b: the admin dashboard lists every giver of the big event
    console.log(`\n== 4b. admin dashboard listing all ${realIds.length + fillerIds.length} givers of the big event`);
    const adminEmail = `stress-${run}-admin@example.com`;
    let adminCookie = "";
    for (let attempt = 1; attempt <= 15 && !adminCookie; attempt++) {
      const r = await http("POST", "/api/auth/sign-up/email", { json: { email: adminEmail, password: `pw-${randomBytes(8).toString("base64url")}`, name: "Stress admin" } });
      if (r.status === 200) adminCookie = jar(r.cookies);
      else if (r.status === 429) await sleep(4000 + Math.random() * 8000);
      else break;
    }
    if (adminCookie) {
      await http("GET", "/events", { cookie: adminCookie }); // creates the profile
      const adminId = (await pool.query<{ id: string }>(`select id from neon_auth."user" where email = $1`, [adminEmail])).rows[0]?.id;
      if (adminId) {
        await pool.query("insert into admins (user_id) values ($1) on conflict do nothing", [adminId]);
        created.admins.push(adminId);
        created.profiles.push(adminId);
        const seq: Res[] = [];
        const tq = performance.now();
        for (let i = 0; i < 5; i++) seq.push(await http("GET", "/admin", { cookie: adminCookie }));
        report("/admin dashboard, one admin at a time", seq, performance.now() - tq);
        await hammer("/admin dashboard, 10 admins at once", 30, 10, () => http("GET", "/admin", { cookie: adminCookie }));
        const evPage = `/admin/events/${evA.eventId}`;
        const seq2: Res[] = [];
        const t2 = performance.now();
        for (let i = 0; i < 5; i++) seq2.push(await http("GET", evPage, { cookie: adminCookie }));
        report("/admin/events/{id} page 1 (25 givers), one admin", seq2, performance.now() - t2);
        await hammer("/admin/events/{id} page 1, 10 admins at once", 30, 10, () => http("GET", evPage, { cookie: adminCookie }));
        await hammer("/admin/events/{id}?page=50&q=..., 10 admins at once", 30, 10, () => http("GET", `${evPage}?page=50&filter=not_ready`, { cookie: adminCookie }));
        await hammer("/admin/events/{id}?q=stress, 10 admins at once", 30, 10, () => http("GET", `${evPage}?q=${encodeURIComponent(`stress ${run}`)}`, { cookie: adminCookie }));
        await hammer("event page as admin, 10 at once", 30, 10, () => http("GET", `/events/${evA.eventId}`, { cookie: adminCookie }));
      }
    } else {
      console.log("could not sign up the admin user (rate limited); skipping the dashboard phase");
    }

    // ---- phase 5: the stampede after the cutoff (lazy draw), everyone opens the event at once
    console.log(`\n== 5. stampede: the draw time passes with nobody online, then ${users.length} people open the event together`);
    const evB = await mk("Stress B");
    for (const id of realIds) await joinEvent(id, evB.joinCode);
    await pool.query("update events set draw_at = now() - interval '1 minute' where id = $1", [evB.eventId]);
    const ts = performance.now();
    const herd = await Promise.all(users.map((u) => http("GET", `/events/${evB.eventId}`, { cookie: u.cookie })));
    report("first visit after the draw time", herd, performance.now() - ts);
    const expectedB = new Map(
      (await pool.query<{ giver_id: string; alias: string }>(
        `select a.giver_id, p.alias from assignments a join profiles p on p.user_id = a.receiver_id where a.event_id = $1`,
        [evB.eventId],
      )).rows.map((r) => [r.giver_id, r.alias]),
    );
    let wrongB = 0;
    herd.forEach((r, i) => {
      if (r.status !== 200 || recipientOf(r.body) !== expectedB.get(idOf.get(users[i].email)!)) wrongB++;
    });
    const stat = (await pool.query("select status, (select count(*)::int from assignments where event_id = $1) as n from events where id = $1", [evB.eventId])).rows[0];
    console.log(`event is now '${stat.status}' with ${stat.n} assignments for ${realIds.length} members (must be equal); wrong or missing pages: ${wrongB} (must be 0)`);
  } finally {
    await pool.query("delete from events where id = any($1::uuid[])", [created.events]);
    await pool.query("delete from admins where user_id = any($1::uuid[])", [[created.admin, ...created.admins]]);
    await pool.query("delete from profiles where user_id = any($1::uuid[])", [[created.admin, ...created.profiles]]);
    await pool.end();
    console.log("\ncleaned up this run's events and profiles from the test branch");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
