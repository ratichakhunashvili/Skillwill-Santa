import "server-only";
import { pool } from "@/server/db";
import { listWishlist } from "@/server/wishlist/read";
import type { ActionResult, PersonRef, PersonSummary, UUID, WishlistItem } from "@/contracts";
import { escapeLike, foldSearchText, normalizeQuery, toSearchKey } from "./search-key";

export { toSearchKey } from "./search-key";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TOKENS = 6;
const MAX_QUERY_CHARS = 100;

/**
 * Finds people by name in Georgian or Latin letters. Every word of the query must appear in the person's
 * search key, in any order. Returns name, image and wishlist size only: never an email.
 */
export async function searchPeople(query: string, limit = 20): Promise<PersonSummary[]> {
  const normalized = normalizeQuery(typeof query === "string" ? query : "").slice(0, MAX_QUERY_CHARS);
  if (!normalized) return [];
  const tokens = normalized.split(" ").slice(0, MAX_TOKENS);
  const max = Math.min(Math.max(Math.trunc(limit) || 20, 1), 50);

  const params: unknown[] = [];
  const conditions = tokens.map((token) => {
    params.push(`%${escapeLike(token)}%`);
    const plain = params.length;
    params.push(`%${escapeLike(foldSearchText(token))}%`);
    const folded = params.length;
    return `(p.search_key ilike $${plain} or p.search_key ilike $${folded})`;
  });
  params.push(foldSearchText(normalized));
  const simParam = params.length;
  params.push(max);
  const limitParam = params.length;

  const { rows } = await pool.query(
    `select p.user_id, p.display_name, p.image,
            (select count(*)::int from wishlist_items w where w.owner_id = p.user_id) as item_count
       from profiles p
      where ${conditions.join(" and ")}
      order by similarity(p.search_key, $${simParam}) desc, p.display_name, p.user_id
      limit $${limitParam}`,
    params,
  );
  return rows.map((r) => ({
    userId: r.user_id,
    displayName: r.display_name,
    image: r.image,
    itemCount: r.item_count,
  }));
}

export async function getPerson(userId: UUID): Promise<{ person: PersonRef; wishlist: WishlistItem[] } | null> {
  if (typeof userId !== "string" || !UUID_RE.test(userId)) return null;
  const { rows } = await pool.query("select user_id, display_name, image from profiles where user_id = $1", [userId]);
  if (rows.length === 0) return null;
  const wishlist = await listWishlist(userId);
  return {
    person: { userId: rows[0].user_id, displayName: rows[0].display_name, image: rows[0].image },
    wishlist,
  };
}

export async function updateDisplayName(userId: UUID, name: string): Promise<ActionResult> {
  const clean = typeof name === "string" ? name.normalize("NFC").replace(/\s+/g, " ").trim() : "";
  if (clean.length < 1 || Array.from(clean).length > 80) {
    return { ok: false, error: "validation", fieldErrors: { name: "სახელი უნდა იყოს 1-დან 80 სიმბოლომდე" } };
  }
  if (typeof userId !== "string" || !UUID_RE.test(userId)) return { ok: false, error: "not_found" };
  const { rowCount } = await pool.query(
    "update profiles set display_name = $2, search_key = $3, updated_at = now() where user_id = $1",
    [userId, clean, toSearchKey(clean)],
  );
  return rowCount === 0 ? { ok: false, error: "not_found" } : { ok: true, data: undefined };
}
