import "server-only";
import type { PoolClient } from "pg";
import { pool, withTx } from "@/server/db";
import { isAdmin } from "@/server/auth/admin";
import { isUuid } from "@/lib/uuid";
import { parseName } from "@/lib/names";
import { WISH_MAX, type AdminOverview, type Result, type SantaError, type View } from "@/contracts";

const OK: Result = { ok: true };
const fail = (error: SantaError): Result => ({ ok: false, error });

/**
 * Locks the single draw_state row and says whether the draw has happened. "share" lets many people join at once
 * while still excluding the draw; "update" is exclusive. Read anything else in a later statement, so it sees what
 * the previous lock holder committed.
 */
export async function lockDraw(c: PoolClient, mode: "share" | "update"): Promise<boolean> {
  const { rows } = await c.query<{ drawn: boolean }>(`select drawn_at is not null as drawn from draw_state for ${mode}`);
  return rows[0].drawn;
}

export async function join(user: { id: string; email: string }, input: unknown): Promise<Result> {
  if (!isUuid(user.id)) return fail("unauthenticated");
  const name = parseName(input);
  return withTx(async (c) => {
    // Admins run the draw, so they are never in it.
    if (await isAdmin(user.id, c)) return fail("forbidden");
    const drawn = await lockDraw(c, "share");
    const { rows } = await c.query<{ joined: boolean; removed: boolean }>(
      `select exists (select 1 from participants where user_id = $1) as joined,
              exists (select 1 from removed where user_id = $1) as removed`,
      [user.id],
    );
    if (rows[0].joined) return OK;
    if (rows[0].removed) return fail("removed");
    if (drawn) return fail("draw_done");
    if (!name) return fail("validation");
    await c.query(
      `insert into participants (user_id, first_name, last_name, group_name, email)
       values ($1, $2, $3, $4, $5)
       on conflict (user_id) do nothing`,
      [user.id, name.firstName, name.lastName, name.groupName, user.email],
    );
    return OK;
  });
}

/** Name and group are locked by the draw: a Santa must keep seeing the person they were given. */
export async function updateName(userId: string, input: unknown): Promise<Result> {
  if (!isUuid(userId)) return fail("unauthenticated");
  const name = parseName(input);
  if (!name) return fail("validation");
  return withTx(async (c) => {
    if (await lockDraw(c, "share")) return fail("draw_done");
    const res = await c.query(
      "update participants set first_name = $2, last_name = $3, group_name = $4 where user_id = $1",
      [userId, name.firstName, name.lastName, name.groupName],
    );
    return res.rowCount ? OK : fail("not_joined");
  });
}

export async function saveWish(userId: string, wish: unknown): Promise<Result> {
  if (!isUuid(userId)) return fail("unauthenticated");
  if (typeof wish !== "string") return fail("validation");
  const clean = wish.normalize("NFC").replace(/\r\n?/g, "\n").trim();
  if (Array.from(clean).length > WISH_MAX) return fail("validation");
  const res = await pool.query("update participants set wish = $2 where user_id = $1", [userId, clean]);
  return res.rowCount ? OK : fail("not_joined");
}

/** Admin-only, before the draw. A removed person cannot rejoin. */
export async function removeParticipant(adminId: string, userId: string): Promise<Result> {
  if (!isUuid(adminId)) return fail("forbidden");
  return withTx(async (c) => {
    if (!(await isAdmin(adminId, c))) return fail("forbidden");
    if (!isUuid(userId)) return fail("not_found");
    if (await lockDraw(c, "update")) return fail("draw_done");
    const res = await c.query("delete from participants where user_id = $1", [userId]);
    if (!res.rowCount) return fail("not_found");
    await c.query("insert into removed (user_id) values ($1) on conflict do nothing", [userId]);
    return OK;
  });
}

interface ViewRow {
  drawn: boolean;
  count: number;
  removed: boolean;
  first_name: string | null;
  last_name: string;
  group_name: string | null;
  wish: string;
  r_first_name: string | null;
  r_last_name: string;
  r_group_name: string | null;
  r_wish: string;
}

/** What one person may see: themselves, the head count and, after the draw, their own recipient only. */
export async function getView(userId: string): Promise<View> {
  if (!isUuid(userId)) return { state: "not_joined" };
  const { rows } = await pool.query<ViewRow>(
    `select d.drawn_at is not null as drawn,
            (select count(*)::int from participants) as count,
            exists (select 1 from removed where user_id = $1) as removed,
            p.first_name, p.last_name, p.group_name, p.wish,
            r.first_name as r_first_name, r.last_name as r_last_name,
            r.group_name as r_group_name, r.wish as r_wish
       from draw_state d
       left join participants p on p.user_id = $1
       left join participants r on r.user_id = p.receiver_id`,
    [userId],
  );
  const v = rows[0];
  if (v.first_name === null) {
    if (v.removed) return { state: "removed" };
    return { state: v.drawn ? "closed" : "not_joined" };
  }
  const me = { firstName: v.first_name, lastName: v.last_name, groupName: v.group_name, wish: v.wish };
  if (v.r_first_name === null) return { state: "waiting", me, count: v.count };
  return {
    state: "drawn",
    me,
    count: v.count,
    recipient: { firstName: v.r_first_name, lastName: v.r_last_name, groupName: v.r_group_name, wish: v.r_wish },
  };
}

/** A bare number, safe to show to anyone. */
export async function countParticipants(): Promise<number> {
  const { rows } = await pool.query<{ count: number }>("select count(*)::int as count from participants");
  return rows[0].count;
}

/** The organiser's list. Never reads who gives to whom, and lists nobody once the draw has happened. */
export async function getAdminOverview(adminId: string): Promise<AdminOverview | null> {
  if (!(await isAdmin(adminId))) return null;
  const state = await pool.query<{ drawn_at: Date | null; count: number }>(
    "select drawn_at, (select count(*)::int from participants) as count from draw_state",
  );
  const { drawn_at, count } = state.rows[0];
  if (drawn_at) return { drawnAt: drawn_at.toISOString(), count, participants: [] };
  const { rows } = await pool.query(
    `select user_id, first_name, last_name, group_name, email, wish <> '' as has_wish
       from participants
      order by first_name, last_name, user_id`,
  );
  return {
    drawnAt: null,
    count,
    participants: rows.map((r) => ({
      userId: r.user_id,
      firstName: r.first_name,
      lastName: r.last_name,
      groupName: r.group_name,
      email: r.email,
      hasWish: r.has_wish,
    })),
  };
}
