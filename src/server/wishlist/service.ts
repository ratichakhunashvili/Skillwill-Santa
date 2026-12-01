import "server-only";
import type { PoolClient } from "pg";
import { pool, withTx } from "@/server/db";
import type { ActionResult, UUID, WishlistItem, WishlistItemInput } from "@/contracts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOT_FOUND = { ok: false, error: "not_found" } as const;

type Clean = { name: string; note: string | null; url: string | null; priceGel: number | null };

function invalid(fieldErrors: Record<string, string>): ActionResult<never> {
  return { ok: false, error: "validation", fieldErrors };
}

function isUrlString(s: string): boolean {
  if (!/^https?:\/\//i.test(s)) return false;
  try {
    const u = new URL(s);
    return (u.protocol === "http:" || u.protocol === "https:") && u.hostname.length > 0;
  } catch {
    return false;
  }
}

/** Validates untrusted input (server actions receive whatever the client sends). */
export function parseItemInput(input: unknown): { ok: true; data: Clean } | { ok: false; fieldErrors: Record<string, string> } {
  if (typeof input !== "object" || input === null) return { ok: false, fieldErrors: { name: "მიუთითე დასახელება" } };
  const raw = input as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) errors.name = "მიუთითე სურვილის დასახელება";
  else if (name.length > 200) errors.name = "დასახელება 200 სიმბოლოს არ უნდა აღემატებოდეს";

  let note: string | null = null;
  if (raw.note != null) {
    if (typeof raw.note !== "string") errors.note = "შენიშვნა არასწორია";
    else {
      const n = raw.note.trim();
      if (n.length > 1000) errors.note = "შენიშვნა 1000 სიმბოლოს არ უნდა აღემატებოდეს";
      else note = n || null;
    }
  }

  let url: string | null = null;
  if (raw.url != null) {
    if (typeof raw.url !== "string") errors.url = "ბმული არასწორია";
    else {
      const u = raw.url.trim();
      if (u.length > 2000) errors.url = "ბმული ძალიან გრძელია";
      else if (u && !isUrlString(u)) errors.url = "ბმული http://-ით ან https://-ით უნდა იწყებოდეს";
      else url = u || null;
    }
  }

  let priceGel: number | null = null;
  if (raw.priceGel != null && raw.priceGel !== "") {
    const p = raw.priceGel;
    if (typeof p !== "number" || !Number.isFinite(p) || p < 0 || p >= 1e8) {
      errors.priceGel = "ფასი უარყოფითი ვერ იქნება";
    } else {
      priceGel = Math.round(p * 100) / 100;
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, fieldErrors: errors };
  return { ok: true, data: { name, note, url, priceGel } };
}

function toItem(r: Record<string, unknown>): WishlistItem {
  return {
    id: r.id as string,
    name: r.name as string,
    note: r.note as string | null,
    url: r.url as string | null,
    priceGel: r.price_gel as number | null,
    position: r.position as number,
  };
}

export async function addItem(userId: UUID, input: WishlistItemInput): Promise<ActionResult<WishlistItem>> {
  const parsed = parseItemInput(input);
  if (!parsed.ok) return invalid(parsed.fieldErrors);
  const { name, note, url, priceGel } = parsed.data;
  const { rows } = await pool.query(
    `insert into wishlist_items (owner_id, name, note, url, price_gel, position)
     select $1::uuid, $2::text, $3::text, $4::text, $5::numeric, coalesce(max(position) + 1, 0) from wishlist_items where owner_id = $1
     returning id, name, note, url, price_gel, position`,
    [userId, name, note, url, priceGel],
  );
  return { ok: true, data: toItem(rows[0]) };
}

export async function updateItem(userId: UUID, itemId: UUID, input: WishlistItemInput): Promise<ActionResult<WishlistItem>> {
  if (typeof itemId !== "string" || !UUID_RE.test(itemId)) return NOT_FOUND;
  const parsed = parseItemInput(input);
  if (!parsed.ok) return invalid(parsed.fieldErrors);
  const { name, note, url, priceGel } = parsed.data;
  const { rows } = await pool.query(
    `update wishlist_items
        set name = $3, note = $4, url = $5, price_gel = $6, updated_at = now()
      where id = $2 and owner_id = $1
      returning id, name, note, url, price_gel, position`,
    [userId, itemId, name, note, url, priceGel],
  );
  return rows.length === 0 ? NOT_FOUND : { ok: true, data: toItem(rows[0]) };
}

export async function deleteItem(userId: UUID, itemId: UUID): Promise<ActionResult> {
  if (typeof itemId !== "string" || !UUID_RE.test(itemId)) return NOT_FOUND;
  const { rowCount } = await pool.query("delete from wishlist_items where id = $2 and owner_id = $1", [userId, itemId]);
  return rowCount === 0 ? NOT_FOUND : { ok: true, data: undefined };
}

async function renumber(client: PoolClient, orderedIds: string[]): Promise<void> {
  await client.query(
    `update wishlist_items w set position = u.pos, updated_at = now()
       from unnest($1::uuid[], $2::int[]) as u(id, pos)
      where w.id = u.id and w.position is distinct from u.pos`,
    [orderedIds, orderedIds.map((_, i) => i)],
  );
}

/**
 * Swaps the item with its neighbour. Locks the owner's rows and renumbers 0..n-1, so positions that tied because
 * of two simultaneous adds are repaired instead of making the move a silent no-op.
 */
export async function moveItem(userId: UUID, itemId: UUID, direction: "up" | "down"): Promise<ActionResult> {
  if (typeof itemId !== "string" || !UUID_RE.test(itemId)) return NOT_FOUND;
  if (direction !== "up" && direction !== "down") return { ok: false, error: "validation" };
  return withTx(async (client): Promise<ActionResult> => {
    const { rows } = await client.query(
      "select id from wishlist_items where owner_id = $1 order by position, created_at, id for update",
      [userId],
    );
    const ids: string[] = rows.map((r) => r.id);
    const i = ids.indexOf(itemId);
    if (i === -1) return NOT_FOUND;
    const j = direction === "up" ? i - 1 : i + 1;
    if (j >= 0 && j < ids.length) [ids[i], ids[j]] = [ids[j], ids[i]];
    await renumber(client, ids);
    return { ok: true, data: undefined };
  });
}
