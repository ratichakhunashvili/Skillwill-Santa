import "server-only";
import { pool } from "@/server/db";
import { listWishlist } from "@/server/wishlist/read";
import { isUuid } from "@/server/events/validate";
import type { MyAssignment, UUID } from "@/contracts";

/**
 * THE ONLY read path for assignments. Returns the receiver that `giverId` draws in `eventId`,
 * with the receiver's wishlist. Callers must pass the signed-in user's own id as `giverId`;
 * nothing in the app may look up another giver's assignment.
 */
export async function getMyAssignment(giverId: UUID, eventId: UUID): Promise<MyAssignment | null> {
  if (!isUuid(giverId) || !isUuid(eventId)) return null;
  const { rows } = await pool.query<{ receiver_id: string; display_name: string; image: string | null }>(
    `select a.receiver_id, p.display_name, p.image
       from assignments a
       join profiles p on p.user_id = a.receiver_id
      where a.event_id = $1 and a.giver_id = $2`,
    [eventId, giverId],
  );
  const row = rows[0];
  if (!row) return null;
  const wishlist = await listWishlist(row.receiver_id);
  return {
    eventId,
    receiver: { userId: row.receiver_id, displayName: row.display_name, image: row.image },
    wishlist,
  };
}
