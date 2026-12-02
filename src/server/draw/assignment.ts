import "server-only";
import { pool } from "@/server/db";
import { listWishlist } from "@/server/wishlist/read";
import { isUuid } from "@/server/events/validate";
import type { AvatarSlug, GiftStatus, MyAssignment, PersonRef, UUID } from "@/contracts";

// THE read path for assignments (together with ./gifts.ts, which this module re-exports).
// A giver only ever learns their own receiver, shown by generated name + icon; the receiver's wishlist is
// readable by anyone else only through getMyAssignment.

export {
  approveAllReady,
  approveGift,
  getAdminEventStats,
  getIncomingGift,
  listGiftRows,
  listGiftRowsPage,
  markGiftReady,
  retryGiftEmail,
} from "./gifts";

interface ReceiverRow {
  receiver_id: string;
  alias: string;
  avatar: AvatarSlug;
  gift_status: GiftStatus | null;
}

async function receiverOf(giverId: string, eventId: string): Promise<ReceiverRow | null> {
  const { rows } = await pool.query<ReceiverRow>(
    `select a.receiver_id, p.alias, p.avatar, g.status as gift_status
       from assignments a
       join profiles p on p.user_id = a.receiver_id
       left join gifts g on g.event_id = a.event_id and g.giver_id = a.giver_id
      where a.event_id = $1 and a.giver_id = $2`,
    [eventId, giverId],
  );
  return rows[0] ?? null;
}

/**
 * The receiver that `giverId` draws in `eventId`, with the receiver's wishlist and the giver's own gift status.
 * Callers must pass the signed-in user's own id as `giverId`; nothing in the app may look up another giver's
 * assignment (admins use listGiftRows instead).
 */
export async function getMyAssignment(giverId: UUID, eventId: UUID): Promise<MyAssignment | null> {
  if (!isUuid(giverId) || !isUuid(eventId)) return null;
  const row = await receiverOf(giverId, eventId);
  if (!row) return null;
  const wishlist = await listWishlist(row.receiver_id);
  return {
    eventId,
    receiver: { userId: row.receiver_id, alias: row.alias, avatar: row.avatar },
    wishlist,
    giftStatus: row.gift_status ?? "not_ready",
  };
}

/** The caller's own receivers for several events in ONE query (event lists), keyed by event id. */
export async function getMyRecipients(giverId: UUID, eventIds: UUID[]): Promise<Map<string, PersonRef>> {
  const out = new Map<string, PersonRef>();
  const ids = eventIds.filter((id) => isUuid(id));
  if (!isUuid(giverId) || ids.length === 0) return out;
  const { rows } = await pool.query<{ event_id: string; receiver_id: string; alias: string; avatar: AvatarSlug }>(
    `select a.event_id, a.receiver_id, p.alias, p.avatar
       from assignments a
       join profiles p on p.user_id = a.receiver_id
      where a.giver_id = $1 and a.event_id = any($2::uuid[])`,
    [giverId, ids],
  );
  for (const r of rows) out.set(r.event_id, { userId: r.receiver_id, alias: r.alias, avatar: r.avatar });
  return out;
}

/** Just the caller's own receiver (generated name + icon), for event lists and headers. */
export async function getMyRecipient(giverId: UUID, eventId: UUID): Promise<PersonRef | null> {
  if (!isUuid(giverId) || !isUuid(eventId)) return null;
  const row = await receiverOf(giverId, eventId);
  return row ? { userId: row.receiver_id, alias: row.alias, avatar: row.avatar } : null;
}
