import "server-only";
import type { PoolClient } from "pg";
import { pool, withTx } from "@/server/db";
import { isUuid } from "@/server/events/validate";
import { isAdmin } from "@/server/auth/admin";
import { MIN_PARTICIPANTS, type DrawOutcome, type DrawTrigger, type UUID } from "@/contracts";
import { derange } from "./derange";

// The single draw routine used by every trigger (manual button, schedule, lazy page load).
// Everything happens in one transaction that holds the event row lock, so concurrent
// triggers serialize and only the first one can write assignments.
// Logs carry event ids and counts only — never who gives to whom.

export async function runDraw(eventId: UUID, trigger: DrawTrigger, actorUserId?: UUID): Promise<DrawOutcome> {
  if (!isUuid(eventId)) return { outcome: "not_found" };
  const result = await withTx((c) => drawLocked(c, eventId.toLowerCase(), trigger, actorUserId));
  if (result.outcome === "drawn" || result.outcome === "cancelled_too_few") {
    console.info("[draw]", { eventId, trigger, outcome: result.outcome, participantCount: result.participantCount });
  }
  return result;
}

async function drawLocked(
  c: PoolClient,
  eventId: string,
  trigger: DrawTrigger,
  actorUserId: UUID | undefined,
): Promise<DrawOutcome> {
  // 1. Lock the event row. Kept as its own statement: under READ COMMITTED every later
  //    statement takes a fresh snapshot, so it sees whatever the previous lock holder committed.
  const locked = await c.query("select id from events where id = $1 for update", [eventId]);
  if (locked.rowCount === 0) return { outcome: "not_found" };

  // "Draw now" is for admins only (any admin, not just the host), whatever the event state.
  if (trigger === "manual" && !(await isAdmin(actorUserId, c))) return { outcome: "forbidden" };

  // 2. Re-read state under the lock. The database clock is the only time authority;
  //    clock_timestamp() is read after the lock wait, not at transaction start.
  const { rows } = await c.query<{ status: string; due: boolean }>(
    "select status, clock_timestamp() >= draw_at as due from events where id = $1",
    [eventId],
  );
  const ev = rows[0];
  if (ev.status === "drawn") return { outcome: "already_drawn" };
  if (ev.status === "cancelled_too_few") return { outcome: "already_cancelled" };

  if (trigger !== "manual" && !ev.due) return { outcome: "not_due" };

  // 3. Participants = members right now (joins after the cutoff are impossible, and
  //    leave/remove/join all take this same row lock).
  const members = await c.query<{ user_id: string }>(
    "select user_id from event_members where event_id = $1 order by joined_at, user_id",
    [eventId],
  );
  const ids = members.rows.map((r) => r.user_id);
  const n = ids.length;

  if (n < MIN_PARTICIPANTS) {
    if (trigger === "manual") return { outcome: "too_few", participantCount: n };
    await c.query(
      "update events set status = 'cancelled_too_few', closed_at = now(), updated_at = now() where id = $1",
      [eventId],
    );
    return { outcome: "cancelled_too_few", participantCount: n };
  }

  // 4. Uniform random derangement; insert every pair in one statement, then close the event.
  const perm = derange(n);
  const receivers = perm.map((j) => ids[j]);
  await c.query(
    `insert into assignments (event_id, giver_id, receiver_id)
     select $1, t.giver, t.receiver from unnest($2::uuid[], $3::uuid[]) as t(giver, receiver)`,
    [eventId, ids, receivers],
  );
  await c.query(
    "update events set status = 'drawn', drawn_at = now(), closed_at = now(), updated_at = now() where id = $1",
    [eventId],
  );
  return { outcome: "drawn", participantCount: n };
}

const DUE_BATCH_LIMIT = 500;

/**
 * Called by the schedule. Processes each open event whose cutoff has passed, one transaction
 * per event (runDraw re-checks everything under the row lock, so overlapping runs, retries and
 * a simultaneous manual/lazy draw are harmless). Returns counts only.
 */
export async function runDueDraws(): Promise<{ processed: number; drawn: number; cancelled: number; failed: number }> {
  const { rows } = await pool.query<{ id: string }>(
    "select id from events where status = 'open' and draw_at <= now() order by draw_at limit $1",
    [DUE_BATCH_LIMIT],
  );
  let processed = 0;
  let drawn = 0;
  let cancelled = 0;
  let failed = 0;
  for (const { id } of rows) {
    try {
      const out = await runDraw(id, "scheduled");
      processed++;
      if (out.outcome === "drawn") drawn++;
      else if (out.outcome === "cancelled_too_few") cancelled++;
    } catch (err) {
      failed++;
      // pg error detail can contain row keys, so log the event id and SQLSTATE only.
      console.error("[draw] scheduled draw failed", { eventId: id, code: (err as { code?: string })?.code ?? "unknown" });
    }
  }
  const counts = { processed, drawn, cancelled, failed };
  if (rows.length > 0) console.info("[draw] due run", counts);
  return counts;
}
