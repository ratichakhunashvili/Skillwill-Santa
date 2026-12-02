import "server-only";
import type { PoolClient } from "pg";
import { pool, withTx } from "@/server/db";
import { runDraw } from "@/server/draw/run-draw";
import { forgetNextDue } from "@/server/draw/next-due";
import { getMyRecipient, getMyRecipients } from "@/server/draw/assignment";
import { isAdmin } from "@/server/auth/admin";
import {
  FIELD_MESSAGES,
  MAX_PICKUP_NOTE_LENGTH,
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
import { EVENT_MEMBERS_PAGE, EVENT_MEMBERS_PREVIEW } from "@/contracts";

// Rules (docs/design.md, v1 + v2): every membership change and every settings change takes the
// event row lock (`select … for update`) in its own transaction and re-checks state after
// the lock, so joins, leaves, edits and the draw serialize per event. The cutoff is judged
// by the database clock only. Creating, editing, drawing and removing members are admin-only
// (any admin, checked against the admins table inside the transaction).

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

// ---------- create / update (admins only) ----------

/** The creating admin becomes the host but does not take a seat; admins join through the invite like anyone. */
/** Admin-only: creates an event (the admin hosts it but is not auto-joined). */
export async function createEvent(
  adminId: UUID,
  input: EventInput,
): Promise<ActionResult<{ eventId: UUID; joinCode: string }>> {
  const res = await createEventTx(adminId, input);
  if (res.ok) await forgetNextDue();
  return res;
}

/** Admin-only: edits an open event before its cutoff. */
export async function updateEvent(adminId: UUID, eventId: UUID, input: EventInput): Promise<ActionResult> {
  const res = await updateEventTx(adminId, eventId, input);
  if (res.ok) await forgetNextDue();
  return res;
}

async function createEventTx(
  adminId: UUID,
  input: EventInput,
): Promise<ActionResult<{ eventId: UUID; joinCode: string }>> {
  if (!isUuid(adminId)) return fail("unauthenticated");
  const v = validateEventInput(input);

  return withTx(async (c) => {
    if (!(await isAdmin(adminId, c))) return fail("forbidden");
    if (!v.ok) return fail("validation", v.fieldErrors);
    const value = v.value;
    const bad = await checkDates(c, value);
    if (bad) return bad;
    // Join codes are random; on the rare collision just draw another one.
    for (let attempt = 0; attempt < 20; attempt++) {
      const joinCode = generateJoinCode();
      const { rows } = await c.query<{ id: string }>(
        `insert into events (host_id, name, budget_gel, capacity, exchange_date, draw_at, join_code, pickup_note)
         values ($1, $2, $3, $4, $5, $6, $7, $8)
         on conflict (join_code) do nothing
         returning id`,
        [
          adminId,
          value.name,
          value.budgetGel,
          value.capacity,
          value.exchangeDate,
          value.drawAtIso,
          joinCode,
          value.pickupNote ?? null,
        ],
      );
      if (rows.length === 1) return ok({ eventId: rows[0].id, joinCode });
    }
    throw new Error("could not allocate a unique join code");
  });
}

/** Settings change while the event is open and before the cutoff. A missing pickupNote keeps the stored note. */
/**
 * Admin-only: change where approved gifts are collected, in any event state (it is often only known on exchange day).
 * Emails already sent are not changed; held ones are re-rendered on retry.
 */
export async function updatePickupNote(adminId: UUID, eventId: UUID, note: string | null): Promise<ActionResult> {
  if (!isUuid(adminId)) return fail("unauthenticated");
  if (!isUuid(eventId)) return fail("not_found");
  const clean = typeof note === "string" ? note.trim() : "";
  if ([...clean].length > MAX_PICKUP_NOTE_LENGTH) return fail("validation", { pickupNote: FIELD_MESSAGES.pickupNote });
  return withTx(async (c) => {
    if (!(await isAdmin(adminId, c))) return fail("forbidden");
    const r = await c.query("update events set pickup_note = $2, updated_at = now() where id = $1", [eventId, clean || null]);
    return r.rowCount === 0 ? fail("not_found") : OK_VOID;
  });
}

async function updateEventTx(adminId: UUID, eventId: UUID, input: EventInput): Promise<ActionResult> {
  if (!isUuid(adminId)) return fail("unauthenticated");
  if (!(await isAdmin(adminId))) return fail("forbidden");
  const v = validateEventInput(input);
  if (!v.ok) return fail("validation", v.fieldErrors);
  if (!isUuid(eventId)) return fail("not_found");
  const value = v.value;

  return withTx(async (c) => {
    const ev = await lockEvent(c, "id", eventId);
    if (!ev) return fail("not_found");
    if (!(await isAdmin(adminId, c))) return fail("forbidden");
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
          set name = $2, budget_gel = $3, capacity = $4, exchange_date = $5, draw_at = $6,
              pickup_note = case when $7::boolean then $8::text else pickup_note end,
              updated_at = now()
        where id = $1`,
      [
        ev.id,
        value.name,
        value.budgetGel,
        value.capacity,
        value.exchangeDate,
        value.drawAtIso,
        value.pickupNote !== undefined,
        value.pickupNote ?? null,
      ],
    );
    return OK_VOID;
  });
}

// ---------- joining / leaving ----------

export async function joinEvent(userId: UUID, joinCode: string): Promise<ActionResult<JoinResult>> {
  const code = normalizeJoinCode(joinCode);
  if (!code) return fail("not_found");
  if (!isUuid(userId)) return fail("unauthenticated");

  // One round trip: join_event() (migration 0202) locks the event row, checks membership, state, the DB-clock
  // cutoff, removal and capacity, and inserts — so the lock is held for about a millisecond even in a QR rush.
  // Re-opening an invite never takes a second seat, whatever the event state.
  const { rows } = await pool.query<{ result: string; event_id: string | null; already_member: boolean }>(
    "select result, event_id, already_member from join_event($1, $2)",
    [code, userId],
  );
  const r = rows[0];
  if (!r || !r.event_id) return fail("not_found");
  switch (r.result) {
    case "ok":
      return ok({ eventId: r.event_id, alreadyMember: r.already_member });
    case "event_closed":
    case "deadline_passed":
    case "forbidden":
    case "event_full":
    case "not_found":
      return fail(r.result);
    default:
      throw new Error("join_event returned an unexpected result");
  }
}

/** Any member may leave while the event is open (the admin host joined voluntarily, so may leave too). */
export async function leaveEvent(userId: UUID, eventId: UUID): Promise<ActionResult> {
  if (!isUuid(eventId) || !isUuid(userId)) return fail("not_found");
  return withTx(async (c) => {
    const ev = await lockEvent(c, "id", eventId);
    if (!ev) return fail("not_found");
    if (!(await isMember(c, ev.id, userId))) return fail("not_found");
    if (ev.status !== "open") return fail("event_closed");
    if (!ev.before_cutoff) return fail("deadline_passed");
    await c.query("delete from event_members where event_id = $1 and user_id = $2", [ev.id, userId]);
    return OK_VOID;
  });
}

/** Admin removes a member while open. Removal is final (no rejoin). Admins leave instead of removing themselves. */
export async function removeMember(adminId: UUID, eventId: UUID, memberId: UUID): Promise<ActionResult> {
  if (!isUuid(adminId)) return fail("unauthenticated");
  if (!(await isAdmin(adminId))) return fail("forbidden");
  if (!isUuid(eventId) || !isUuid(memberId)) return fail("not_found");
  return withTx(async (c) => {
    const ev = await lockEvent(c, "id", eventId);
    if (!ev) return fail("not_found");
    if (!(await isAdmin(adminId, c))) return fail("forbidden");
    if (memberId.toLowerCase() === adminId.toLowerCase()) return fail("forbidden");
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
    `select e.id, e.name, e.budget_gel, e.capacity,
            (select count(*)::int from event_members m where m.event_id = e.id) as member_count,
            e.exchange_date, e.draw_at, e.status
       from events e
      where e.join_code = $1`,
    [code],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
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

/**
 * The event page for a member or any admin; null for everyone else. Runs a due draw first.
 * Members are shown by generated name + icon only. `recipient` is the viewer's own recipient (members only).
 */
export async function getEventForViewer(userId: UUID, eventId: UUID): Promise<EventDetail | null> {
  if (!isUuid(userId) || !isUuid(eventId)) return null;
  const me = userId.toLowerCase();

  // One query for the event, the viewer's membership and the admin flag.
  const readEvent = () =>
    pool.query(
      `select e.id, e.name, e.budget_gel, e.capacity, e.exchange_date, e.draw_at, e.status, e.drawn_at,
              e.join_code, e.host_id, e.pickup_note, e.draw_at <= now() as due,
              exists (select 1 from event_members m where m.event_id = e.id and m.user_id = $2) as is_member,
              exists (select 1 from admins a where a.user_id = $2) as is_admin,
              (select count(*)::int from event_members m where m.event_id = e.id) as member_count
         from events e
        where e.id = $1`,
      [eventId, me],
    );
  let e = (await readEvent()).rows[0];
  if (!e || (!e.is_member && !e.is_admin)) return null;
  if (e.status === "open" && e.due) {
    await lazyDraw(eventId);
    e = (await readEvent()).rows[0]; // the status may have changed
    if (!e || (!e.is_member && !e.is_admin)) return null;
  }

  // Independent reads run together: the first page of the member list and (for a drawn event) the viewer's own
  // recipient. A 2,500-member event would otherwise ship ~3 MB of names with every page view.
  const [first, recipient] = await Promise.all([
    memberPage(eventId, 0, EVENT_MEMBERS_PREVIEW),
    e.is_member && e.status === "drawn" ? getMyRecipient(me, e.id) : Promise.resolve(null),
  ]);
  const member: boolean = e.is_member;
  const members = first;

  return {
    id: e.id,
    name: e.name,
    budgetGel: e.budget_gel,
    capacity: e.capacity,
    memberCount: e.member_count,
    exchangeDate: e.exchange_date,
    drawAt: toIso(e.draw_at),
    status: e.status,
    isHost: e.host_id === me,
    isMember: member,
    recipient: member && e.status === "drawn" ? recipient : null,
    joinCode: e.join_code,
    pickupNote: e.pickup_note,
    members,
    drawnAt: e.drawn_at ? toIso(e.drawn_at) : null,
  };
}

/** One slice of an event's members, alphabetical by generated name (never join order: position could be matched to who scanned the QR when). */
async function memberPage(eventId: string, offset: number, limit: number): Promise<PersonRef[]> {
  const { rows } = await pool.query<{ user_id: string; alias: string; avatar: PersonRef["avatar"] }>(
    `select m.user_id, p.alias, p.avatar
       from event_members m
       join profiles p on p.user_id = m.user_id
      where m.event_id = $1
      order by p.alias, m.user_id
      offset $2 limit $3`,
    [eventId, offset, limit],
  );
  return rows.map((m) => ({ userId: m.user_id, alias: m.alias, avatar: m.avatar }));
}

/**
 * "Show more" on the event page: the next EVENT_MEMBERS_PAGE members after `offset`, for a member or an admin;
 * null for everyone else (same visibility rule as getEventForViewer).
 */
export async function listEventMembers(userId: UUID, eventId: UUID, offset: number): Promise<PersonRef[] | null> {
  if (!isUuid(userId) || !isUuid(eventId)) return null;
  if (!Number.isInteger(offset) || offset < 0 || offset > 1_000_000) return null;
  const me = userId.toLowerCase();
  const { rows } = await pool.query<{ ok: boolean }>(
    `select (exists (select 1 from event_members m where m.event_id = $1 and m.user_id = $2)
            or exists (select 1 from admins a where a.user_id = $2)) as ok
       from events e where e.id = $1`,
    [eventId.toLowerCase(), me],
  );
  if (!rows[0]?.ok) return null;
  return memberPage(eventId.toLowerCase(), offset, EVENT_MEMBERS_PAGE);
}

const LAZY_DRAW_LIMIT = 50;

/** Admins: every event. Everyone else: the events they joined. Runs due draws first. */
export async function listMyEvents(userId: UUID, opts: { isAdmin?: boolean } = {}): Promise<EventSummary[]> {
  if (!isUuid(userId)) return [];
  const me = userId.toLowerCase();
  // The session already knows whether the viewer is an admin; ask the database only when the caller does not.
  const admin = opts.isAdmin ?? (await isAdmin(me));
  const visible = admin ? "true" : "exists (select 1 from event_members v where v.event_id = e.id and v.user_id = $1)";

  const due = await pool.query<{ id: string }>(
    `select e.id from events e
      where e.status = 'open' and e.draw_at <= now() and ${visible}
      order by e.draw_at
      limit ${LAZY_DRAW_LIMIT}`,
    admin ? [] : [me],
  );
  for (const { id } of due.rows) await lazyDraw(id);

  const { rows } = await pool.query(
    `select e.id, e.name, e.budget_gel, e.capacity, e.exchange_date, e.draw_at, e.status,
            e.host_id = $1 as is_host,
            exists (select 1 from event_members m where m.event_id = e.id and m.user_id = $1) as is_member,
            (select count(*)::int from event_members x where x.event_id = e.id) as member_count
       from events e
      where ${visible}
      order by e.draw_at desc, e.created_at desc`,
    [me],
  );

  // One query for all of the viewer's own recipients, instead of one per drawn event.
  const recipients = await getMyRecipients(
    me,
    rows.filter((r) => r.is_member && r.status === "drawn").map((r) => r.id as string),
  );
  return rows.map(
    (r): EventSummary => ({
      id: r.id,
      name: r.name,
      budgetGel: r.budget_gel,
      capacity: r.capacity,
      memberCount: r.member_count,
      exchangeDate: r.exchange_date,
      drawAt: toIso(r.draw_at),
      status: r.status,
      isHost: r.is_host,
      isMember: r.is_member,
      recipient: r.is_member && r.status === "drawn" ? (recipients.get(r.id) ?? null) : null,
    }),
  );
}

function toIso(v: Date | string): string {
  return (v instanceof Date ? v : new Date(v)).toISOString();
}
