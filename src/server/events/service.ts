import "server-only";
import type { PoolClient } from "pg";
import { pool, withTx } from "@/server/db";
import { runDraw } from "@/server/draw/run-draw";
import { getMyAssignment } from "@/server/draw/assignment";
import {
  FIELD_MESSAGES,
  generateJoinCode,
  isUuid,
  normalizeJoinCode,
  validateEventInput,
  type ValidEventInput,
} from "./validate";
import type {
  ActionResult,
  ErrorCode,
  EventDetail,
  EventInput,
  EventPreview,
  EventStatus,
  EventSummary,
  JoinResult,
  PersonRef,
  UUID,
} from "@/contracts";

// Rules (docs/design.md): every membership change and every settings change takes the
// event row lock (`select … for update`) in its own transaction and re-checks state after
// the lock, so joins, leaves, edits and the draw serialize per event. The cutoff is judged
// by the database clock only.

type Fail = { ok: false; error: ErrorCode; fieldErrors?: Record<string, string> };

function fail(error: ErrorCode, fieldErrors?: Record<string, string>): Fail {
  return fieldErrors ? { ok: false, error, fieldErrors } : { ok: false, error };
}

function ok<T>(data: T): { ok: true; data: T } {
  return { ok: true, data };
}

const OK_VOID: ActionResult = { ok: true, data: undefined };

interface LockedEvent {
  id: string;
  host_id: string;
  status: EventStatus;
  capacity: number;
  before_cutoff: boolean;
  member_count: number;
}

/**
 * Lock the event row (first statement), then read its state in a second statement.
 * Under READ COMMITTED the second statement gets a fresh snapshot taken after the lock
 * was granted, so counts include rows committed by the previous lock holder.
 */
async function lockEvent(c: PoolClient, by: "id" | "join_code", value: string): Promise<LockedEvent | null> {
  const locked = await c.query<{ id: string }>(
    by === "id"
      ? "select id from events where id = $1 for update"
      : "select id from events where join_code = $1 for update",
    [value],
  );
  if (locked.rowCount === 0) return null;
  const { rows } = await c.query<LockedEvent>(
    `select e.id, e.host_id, e.status, e.capacity,
            clock_timestamp() < e.draw_at as before_cutoff,
            (select count(*)::int from event_members m where m.event_id = e.id) as member_count
       from events e
      where e.id = $1`,
    [locked.rows[0].id],
  );
  return rows[0];
}

async function isMember(c: PoolClient, eventId: string, userId: string): Promise<boolean> {
  const r = await c.query("select 1 from event_members where event_id = $1 and user_id = $2", [eventId, userId]);
  return (r.rowCount ?? 0) > 0;
}

/** Draw-time-in-future (DB clock) and exchange-date checks shared by create and update. */
async function checkDates(c: PoolClient, v: ValidEventInput): Promise<Fail | null> {
  const { rows } = await c.query<{ future: boolean }>("select $1::timestamptz > clock_timestamp() as future", [
    v.drawAtIso,
  ]);
  if (!rows[0].future) return fail("draw_time_in_past", { drawAtLocal: FIELD_MESSAGES.drawTimeInPast });
  // Both are Tbilisi calendar dates in YYYY-MM-DD, so string order is date order.
  if (v.exchangeDate < v.drawDateTbilisi) {
    return fail("exchange_before_draw", { exchangeDate: FIELD_MESSAGES.exchangeBeforeDraw });
  }
  return null;
}

// ---------- create / update ----------

export async function createEvent(
  hostId: UUID,
  input: EventInput,
): Promise<ActionResult<{ eventId: UUID; joinCode: string }>> {
  const v = validateEventInput(input);
  if (!v.ok) return fail("validation", v.fieldErrors);
  if (!isUuid(hostId)) return fail("unauthenticated");
  const value = v.value;

  return withTx(async (c) => {
    const bad = await checkDates(c, value);
    if (bad) return bad;
    // Join codes are random; on the rare collision just draw another one.
    for (let attempt = 0; attempt < 20; attempt++) {
      const joinCode = generateJoinCode();
      const { rows } = await c.query<{ id: string }>(
        `insert into events (host_id, name, budget_gel, capacity, exchange_date, draw_at, join_code)
         values ($1, $2, $3, $4, $5, $6, $7)
         on conflict (join_code) do nothing
         returning id`,
        [hostId, value.name, value.budgetGel, value.capacity, value.exchangeDate, value.drawAtIso, joinCode],
      );
      if (rows.length === 1) {
        const eventId = rows[0].id;
        await c.query("insert into event_members (event_id, user_id) values ($1, $2)", [eventId, hostId]);
        return ok({ eventId, joinCode });
      }
    }
    throw new Error("could not allocate a unique join code");
  });
}

export async function updateEvent(hostId: UUID, eventId: UUID, input: EventInput): Promise<ActionResult> {
  const v = validateEventInput(input);
  if (!v.ok) return fail("validation", v.fieldErrors);
  if (!isUuid(eventId)) return fail("not_found");
  const value = v.value;

  return withTx(async (c) => {
    const ev = await lockEvent(c, "id", eventId);
    if (!ev) return fail("not_found");
    if (ev.host_id !== String(hostId).toLowerCase()) return fail("forbidden");
    if (ev.status !== "open") return fail("event_closed");
    // Once the cutoff has passed the participant list is frozen; the draw is due.
    if (!ev.before_cutoff) return fail("deadline_passed");
    const bad = await checkDates(c, value);
    if (bad) return bad;
    if (value.capacity < ev.member_count) {
      return fail("capacity_below_members", { capacity: FIELD_MESSAGES.capacityBelowMembers });
    }
    await c.query(
      `update events
          set name = $2, budget_gel = $3, capacity = $4, exchange_date = $5, draw_at = $6, updated_at = now()
        where id = $1`,
      [ev.id, value.name, value.budgetGel, value.capacity, value.exchangeDate, value.drawAtIso],
    );
    return OK_VOID;
  });
}

// ---------- joining / leaving ----------

export async function joinEvent(userId: UUID, joinCode: string): Promise<ActionResult<JoinResult>> {
  const code = normalizeJoinCode(joinCode);
  if (!code) return fail("not_found");
  if (!isUuid(userId)) return fail("unauthenticated");

  return withTx(async (c) => {
    const ev = await lockEvent(c, "join_code", code);
    if (!ev) return fail("not_found");
    // Re-opening an invite never takes a second seat, whatever the event state.
    if (await isMember(c, ev.id, userId)) return ok({ eventId: ev.id, alreadyMember: true });
    if (ev.status !== "open") return fail("event_closed");
    if (!ev.before_cutoff) return fail("deadline_passed");
    const removed = await c.query(
      "select 1 from event_removed_members where event_id = $1 and user_id = $2",
      [ev.id, userId],
    );
    if ((removed.rowCount ?? 0) > 0) return fail("forbidden");
    if (ev.member_count >= ev.capacity) return fail("event_full");
    const ins = await c.query(
      "insert into event_members (event_id, user_id) values ($1, $2) on conflict do nothing",
      [ev.id, userId],
    );
    return ok({ eventId: ev.id, alreadyMember: ins.rowCount === 0 });
  });
}

export async function leaveEvent(userId: UUID, eventId: UUID): Promise<ActionResult> {
  if (!isUuid(eventId) || !isUuid(userId)) return fail("not_found");
  return withTx(async (c) => {
    const ev = await lockEvent(c, "id", eventId);
    if (!ev) return fail("not_found");
    if (!(await isMember(c, ev.id, userId))) return fail("not_found");
    if (ev.host_id === userId.toLowerCase()) return fail("forbidden");
    if (ev.status !== "open") return fail("event_closed");
    if (!ev.before_cutoff) return fail("deadline_passed");
    await c.query("delete from event_members where event_id = $1 and user_id = $2", [ev.id, userId]);
    return OK_VOID;
  });
}

export async function removeMember(hostId: UUID, eventId: UUID, memberId: UUID): Promise<ActionResult> {
  if (!isUuid(eventId) || !isUuid(memberId)) return fail("not_found");
  return withTx(async (c) => {
    const ev = await lockEvent(c, "id", eventId);
    if (!ev) return fail("not_found");
    if (ev.host_id !== String(hostId).toLowerCase()) return fail("forbidden");
    if (memberId.toLowerCase() === ev.host_id) return fail("forbidden");
    if (ev.status !== "open") return fail("event_closed");
    if (!ev.before_cutoff) return fail("deadline_passed");
    const del = await c.query("delete from event_members where event_id = $1 and user_id = $2", [ev.id, memberId]);
    if (del.rowCount === 0) return fail("not_found");
    await c.query(
      "insert into event_removed_members (event_id, user_id) values ($1, $2) on conflict do nothing",
      [ev.id, memberId],
    );
    return OK_VOID;
  });
}

// ---------- reads ----------

export async function getEventPreview(joinCode: string): Promise<EventPreview | null> {
  const code = normalizeJoinCode(joinCode);
  if (!code) return null;
  const { rows } = await pool.query(
    `select e.id, e.name, p.display_name as host_name, e.budget_gel, e.capacity,
            (select count(*)::int from event_members m where m.event_id = e.id) as member_count,
            e.exchange_date, e.draw_at, e.status
       from events e
       join profiles p on p.user_id = e.host_id
      where e.join_code = $1`,
    [code],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    hostName: r.host_name,
    budgetGel: r.budget_gel,
    capacity: r.capacity,
    memberCount: r.member_count,
    exchangeDate: r.exchange_date,
    drawAt: toIso(r.draw_at),
    status: r.status,
  };
}

/** Runs a due draw on page load. Failures are logged (event id + SQLSTATE only) and the page still renders. */
async function lazyDraw(eventId: string): Promise<void> {
  try {
    await runDraw(eventId, "lazy");
  } catch (err) {
    console.error("[draw] lazy draw failed", { eventId, code: (err as { code?: string })?.code ?? "unknown" });
  }
}

async function myRecipient(userId: string, eventId: string, status: EventStatus): Promise<PersonRef | null> {
  if (status !== "drawn") return null;
  const mine = await getMyAssignment(userId, eventId);
  return mine ? mine.receiver : null;
}

export async function getEventForMember(userId: UUID, eventId: UUID): Promise<EventDetail | null> {
  if (!isUuid(userId) || !isUuid(eventId)) return null;

  const pre = await pool.query<{ status: EventStatus; due: boolean; is_member: boolean }>(
    `select e.status, e.draw_at <= now() as due,
            exists (select 1 from event_members m where m.event_id = e.id and m.user_id = $2) as is_member
       from events e
      where e.id = $1`,
    [eventId, userId],
  );
  const p = pre.rows[0];
  if (!p || !p.is_member) return null;
  if (p.status === "open" && p.due) await lazyDraw(eventId);

  const { rows } = await pool.query(
    `select e.id, e.name, e.budget_gel, e.capacity, e.exchange_date, e.draw_at, e.status, e.drawn_at,
            e.join_code, e.host_id, h.display_name as host_name
       from events e
       join profiles h on h.user_id = e.host_id
      where e.id = $1`,
    [eventId],
  );
  const e = rows[0];
  if (!e) return null;

  const mem = await pool.query<{ user_id: string; display_name: string; image: string | null }>(
    `select m.user_id, p.display_name, p.image
       from event_members m
       join profiles p on p.user_id = m.user_id
      where m.event_id = $1
      order by m.joined_at, p.display_name`,
    [eventId],
  );
  const me = userId.toLowerCase();
  if (!mem.rows.some((m) => m.user_id === me)) return null; // removed meanwhile

  const members: PersonRef[] = mem.rows.map((m) => ({
    userId: m.user_id,
    displayName: m.display_name,
    image: m.image,
  }));

  return {
    id: e.id,
    name: e.name,
    budgetGel: e.budget_gel,
    capacity: e.capacity,
    memberCount: members.length,
    exchangeDate: e.exchange_date,
    drawAt: toIso(e.draw_at),
    status: e.status,
    isHost: e.host_id === me,
    recipient: await myRecipient(me, e.id, e.status),
    hostId: e.host_id,
    hostName: e.host_name,
    joinCode: e.join_code,
    members,
    drawnAt: e.drawn_at ? toIso(e.drawn_at) : null,
  };
}

export async function listMyEvents(userId: UUID): Promise<EventSummary[]> {
  if (!isUuid(userId)) return [];
  const me = userId.toLowerCase();

  const due = await pool.query<{ id: string }>(
    `select e.id
       from events e
       join event_members m on m.event_id = e.id and m.user_id = $1
      where e.status = 'open' and e.draw_at <= now()`,
    [me],
  );
  for (const { id } of due.rows) await lazyDraw(id);

  const { rows } = await pool.query(
    `select e.id, e.name, e.budget_gel, e.capacity, e.exchange_date, e.draw_at, e.status,
            e.host_id = $1 as is_host,
            (select count(*)::int from event_members x where x.event_id = e.id) as member_count
       from events e
       join event_members m on m.event_id = e.id and m.user_id = $1
      order by e.draw_at desc, e.created_at desc`,
    [me],
  );

  return Promise.all(
    rows.map(
      async (r): Promise<EventSummary> => ({
        id: r.id,
        name: r.name,
        budgetGel: r.budget_gel,
        capacity: r.capacity,
        memberCount: r.member_count,
        exchangeDate: r.exchange_date,
        drawAt: toIso(r.draw_at),
        status: r.status,
        isHost: r.is_host,
        recipient: await myRecipient(me, r.id, r.status),
      }),
    ),
  );
}

function toIso(v: Date | string): string {
  return (v instanceof Date ? v : new Date(v)).toISOString();
}
