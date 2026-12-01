import "server-only";
import type { PoolClient } from "pg";
import { pool } from "@/server/db";
import type { EmailStatus, UUID } from "@/contracts";
import type { RenderedEmail } from "./templates";
import { sendViaResend } from "./resend";

// Email outbox: every message is written to email_outbox (in the caller's transaction) before anything is sent,
// then delivered after commit. Delivery first *claims* the row (queued/failed -> sending) in one statement, so two
// callers can never send the same row; Resend's idempotency key (one per row) covers a lost response on retry.
// Configuration is read at call time: RESEND_API_KEY (no key -> "skipped_no_provider") and EMAIL_FROM.
// Logs carry the outbox id, status and HTTP status only — never addresses, names or error text.

export type EmailKind = "gift_ready";

type DbStatus = "queued" | "sending" | "sent" | "failed" | "skipped_no_provider";

/** A claim older than this is treated as abandoned (process died mid-send) and may be retried. */
const STALE_CLAIM = "2 minutes";

export interface QueuedEmail extends RenderedEmail {
  kind: EmailKind;
  eventId: UUID;
  giverId: UUID;
  to: string | null;
}

/** API-facing status: an in-flight send still shows as "queued". */
export function toEmailStatus(status: string | null | undefined): EmailStatus {
  switch (status) {
    case "queued":
    case "sending":
      return "queued";
    case "sent":
    case "failed":
    case "skipped_no_provider":
      return status;
    default:
      return "none";
  }
}

/**
 * Inserts the message unless one already exists for (kind, event, giver); returns the row id either way.
 * Must run inside the transaction that makes the message necessary (e.g. the approval).
 */
export async function enqueueEmail(c: PoolClient, m: QueuedEmail): Promise<string> {
  const ins = await c.query<{ id: string }>(
    `insert into email_outbox (kind, event_id, giver_id, to_email, subject, text, html)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict on constraint email_outbox_one_per_gift do nothing
     returning id`,
    [m.kind, m.eventId, m.giverId, m.to, m.subject, m.text, m.html],
  );
  if (ins.rows[0]) return ins.rows[0].id;
  const existing = await c.query<{ id: string }>(
    "select id from email_outbox where kind = $1 and event_id = $2 and giver_id = $3",
    [m.kind, m.eventId, m.giverId],
  );
  return existing.rows[0].id;
}

export async function outboxStatus(id: string): Promise<EmailStatus> {
  const { rows } = await pool.query<{ status: DbStatus }>("select status from email_outbox where id = $1", [id]);
  return toEmailStatus(rows[0]?.status);
}

/**
 * Sends one outbox row. `mode: "first"` (right after it was queued) only takes a never-tried row; `mode: "retry"`
 * also takes failed / skipped rows and abandoned claims. A row someone else is sending, or that was already
 * sent, is left alone and its current status returned. Never throws.
 */
export async function deliverEmail(id: string, mode: "first" | "retry" = "first"): Promise<EmailStatus> {
  try {
    const takeable =
      mode === "first"
        ? "status = 'queued'"
        : `(status in ('queued', 'failed', 'skipped_no_provider')
            or (status = 'sending' and claimed_at < now() - interval '${STALE_CLAIM}'))`;

    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      const skipped = await pool.query(
        `update email_outbox set status = 'skipped_no_provider', last_error = null, updated_at = now()
          where id = $1 and ${takeable}`,
        [id],
      );
      if ((skipped.rowCount ?? 0) === 0) return outboxStatus(id);
      console.info("[email] skipped (no provider configured)", { outboxId: id });
      return "skipped_no_provider";
    }

    const claim = await pool.query<{ kind: string; to_email: string | null; subject: string; text: string; html: string }>(
      `update email_outbox
          set status = 'sending', attempts = attempts + 1, claimed_at = now(), updated_at = now()
        where id = $1 and ${takeable}
        returning kind, to_email, subject, text, html`,
      [id],
    );
    const m = claim.rows[0];
    if (!m) return outboxStatus(id);

    const from = process.env.EMAIL_FROM?.trim();
    const result = !from
      ? ({ ok: false, error: "EMAIL_FROM is not configured", httpStatus: null } as const)
      : !m.to_email
        ? ({ ok: false, error: "recipient has no email address", httpStatus: null } as const)
        : await sendViaResend(apiKey, {
            from,
            to: m.to_email,
            subject: m.subject,
            text: m.text,
            html: m.html,
            idempotencyKey: `${m.kind}/${id}`,
          });

    if (result.ok) {
      await pool.query(
        `update email_outbox
            set status = 'sent', provider_id = $2, sent_at = now(), last_error = null, updated_at = now()
          where id = $1`,
        [id, result.providerId],
      );
      console.info("[email] sent", { outboxId: id });
      return "sent";
    }
    await pool.query(
      "update email_outbox set status = 'failed', last_error = $2, updated_at = now() where id = $1",
      [id, result.error],
    );
    console.warn("[email] failed", { outboxId: id, httpStatus: result.httpStatus });
    return "failed";
  } catch (err) {
    // A database error after the claim leaves the row 'sending'; it becomes retryable once the claim is stale.
    console.error("[email] delivery error", { outboxId: id, code: (err as { code?: string })?.code ?? "unknown" });
    return "failed";
  }
}
