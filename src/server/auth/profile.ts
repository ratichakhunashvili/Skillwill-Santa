import "server-only";
import { pool } from "@/server/db";
import type { SessionUser } from "@/contracts";
import { toSearchKey } from "@/server/people/search-key";

export interface AuthUserData {
  id: string;
  name: string | null | undefined;
  email: string;
  image: string | null | undefined;
}

/** Display name for a new profile: the session name, else the email's local part. Always 1..80 characters. */
export function fallbackName(name: string | null | undefined, email: string): string {
  const candidates = [name ?? "", (email ?? "").split("@")[0] ?? ""];
  for (const c of candidates) {
    const clean = c.normalize("NFC").replace(/\s+/g, " ").trim();
    if (clean) return Array.from(clean).slice(0, 80).join("").trim() || "მომხმარებელი";
  }
  return "მომხმარებელი";
}

/**
 * Makes sure a profiles row exists for the signed-in user and returns the session user as the app sees it.
 * An existing display name is never overwritten (people edit it); only the avatar follows the identity provider.
 */
export async function ensureProfile(user: AuthUserData): Promise<SessionUser> {
  const image = user.image ?? null;
  const existing = await pool.query("select display_name, image from profiles where user_id = $1", [user.id]);
  if (existing.rows.length > 0) {
    const row = existing.rows[0];
    if (row.image !== image) {
      await pool.query("update profiles set image = $2, updated_at = now() where user_id = $1", [user.id, image]);
    }
    return { id: user.id, name: row.display_name, email: user.email, image };
  }

  const name = fallbackName(user.name, user.email);
  const { rows } = await pool.query(
    `insert into profiles (user_id, display_name, image, search_key)
     values ($1, $2, $3, $4)
     on conflict (user_id) do update set image = excluded.image
     returning display_name`,
    [user.id, name, image, toSearchKey(name)],
  );
  return { id: user.id, name: rows[0].display_name, email: user.email, image };
}
