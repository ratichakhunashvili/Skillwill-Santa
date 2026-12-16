import "server-only";
import type { PoolClient } from "pg";
import { withTx } from "@/server/db";
import { isAdmin } from "@/server/auth/admin";
import { derange } from "@/server/draw/derange";
import { isUuid } from "@/lib/uuid";
import { MIN_PARTICIPANTS, type Result, type SantaError } from "@/contracts";
import { lockDraw } from "./participants";

const fail = (error: SantaError): Result => ({ ok: false, error });

/** Runs `work` as an admin, holding the exclusive draw lock. Logs never carry who gives to whom. */
async function asAdmin(adminId: string, work: (c: PoolClient, drawn: boolean) => Promise<Result>): Promise<Result> {
  if (!isUuid(adminId)) return fail("forbidden");
  return withTx(async (c) => {
    if (!(await isAdmin(adminId, c))) return fail("forbidden");
    return work(c, await lockDraw(c, "update"));
  });
}

export async function runDraw(adminId: string): Promise<Result> {
  return asAdmin(adminId, async (c, drawn) => {
    if (drawn) return fail("draw_done");
    const { rows } = await c.query<{ user_id: string }>("select user_id from participants order by joined_at, user_id");
    const ids = rows.map((r) => r.user_id);
    if (ids.length < MIN_PARTICIPANTS) return fail("too_few");

    const receivers = derange(ids.length).map((j) => ids[j]);
    await c.query(
      `update participants p set receiver_id = t.receiver
         from unnest($1::uuid[], $2::uuid[]) as t(giver, receiver)
        where p.user_id = t.giver`,
      [ids, receivers],
    );
    await c.query("update draw_state set drawn_at = clock_timestamp()");
    console.info("[draw] drawn", { participantCount: ids.length });
    return { ok: true };
  });
}

/** Clears every pair and reopens joining. Everyone's recipient changes on the next draw. */
export async function redoDraw(adminId: string): Promise<Result> {
  return asAdmin(adminId, async (c, drawn) => {
    if (!drawn) return fail("not_drawn");
    await c.query("update participants set receiver_id = null");
    await c.query("update draw_state set drawn_at = null");
    console.info("[draw] cleared for a redo");
    return { ok: true };
  });
}

/** Removes everyone, with their wishes and pairs, and the blocked list. Admins and the event details stay. */
export async function startNewRound(adminId: string): Promise<Result> {
  return asAdmin(adminId, async (c) => {
    const { rowCount } = await c.query("delete from participants");
    await c.query("delete from removed");
    await c.query("update draw_state set drawn_at = null");
    console.info("[draw] new round", { participantsCleared: rowCount });
    return { ok: true };
  });
}
