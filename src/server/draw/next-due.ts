import "server-only";
import { getCache } from "@vercel/functions";
import { pool } from "@/server/db";

// Lets the 15-minute "draw-due" schedule skip the database while nothing is due, so the Neon compute can stay
// asleep (scale to zero) between real draws. The next open draw time lives in Vercel's runtime cache.
//
// Safety: only a NEW or EDITED event can make the next draw earlier, and both clear the cache. Draws only make it
// later, which at worst costs one extra database check. The entry expires after an hour regardless, so a lost
// cache write delays an unattended draw by at most that long; a member opening an overdue event still draws it
// immediately (lazy draw). Any cache error means "do not skip".

const KEY = "next-open-draw-at";
const TTL_SECONDS = 60 * 60;

type Entry = { at: string | null };

function cache() {
  try {
    return getCache({ namespace: "santa" });
  } catch {
    return null;
  }
}

/** True when the cache says no open event is due yet, so the scheduled run can skip the database. */
export async function canSkipDueCheck(now: number = Date.now()): Promise<boolean> {
  const c = cache();
  if (!c) return false;
  try {
    const v = (await c.get(KEY)) as Entry | null;
    if (!v || typeof v !== "object" || !("at" in v)) return false;
    if (v.at === null) return true; // no open events at all
    const t = Date.parse(v.at);
    return Number.isFinite(t) && now < t;
  } catch {
    return false;
  }
}

/** Recomputes the next open draw time from the database and caches it (after a scheduled run). */
export async function rememberNextDue(): Promise<void> {
  const c = cache();
  if (!c) return;
  try {
    const { rows } = await pool.query<{ at: Date | null }>(
      "select min(draw_at) as at from events where status = 'open'",
    );
    const at = rows[0]?.at ? new Date(rows[0].at).toISOString() : null;
    await c.set(KEY, { at } satisfies Entry, { ttl: TTL_SECONDS, name: "" });
  } catch {
    /* best effort: without an entry the next run simply checks the database */
  }
}

/** Called after an event is created or its draw time edited: the next draw may now be earlier. */
export async function forgetNextDue(): Promise<void> {
  const c = cache();
  if (!c) return;
  try {
    await c.delete(KEY);
  } catch {
    /* entry expires within TTL_SECONDS anyway */
  }
}
