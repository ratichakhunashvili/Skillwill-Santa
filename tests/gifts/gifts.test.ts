// v2 gift flow: Santa marks ready -> admin approves -> exactly one email to the recipient.
// fetch is always stubbed or the key removed, so these tests can never reach the real Resend API.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pool } from "@/server/db";
import { createTestAdmin, createTestUser, createTestUsers } from "../helpers/fixtures";
import { cleanupEvents, makeBareEvent } from "../events/_helpers";
import { joinEvent } from "@/server/events/service";
import { runDraw } from "@/server/draw/run-draw";
import {
  approveGift,
  getIncomingGift,
  getMyAssignment,
  listGiftRows,
  markGiftReady,
  retryGiftEmail,
} from "@/server/draw/assignment";
import type { UUID } from "@/contracts";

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

function useResend(): void {
  process.env.RESEND_API_KEY = "re_test_key";
  process.env.EMAIL_FROM = "Skillwill Santa <santa@skillwill.edu.ge>";
}

/** A fetch stub answering like Resend; records every call. */
function stubFetch(respond: () => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    await new Promise((r) => setTimeout(r, 30)); // widen race windows
    return respond();
  });
  vi.stubGlobal("fetch", fn);
  return calls;
}

const okResponse = () => new Response(JSON.stringify({ id: "em_123" }), { status: 200 });

const errorOf = (r: { ok: boolean; error?: string }) => (r.ok ? null : r.error);

interface Drawn {
  admin: UUID;
  members: UUID[];
  eventId: UUID;
  joinCode: string;
  /** giver -> receiver, read through getMyAssignment as each giver. */
  receiverOf: Map<UUID, UUID>;
}

async function drawnEvent(n = 4, pickupNote: string | null = "მისაღები, მე-2 სართული"): Promise<Drawn> {
  const admin = await createTestAdmin("ადმინი");
  const members: UUID[] = [];
  for (let i = 0; i < n; i++) {
    members.push(await createTestUser(`რეალური ${i} ${Math.random().toString(36).slice(2, 8)}`));
  }
  const { eventId, joinCode } = await makeBareEvent(admin, { pickupNote });
  for (const m of members) {
    const r = await joinEvent(m, joinCode);
    if (!r.ok) throw new Error(r.error);
  }
  const out = await runDraw(eventId, "manual", admin);
  if (out.outcome !== "drawn") throw new Error(out.outcome);
  const receiverOf = new Map<UUID, UUID>();
  for (const m of members) receiverOf.set(m, (await getMyAssignment(m, eventId))!.receiver.userId);
  return { admin, members, eventId, joinCode, receiverOf };
}

async function outboxRows(eventId: UUID) {
  const { rows } = await pool.query(
    "select giver_id, to_email, subject, text, html, status, attempts, provider_id, last_error from email_outbox where event_id = $1",
    [eventId],
  );
  return rows;
}

describe("markGiftReady", () => {
  it("before the draw -> not_drawn_yet; strangers and bad ids -> not_found", async () => {
    const admin = await createTestAdmin();
    const [a, b, c] = await createTestUsers(3);
    const { eventId, joinCode } = await makeBareEvent(admin);
    for (const u of [a, b, c]) await joinEvent(u, joinCode);
    expect(errorOf(await markGiftReady(a, eventId, true))).toBe("not_drawn_yet");
    const stranger = await createTestUser();
    expect(errorOf(await markGiftReady(stranger, eventId, true))).toBe("not_found");
    expect(errorOf(await markGiftReady(a, "nope", true))).toBe("not_found");
    // The admin host who did not join has no gift to mark.
    await runDraw(eventId, "manual", admin);
    expect(errorOf(await markGiftReady(admin, eventId, true))).toBe("not_found");
  });

  it("the giver marks and un-marks their own gift; getMyAssignment reflects it", async () => {
    const d = await drawnEvent(3);
    const [g] = d.members;
    expect((await getMyAssignment(g, d.eventId))!.giftStatus).toBe("not_ready");
    expect(await markGiftReady(g, d.eventId, true)).toEqual({ ok: true, data: { giftStatus: "ready" } });
    expect(await markGiftReady(g, d.eventId, true)).toEqual({ ok: true, data: { giftStatus: "ready" } });
    expect((await getMyAssignment(g, d.eventId))!.giftStatus).toBe("ready");
    expect(await markGiftReady(g, d.eventId, false)).toEqual({ ok: true, data: { giftStatus: "not_ready" } });
    expect((await getMyAssignment(g, d.eventId))!.giftStatus).toBe("not_ready");
    // Other givers are untouched.
    expect((await getMyAssignment(d.members[1], d.eventId))!.giftStatus).toBe("not_ready");
  });
});

describe("approval and the recipient's view", () => {
  it("ready -> approve (twice at once) -> exactly one outbox row; skipped without a provider key", async () => {
    const d = await drawnEvent(4);
    const [g] = d.members;
    const receiver = d.receiverOf.get(g)!;

    expect(errorOf(await approveGift(d.admin, d.eventId, g))).toBe("gift_not_ready");
    expect(await markGiftReady(g, d.eventId, true)).toMatchObject({ ok: true });
    expect(await getIncomingGift(receiver, d.eventId)).toEqual({ eventId: d.eventId, approved: false, approvedAt: null });

    const nonAdmin = d.members[1];
    expect(errorOf(await approveGift(nonAdmin, d.eventId, g))).toBe("forbidden");

    const results = await Promise.all([approveGift(d.admin, d.eventId, g), approveGift(d.admin, d.eventId, g)]);
    for (const r of results) expect(r).toEqual({ ok: true, data: { emailStatus: "skipped_no_provider" } });

    const rows = await outboxRows(d.eventId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ giver_id: g, status: "skipped_no_provider", attempts: 0 });
    const { rows: rp } = await pool.query("select email, display_name from profiles where user_id = $1", [receiver]);
    expect(rows[0].to_email).toBe(rp[0].email);
    expect(rows[0].text).toContain("მისაღები, მე-2 სართული");
    // The email never names the Santa.
    const { rows: gp } = await pool.query("select display_name, alias from profiles where user_id = $1", [g]);
    expect(rows[0].html + rows[0].text + rows[0].subject).not.toContain(gp[0].display_name);
    expect(rows[0].html + rows[0].text).not.toContain(gp[0].alias);

    const gift = await pool.query("select status, approved_by, approved_at from gifts where event_id = $1 and giver_id = $2", [
      d.eventId,
      g,
    ]);
    expect(gift.rows[0]).toMatchObject({ status: "approved", approved_by: d.admin });

    // Approved: the Santa can no longer undo; the recipient now learns it (and only that).
    expect(errorOf(await markGiftReady(g, d.eventId, false))).toBe("gift_already_approved");
    expect(await markGiftReady(g, d.eventId, true)).toEqual({ ok: true, data: { giftStatus: "approved" } });
    const incoming = (await getIncomingGift(receiver, d.eventId))!;
    expect(Object.keys(incoming).sort()).toEqual(["approved", "approvedAt", "eventId"]);
    expect(incoming.approved).toBe(true);
    expect(incoming.approvedAt).toBe(gift.rows[0].approved_at.toISOString());
  });

  it("the recipient sees approved only: never 'ready', never who the Santa is; non-receivers get null", async () => {
    const d = await drawnEvent(3);
    const [g] = d.members;
    const receiver = d.receiverOf.get(g)!;
    await markGiftReady(g, d.eventId, true);
    const before = (await getIncomingGift(receiver, d.eventId))!;
    expect(before.approved).toBe(false);
    expect(JSON.stringify(before)).not.toContain(g);
    expect(await getIncomingGift(await createTestUser(), d.eventId)).toBeNull();
    expect(await getIncomingGift(receiver, "bad")).toBeNull();
  });
});

describe("listGiftRows", () => {
  it("is empty for non-admins and shows admins real names, emails, pairs and statuses", async () => {
    const d = await drawnEvent(3);
    const [g] = d.members;
    await markGiftReady(g, d.eventId, true);

    expect(await listGiftRows(d.members[0], d.eventId)).toEqual([]);
    expect(await listGiftRows(d.members[0])).toEqual([]);
    expect(await listGiftRows("not-a-uuid")).toEqual([]);

    const rows = await listGiftRows(d.admin, d.eventId);
    expect(rows).toHaveLength(3);
    for (const r of rows) {
      expect(r.eventId).toBe(d.eventId);
      expect(r.recipient.userId).toBe(d.receiverOf.get(r.giver.userId));
      const { rows: p } = await pool.query("select display_name, email from profiles where user_id = $1", [r.giver.userId]);
      expect(r.giver).toMatchObject({ realName: p[0].display_name, email: p[0].email });
      expect(r.status).toBe(r.giver.userId === g ? "ready" : "not_ready");
      expect(r.emailStatus).toBe("none");
    }
    // Without an event filter the admin sees every drawn event's rows, ours included.
    const all = await listGiftRows(d.admin);
    expect(all.filter((r) => r.eventId === d.eventId)).toHaveLength(3);
  });
});

describe("email delivery through Resend (fetch stubbed)", () => {
  it("two concurrent approvals send exactly one request with an idempotency key", async () => {
    useResend();
    const calls = stubFetch(okResponse);
    const d = await drawnEvent(4);
    const [g] = d.members;
    await markGiftReady(g, d.eventId, true);

    const results = await Promise.all([approveGift(d.admin, d.eventId, g), approveGift(d.admin, d.eventId, g)]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(results.map((r) => (r.ok ? r.data.emailStatus : r.error)).sort()).toContain("sent");
    expect(calls).toHaveLength(1);

    const rows = await outboxRows(d.eventId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "sent", attempts: 1, provider_id: "em_123", last_error: null });
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toMatch(/^gift_ready\/[0-9a-f-]{36}$/);
    expect(JSON.parse(String(calls[0].init.body)).to).toEqual([rows[0].to_email]);
    expect((await listGiftRows(d.admin, d.eventId)).find((r) => r.giver.userId === g)!.emailStatus).toBe("sent");

    // Approving again or retrying never sends a second email.
    expect(await approveGift(d.admin, d.eventId, g)).toEqual({ ok: true, data: { emailStatus: "sent" } });
    expect(await retryGiftEmail(d.admin, d.eventId, g)).toEqual({ ok: true, data: { emailStatus: "sent" } });
    expect(calls).toHaveLength(1);
  });

  it("a provider failure keeps the approval, records the error and is retryable", async () => {
    useResend();
    let fail = true;
    const calls = stubFetch(() =>
      fail
        ? new Response(JSON.stringify({ statusCode: 500, name: "internal_server_error", message: "boom" }), { status: 500 })
        : okResponse(),
    );
    const d = await drawnEvent(3);
    const [g] = d.members;
    await markGiftReady(g, d.eventId, true);

    expect(await approveGift(d.admin, d.eventId, g)).toEqual({ ok: false, error: "email_failed" });
    let [row] = await outboxRows(d.eventId);
    expect(row).toMatchObject({ status: "failed", attempts: 1 });
    expect(row.last_error).toContain("HTTP 500");
    expect((await getIncomingGift(d.receiverOf.get(g)!, d.eventId))!.approved).toBe(true);
    expect((await listGiftRows(d.admin, d.eventId)).find((r) => r.giver.userId === g)!.emailStatus).toBe("failed");

    // A second approve does not resend a failed email; that is the retry button's job.
    expect(await approveGift(d.admin, d.eventId, g)).toEqual({ ok: false, error: "email_failed" });
    expect(calls).toHaveLength(1);

    expect(errorOf(await retryGiftEmail(d.members[1], d.eventId, g))).toBe("forbidden");
    fail = false;
    expect(await retryGiftEmail(d.admin, d.eventId, g)).toEqual({ ok: true, data: { emailStatus: "sent" } });
    [row] = await outboxRows(d.eventId);
    expect(row).toMatchObject({ status: "sent", attempts: 2, last_error: null, provider_id: "em_123" });
    expect(calls).toHaveLength(2);
    // Same idempotency key on the retry, so Resend never delivers twice.
    const keys = calls.map((c) => (c.init.headers as Record<string, string>)["Idempotency-Key"]);
    expect(keys[0]).toBe(keys[1]);
  });

  it("an email skipped for lack of a key is sent by a retry once the key exists", async () => {
    const d = await drawnEvent(3);
    const [g] = d.members;
    await markGiftReady(g, d.eventId, true);
    expect(await approveGift(d.admin, d.eventId, g)).toEqual({ ok: true, data: { emailStatus: "skipped_no_provider" } });
    expect(errorOf(await retryGiftEmail(d.admin, d.eventId, d.members[1]))).toBe("gift_not_ready");

    useResend();
    const calls = stubFetch(okResponse);
    expect(await retryGiftEmail(d.admin, d.eventId, g)).toEqual({ ok: true, data: { emailStatus: "sent" } });
    expect(calls).toHaveLength(1);
  });

  it("a recipient without an email address fails without a request, and a retry picks up a later address", async () => {
    useResend();
    const calls = stubFetch(okResponse);
    const d = await drawnEvent(3);
    const [g] = d.members;
    const receiver = d.receiverOf.get(g)!;
    await pool.query("update profiles set email = null where user_id = $1", [receiver]);
    await markGiftReady(g, d.eventId, true);

    expect(await approveGift(d.admin, d.eventId, g)).toEqual({ ok: false, error: "email_failed" });
    expect(calls).toHaveLength(0);
    const [row] = await outboxRows(d.eventId);
    expect(row).toMatchObject({ status: "failed", to_email: null, last_error: "recipient has no email address" });

    await pool.query("update profiles set email = 'later@example.com' where user_id = $1", [receiver]);
    expect(await retryGiftEmail(d.admin, d.eventId, g)).toEqual({ ok: true, data: { emailStatus: "sent" } });
    expect(JSON.parse(String(calls[0].init.body)).to).toEqual(["later@example.com"]);
  });

  it("the email links to the event page when the site address is configured and escapes the event name", async () => {
    process.env.APP_URL = "https://santa.example.ge/";
    const admin = await createTestAdmin();
    const members = await createTestUsers(3);
    const { eventId, joinCode } = await makeBareEvent(admin, { name: `<b>წვეულება</b> & "სხვა"`, pickupNote: null });
    for (const m of members) await joinEvent(m, joinCode);
    await runDraw(eventId, "manual", admin);
    await markGiftReady(members[0], eventId, true);
    await approveGift(admin, eventId, members[0]);
    const [row] = await outboxRows(eventId);
    expect(row.text).toContain(`https://santa.example.ge/events/${eventId}`);
    expect(row.html).toContain(`href="https://santa.example.ge/events/${eventId}"`);
    expect(row.html).not.toContain("<b>წვეულება</b>");
    expect(row.html).toContain("&lt;b&gt;წვეულება&lt;/b&gt; &amp; &quot;სხვა&quot;");
    expect(row.subject).toContain(`„<b>წვეულება</b> & "სხვა"“`);
  });
});
