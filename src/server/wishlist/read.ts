import "server-only";
import { pool } from "@/server/db";
import type { UUID, WishlistItem } from "@/contracts";

export async function listWishlist(ownerId: UUID): Promise<WishlistItem[]> {
  const { rows } = await pool.query(
    `select id, name, note, url, price_gel, position
       from wishlist_items
      where owner_id = $1
      order by position, created_at`,
    [ownerId],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    note: r.note,
    url: r.url,
    priceGel: r.price_gel,
    position: r.position,
  }));
}
