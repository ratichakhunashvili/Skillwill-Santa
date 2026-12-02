// Big events: the event page's first page of members, the admin's paged/searchable giver list, approve-all and the
// rate-limited email drain. fetch is always stubbed or the key removed, so nothing can reach the real Resend API.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pool } from "@/server/db";
import { createTestAdmin, createTestUser } from "../helpers/fixtures";
import { cleanupEvents, makeBareEvent } from "../events/_helpers";
import { getEventForViewer, joinEvent, listEventMembers } from "@/server/events/service";
import { runDraw } from "@/server/draw/run-draw";
import { approveAllReady, approveGift, getAdminEventStats, listGiftRowsPage, markGiftReady } from "@/server/draw/assignment";
import { drainEmailQueue } from "@/server/email/outbox";
import { ADMIN_PAGE_SIZE, EVENT_MEMBERS_PAGE, EVENT_MEMBERS_PREVIEW, type UUID } from "@/contracts";

const ENV_KEYS = ["RESEND_API_KEY", "EMAIL_FROM", "APP_URL", "VERCEL_PROJECT_PRODUCTION_URL"] as const;
const saved: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};

beforeEach(() => {
  for (const k of ENV_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
});
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  vi.unstubAllGlobals();
});
afterAll(cleanupEvents);

const N = 30; // more than one admin page (25) and more than the event page's first page (24)

interface Big {
  admin: UUID;
  members: UUID[];
  eventId: UUID;
  tag: string;
}

async function bigEvent(opts: { drawn?: boolean } = {}): Promise<Big> {
  const tag = Math.random().toString(36).slice(2, 8);
  const admin = await createTestAdmin("ადმინი");
  const { eventId, joinCode } = await makeBareEvent(admin, { capacity: 100 });
  const members: UUID[] = [];
  for (let i = 0; i < N; i++) {
    const id = await createTestUser(`ბაზა${String(i).padStart(2, "0")}${tag}`);
    const r = await joinEvent(id, joinCode);
    if (!r.ok) throw new Error(r.error);
    members.push(id);
  }
  if (opts.drawn !== false) {
    const out = await runDraw(eventId, "manual", admin);
    if (out.outcome !== "drawn") throw new Error(out.outcome);
  }
  return { admin, members, eventId, tag };
}

describe("event page member list", () => {
  it("carries only the first page of members and the real total; show-more pages through the rest", async () => {
    const b = await bigEvent({ drawn: false });
    const detail = await getEventForViewer(b.members[0], b.eventId);
    expect(detail!.memberCount).toBe(N);
    expect(detail!.members).toHaveLength(EVENT_MEMBERS_PREVIEW);
    for (const m of detail!.members) expect(Object.keys(m).sort()).toEqual(["alias", "avatar", "userId"]);

    const rest = await listEventMembers(b.members[0], b.eventId, EVENT_MEMBERS_PREVIEW);
    expect(rest).toHaveLength(N - EVENT_MEMBERS_PREVIEW);
    const all = [...detail!.members, ...rest!];
    expect(new Set(all.map((m) => m.userId)).size).toBe(N); // no repeats, no gaps
    expect(all.map((m) => m.alias)).toEqual([...all.map((m) => m.alias)].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)));
    expect(rest!.length).toBeLessThanOrEqual(EVENT_MEMBERS_PAGE);

    // The admin who did not join may page too; a stranger and bad input get nothing.
    expect(await listEventMembers(b.admin, b.eventId, 0)).toHaveLength(N);
    const stranger = await createTestUser();
    expect(await listEventMembers(stranger, b.eventId, 0)).toBeNull();
    expect(await listEventMembers(b.members[0], "not-a-uuid", 0)).toBeNull();
    expect(await listEventMembers(b.members[0], b.eventId, -1)).toBeNull();
    expect(await listEventMembers(b.members[0], b.eventId, 1.5)).toBeNull();
  });
});

describe("admin giver list", () => {
  it("is paged 25 at a time, searchable by real name, filterable, and closed to non-admins", async () => {
    const b = await bigEvent();
    const p1 = await listGiftRowsPage(b.admin, b.eventId);
    expect(p1).toMatchObject({ total: N, page: 1, pageCount: 2 });
    expect(p1.rows).toHaveLength(ADMIN_PAGE_SIZE);
    const p2 = await listGiftRowsPage(b.admin, b.eventId, { page: 2 });
    expect(p2.rows).toHaveLength(N - ADMIN_PAGE_SIZE);
    expect(new Set([...p1.rows, ...p2.rows].map((r) => r.giver.userId)).size).toBe(N);
    // A page past the end is clamped to the last page.
    expect((await listGiftRowsPage(b.admin, b.eventId, { page: 99 })).page).toBe(2);

    // Search by (part of) a real name, case-insensitively: exactly that giver, plus whoever gives to them.
    const needle = `ბაზა07${b.tag}`.toUpperCase();
    const found = await listGiftRowsPage(b.admin, b.eventId, { q: needle });
    expect(found.total).toBe(2);
    expect(found.rows.some((r) => r.giver.realName.includes(`ბაზა07${b.tag}`))).toBe(true);
    expect((await listGiftRowsPage(b.admin, b.eventId, { q: "ასეთი-სახელი-არ-არსებობს" })).total).toBe(0);

    // Filters.
    await markGiftReady(b.members[0], b.eventId, true);
    await markGiftReady(b.members[1], b.eventId, true);
    expect((await listGiftRowsPage(b.admin, b.eventId, { filter: "ready" })).total).toBe(2);
    expect((await listGiftRowsPage(b.admin, b.eventId, { filter: "not_ready" })).total).toBe(N - 2);
    expect((await listGiftRowsPage(b.admin, b.eventId, { filter: "approved" })).total).toBe(0);
    expect((await listGiftRowsPage(b.admin, b.eventId, { filter: "nonsense" })).total).toBe(N); // unknown filter = all

    const empty = { rows: [], total: 0, page: 1, pageCount: 1 };
    expect(await listGiftRowsPage(b.members[0], b.eventId)).toEqual(empty);
    expect(await listGiftRowsPage(b.admin, "not-a-uuid")).toEqual(empty);
  });

  it("stats count givers by state and are empty for non-admins", async () => {
    const b = await bigEvent();
    await markGiftReady(b.members[0], b.eventId, true);
    await markGiftReady(b.members[1], b.eventId, true);
    await approveGift(b.admin, b.eventId, b.members[1]);
    const s = (await getAdminEventStats(b.admin, b.eventId)).get(b.eventId)!;
    expect(s).toMatchObject({ total: N, ready: 1, approved: 1, notReady: N - 2 });
    expect(s.emailsUnsent).toBe(1); // approved, but no provider key: skipped
    expect((await getAdminEventStats(b.members[0], b.eventId)).size).toBe(0);
  });
});

describe("approve all ready + background email drain", () => {
  it("approves every ready gift once, queues one email each, and sends nothing until drained", async () => {
    const b = await bigEvent();
    const ready = b.members.slice(0, 12);
    for (const g of ready) await markGiftReady(g, b.eventId, true);

    expect(await approveAllReady(b.members[0], b.eventId)).toEqual({ ok: false, error: "forbidden" });
    expect(await approveAllReady(b.admin, "nope")).toEqual({ ok: false, error: "not_found" });

    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        calls.push(url);
        return new Response(JSON.stringify({ id: "em_bulk" }), { status: 200 });
      }),
    );
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.EMAIL_FROM = "Skillwill Santa <santa@skillwill.edu.ge>";

    expect(await approveAllReady(b.admin, b.eventId)).toEqual({ ok: true, data: { approved: 12 } });
    expect(await approveAllReady(b.admin, b.eventId)).toEqual({ ok: true, data: { approved: 0 } }); // nothing left, nothing doubled
    expect(calls).toHaveLength(0); // approving does not send

    const { rows } = await pool.query<{ status: string; n: number }>(
      "select status, count(*)::int as n from email_outbox where event_id = $1 group by status",
      [b.eventId],
    );
    expect(rows).toEqual([{ status: "queued", n: 12 }]);
    const { rows: g } = await pool.query("select 1 from gifts where event_id = $1 and status = 'approved' and approved_by = $2", [b.eventId, b.admin]);
    expect(g).toHaveLength(12);

    // The drain sends them, one request each, and a second drain finds nothing left.
    const first = await drainEmailQueue({ eventId: b.eventId, gapMs: 0 });
    expect(first).toMatchObject({ sent: 12, failed: 0, waiting: 0, stoppedEarly: false });
    expect(calls).toHaveLength(12);
    expect(await drainEmailQueue({ eventId: b.eventId, gapMs: 0 })).toMatchObject({ sent: 0, waiting: 0 });
    expect(calls).toHaveLength(12);
    // Recipients get their own real email address.
    const { rows: out } = await pool.query("select count(distinct to_email)::int as n from email_outbox where event_id = $1 and status = 'sent'", [b.eventId]);
    expect(out[0].n).toBe(12);
  });

  it("stops after 5 refusals in a row instead of failing the whole queue, then 'retry' mode finishes it", async () => {
    const b = await bigEvent();
    for (const g of b.members.slice(0, 9)) await markGiftReady(g, b.eventId, true);
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.EMAIL_FROM = "Skillwill Santa <santa@skillwill.edu.ge>";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "quota" }), { status: 429 })));

    await approveAllReady(b.admin, b.eventId);
    const refused = await drainEmailQueue({ eventId: b.eventId, gapMs: 0 });
    expect(refused).toMatchObject({ sent: 0, failed: 5, stoppedEarly: true, waiting: 4 });

    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id: "em_ok" }), { status: 200 })));
    const rest = await drainEmailQueue({ eventId: b.eventId, mode: "retry", gapMs: 0 });
    expect(rest).toMatchObject({ sent: 9, failed: 0, waiting: 0 });
    const s = (await getAdminEventStats(b.admin, b.eventId)).get(b.eventId)!;
    expect(s).toMatchObject({ approved: 9, emailsUnsent: 0, emailsFailed: 0 });
  });

  it("stops when its time budget is used up and leaves the rest queued", async () => {
    const b = await bigEvent();
    for (const g of b.members.slice(0, 6)) await markGiftReady(g, b.eventId, true);
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.EMAIL_FROM = "Skillwill Santa <santa@skillwill.edu.ge>";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id: "em_ok" }), { status: 200 })));
    await approveAllReady(b.admin, b.eventId);
    const r = await drainEmailQueue({ eventId: b.eventId, gapMs: 400, budgetMs: 500 });
    expect(r.stoppedEarly).toBe(true);
    expect(r.sent).toBeGreaterThanOrEqual(1);
    expect(r.sent + r.waiting).toBe(6);
  });

  it("without a provider key the queued emails are recorded as skipped (and can be sent later)", async () => {
    const b = await bigEvent();
    for (const g of b.members.slice(0, 3)) await markGiftReady(g, b.eventId, true);
    await approveAllReady(b.admin, b.eventId);
    expect(await drainEmailQueue({ eventId: b.eventId, gapMs: 0 })).toMatchObject({ sent: 0, skipped: 3, waiting: 0 });
    const s = (await getAdminEventStats(b.admin, b.eventId)).get(b.eventId)!;
    expect(s.emailsUnsent).toBe(3);
    expect((await listGiftRowsPage(b.admin, b.eventId, { filter: "email_unsent" })).total).toBe(3);
  });
});
