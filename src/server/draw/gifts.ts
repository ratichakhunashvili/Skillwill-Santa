import "server-only";
import type { PoolClient } from "pg";
import { pool, withTx } from "@/server/db";
import { isUuid } from "@/server/events/validate";
import { isAdmin } from "@/server/auth/admin";
import { deliverEmail, enqueueEmail, outboxStatus, toEmailStatus } from "@/server/email/outbox";
import { giftReadyEmail } from "@/server/email/templates";
import type {
  ActionResult,
  AdminGiftRow,
  AvatarSlug,
  EmailStatus,
  ErrorCode,
  GiftStatus,
  IncomingGift,
  UUID,
} from "@/contracts";

// Gift flow (docs/design.md, v2): the Santa marks the gift ready (undo allowed until approved), an admin approves
// it, and the approval queues exactly one "your gift is ready" email to the recipient in the same transaction.
// Keyed by the secret pairing, so it lives under src/server/draw/. Logs carry event and outbox ids only.

type Fail = { ok: false; error: ErrorCode };
const fail = (error: ErrorCode): Fail => ({ ok: false, error });

async function hasAssignment(c: PoolClient, eventId: string, giverId: string): Promise<boolean> {
  const r = await c.query("select 1 from assignments where event_id = $1 and giver_id = $2", [eventId, giverId]);
  return (r.rowCount ?? 0) > 0;
}

// ---------- Santa ----------

/** The giver's own "gift is ready" switch. Only after the draw, only for the giver's own gift. */
export async function markGiftReady(
  giverId: UUID,
  eventId: UUID,
  ready: boolean,
): Promise<ActionResult<{ giftStatus: GiftStatus }>> {
  if (!isUuid(giverId) || !isUuid(eventId)) return fail("not_found");
  if (typeof ready !== "boolean") return fail("validation");
  const me = giverId.toLowerCase();

  return withTx(async (c): Promise<ActionResult<{ giftStatus: GiftStatus }>> => {
    const ev = await c.query<{ status: string; is_member: boolean }>(
      `select e.status,
              exists (select 1 from event_members m where m.event_id = e.id and m.user_id = $2) as is_member
         from events e
        where e.id = $1`,
      [eventId, me],
    );
    const e = ev.rows[0];
    if (!e || !e.is_member) return fail("not_found");
    if (e.status === "open") return fail("not_drawn_yet");
    if (e.status !== "drawn") return fail("event_closed");
    if (!(await hasAssignment(c, eventId, me))) return fail("not_found");

    await c.query("insert into gifts (event_id, giver_id) values ($1, $2) on conflict do nothing", [eventId, me]);
    const { rows } = await c.query<{ status: GiftStatus }>(
      "select status from gifts where event_id = $1 and giver_id = $2 for update",
      [eventId, me],
    );
    const current = rows[0].status;
    if (current === "approved") return ready ? { ok: true, data: { giftStatus: "approved" } } : fail("gift_already_approved");

    const next: GiftStatus = ready ? "ready" : "not_ready";
    if (current !== next) {
      await c.query(
        `update gifts
            set status = $3, ready_at = case when $3 = 'ready' then now() else null end, updated_at = now()
          where event_id = $1 and giver_id = $2`,
        [eventId, me, next],
      );
    }
    return { ok: true, data: { giftStatus: next } };
  });
}

// ---------- Recipient ----------

/**
 * What the recipient may know about the gift coming to them: only whether it is approved (ready to collect).
 * "ready" (not yet approved) is reported as not approved; the Santa is never revealed.
 * Null when the user is not a receiver in this (drawn) event.
 */
export async function getIncomingGift(receiverId: UUID, eventId: UUID): Promise<IncomingGift | null> {
  if (!isUuid(receiverId) || !isUuid(eventId)) return null;
  const { rows } = await pool.query<{ status: GiftStatus | null; approved_at: Date | null }>(
    `select g.status, g.approved_at
       from assignments a
       left join gifts g on g.event_id = a.event_id and g.giver_id = a.giver_id
      where a.event_id = $1 and a.receiver_id = $2`,
    [eventId, receiverId],
  );
  const r = rows[0];
  if (!r) return null;
  const approved = r.status === "approved";
  return { eventId, approved, approvedAt: approved && r.approved_at ? r.approved_at.toISOString() : null };
}

// ---------- Admin ----------

/** Admin dashboard rows (real names, emails and the pairing). Non-admins get an empty list. */
export async function listGiftRows(adminId: UUID, eventId?: UUID): Promise<AdminGiftRow[]> {
  if (!(await isAdmin(adminId))) return [];
  if (eventId !== undefined && !isUuid(eventId)) return [];
  const { rows } = await pool.query<{
    event_id: string;
    event_name: string;
    giver_id: string;
    giver_alias: string;
    giver_avatar: AvatarSlug;
    giver_name: string;
    giver_email: string | null;
    receiver_id: string;
    receiver_alias: string;
    receiver_avatar: AvatarSlug;
    receiver_name: string;
    receiver_email: string | null;
    status: GiftStatus | null;
    ready_at: Date | null;
    approved_at: Date | null;
    email_status: string | null;
    email_error: string | null;
  }>(
    `select a.event_id, e.name as event_name,
            a.giver_id, gp.alias as giver_alias, gp.avatar as giver_avatar,
            gp.display_name as giver_name, gp.email as giver_email,
            a.receiver_id, rp.alias as receiver_alias, rp.avatar as receiver_avatar,
            rp.display_name as receiver_name, rp.email as receiver_email,
            g.status, g.ready_at, g.approved_at, o.status as email_status, o.last_error as email_error
       from assignments a
       join events e on e.id = a.event_id
       join profiles gp on gp.user_id = a.giver_id
       join profiles rp on rp.user_id = a.receiver_id
       left join gifts g on g.event_id = a.event_id and g.giver_id = a.giver_id
       left join email_outbox o on o.kind = 'gift_ready' and o.event_id = a.event_id and o.giver_id = a.giver_id
      where ($1::uuid is null or a.event_id = $1::uuid)
      order by e.drawn_at desc nulls last, e.name, e.id, gp.display_name, a.giver_id`,
    [eventId ?? null],
  );
  return rows.map((r) => ({
    eventId: r.event_id,
    eventName: r.event_name,
    giver: {
      userId: r.giver_id,
      alias: r.giver_alias,
      avatar: r.giver_avatar,
      realName: r.giver_name,
      email: r.giver_email ?? "",
    },
    recipient: {
      userId: r.receiver_id,
      alias: r.receiver_alias,
      avatar: r.receiver_avatar,
      realName: r.receiver_name,
      email: r.receiver_email ?? "",
    },
    status: r.status ?? "not_ready",
    readyAt: r.ready_at ? r.ready_at.toISOString() : null,
    approvedAt: r.approved_at ? r.approved_at.toISOString() : null,
    emailStatus: toEmailStatus(r.email_status),
    emailError: r.email_error,
  }));
}

/** Site address for links in emails: APP_URL, else Vercel's production domain, else no link. */
function eventUrl(eventId: string): string | null {
  const explicit = process.env.APP_URL?.trim().replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const base = explicit || (vercel ? `https://${vercel}` : "");
  return /^https?:\/\/[^/\s]+/i.test(base) ? `${base}/events/${eventId}` : null;
}

/** Renders the recipient's "gift is ready" email and queues it (idempotent per gift) inside `c`'s transaction. */
async function renderGiftReady(c: PoolClient, eventId: string, giverId: string) {
  const { rows } = await c.query<{ event_name: string; pickup_note: string | null; name: string; email: string | null }>(
    `select e.name as event_name, e.pickup_note, rp.display_name as name, rp.email
       from assignments a
       join events e on e.id = a.event_id
       join profiles rp on rp.user_id = a.receiver_id
      where a.event_id = $1 and a.giver_id = $2`,
    [eventId, giverId],
  );
  const r = rows[0];
  const mail = giftReadyEmail({
    recipientName: r.name,
    eventName: r.event_name,
    pickupNote: r.pickup_note,
    eventUrl: eventUrl(eventId),
  });
  return { to: r.email, ...mail };
}

async function queueGiftReadyEmail(c: PoolClient, eventId: string, giverId: string): Promise<string> {
  const mail = await renderGiftReady(c, eventId, giverId);
  return enqueueEmail(c, { kind: "gift_ready", eventId, giverId, ...mail });
}

type ApproveStep = Fail | { ok: true; outboxId: string; newlyApproved: boolean };

/**
 * Approves a gift the Santa marked ready and emails the recipient once.
 * In one transaction holding the gift row lock: ready -> approved, and the outbox row is queued. After commit the
 * email is sent. Approving an approved gift again changes nothing and sends nothing new.
 * Result: ok with the email status ("sent", "skipped_no_provider", or "queued" while another request sends it);
 * "email_failed" when the approval is saved but the email could not be sent (retry with retryGiftEmail).
 */
export async function approveGift(
  adminId: UUID,
  eventId: UUID,
  giverId: UUID,
): Promise<ActionResult<{ emailStatus: EmailStatus }>> {
  if (!isUuid(adminId)) return fail("forbidden");
  if (!isUuid(eventId) || !isUuid(giverId)) return fail("not_found");
  const ev = eventId.toLowerCase();
  const giver = giverId.toLowerCase();

  const step = await withTx(async (c): Promise<ApproveStep> => {
    if (!(await isAdmin(adminId, c))) return fail("forbidden");
    const g = await c.query<{ status: GiftStatus }>(
      "select status from gifts where event_id = $1 and giver_id = $2 for update",
      [ev, giver],
    );
    const status = g.rows[0]?.status;
    if (!status || status === "not_ready") {
      return fail(status || (await hasAssignment(c, ev, giver)) ? "gift_not_ready" : "not_found");
    }
    if (status === "approved") {
      return { ok: true, outboxId: await queueGiftReadyEmail(c, ev, giver), newlyApproved: false };
    }
    await c.query(
      `update gifts set status = 'approved', approved_at = now(), approved_by = $3, updated_at = now()
        where event_id = $1 and giver_id = $2`,
      [ev, giver, adminId],
    );
    return { ok: true, outboxId: await queueGiftReadyEmail(c, ev, giver), newlyApproved: true };
  });
  if (!step.ok) return step;

  // Only a never-tried row is sent here; failed/skipped rows are resent through retryGiftEmail.
  const emailStatus = await deliverEmail(step.outboxId, "first");
  if (step.newlyApproved) console.info("[gifts] approved", { eventId: ev, outboxId: step.outboxId, emailStatus });
  return emailStatus === "failed" ? fail("email_failed") : { ok: true, data: { emailStatus } };
}

/** Sends the approved gift's email again after a failure (or once a provider is configured). Never sends twice. */
export async function retryGiftEmail(
  adminId: UUID,
  eventId: UUID,
  giverId: UUID,
): Promise<ActionResult<{ emailStatus: EmailStatus }>> {
  if (!isUuid(adminId)) return fail("forbidden");
  if (!isUuid(eventId) || !isUuid(giverId)) return fail("not_found");
  const ev = eventId.toLowerCase();
  const giver = giverId.toLowerCase();

  const step = await withTx(async (c): Promise<Fail | { ok: true; outboxId: string }> => {
    if (!(await isAdmin(adminId, c))) return fail("forbidden");
    const g = await c.query<{ status: GiftStatus }>(
      "select status from gifts where event_id = $1 and giver_id = $2 for update",
      [ev, giver],
    );
    const status = g.rows[0]?.status;
    if (status !== "approved") {
      return fail(status || (await hasAssignment(c, ev, giver)) ? "gift_not_ready" : "not_found");
    }
    const outboxId = await queueGiftReadyEmail(c, ev, giver);
    // An email that never reached a provider (no provider configured) is re-rendered, so a pickup note the admin
    // added after approving is included. Anything that may have reached the provider keeps its content (same
    // idempotency key). Only a missing address is filled in from the profile.
    const fresh = await renderGiftReady(c, ev, giver);
    await c.query(
      `update email_outbox set subject = $2, text = $3, html = $4, updated_at = now()
        where id = $1 and status = 'skipped_no_provider'`,
      [outboxId, fresh.subject, fresh.text, fresh.html],
    );
    await c.query(
      `update email_outbox o
          set to_email = p.email, updated_at = now()
         from assignments a
         join profiles p on p.user_id = a.receiver_id
        where o.id = $1 and o.to_email is null and o.status <> 'sent'
          and a.event_id = o.event_id and a.giver_id = o.giver_id`,
      [outboxId],
    );
    return { ok: true, outboxId };
  });
  if (!step.ok) return step;

  const current = await outboxStatus(step.outboxId);
  if (current === "sent") return { ok: true, data: { emailStatus: "sent" } };
  const emailStatus = await deliverEmail(step.outboxId, "retry");
  console.info("[gifts] email retry", { eventId: ev, outboxId: step.outboxId, emailStatus });
  return emailStatus === "failed" ? fail("email_failed") : { ok: true, data: { emailStatus } };
}
