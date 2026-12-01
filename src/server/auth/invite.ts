import "server-only";
import { pool } from "@/server/db";
import type { UUID } from "@/contracts";

/** True when the user already holds a seat in the event. Reads event_members only (never assignments). */
export async function isEventMember(userId: UUID, eventId: UUID): Promise<boolean> {
  const { rowCount } = await pool.query("select 1 from event_members where event_id = $1 and user_id = $2", [eventId, userId]);
  return (rowCount ?? 0) > 0;
}
