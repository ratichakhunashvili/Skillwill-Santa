import "server-only";
import { pool } from "@/server/db";
import type { AvatarSlug, SessionUser } from "@/contracts";
import { allBases, withFreeAlias } from "@/server/people/alias";

export interface AuthUserData {
  id: string;
  name: string | null | undefined;
  email: string;
}

/** Real (private) name for a new profile: the session name, else the email's local part. Always 1..80 characters. */
export function fallbackName(name: string | null | undefined, email: string): string {
  const candidates = [name ?? "", (email ?? "").split("@")[0] ?? ""];
  for (const c of candidates) {
    const clean = c.normalize("NFC").replace(/\s+/g, " ").trim();
    if (clean) return Array.from(clean).slice(0, 80).join("").trim() || "მომხმარებელი";
  }
  return "მომხმარებელი";
}

interface ProfileRow {
  display_name: string;
  alias: string;
  avatar: AvatarSlug;
  email: string | null;
  is_admin: boolean;
}

async function readProfile(userId: string): Promise<ProfileRow | undefined> {
  const { rows } = await pool.query<ProfileRow>(
    `select p.display_name, p.alias, p.avatar, p.email,
            exists (select 1 from admins a where a.user_id = p.user_id) as is_admin
       from profiles p
      where p.user_id = $1`,
    [userId],
  );
  return rows[0];
}

/**
 * Makes sure a profiles row exists for the signed-in user and returns the session user as the app sees it.
 * On first sight the profile gets a random icon and a unique generated name. The real name is never overwritten
 * (people edit it); the private email follows the auth session. The identity provider's photo is not stored.
 */
export async function ensureProfile(user: AuthUserData): Promise<SessionUser> {
  const email = typeof user.email === "string" ? user.email.trim() : "";
  let row = await readProfile(user.id);

  if (!row) {
    const name = fallbackName(user.name, email);
    // on conflict (user_id): a concurrent first request created the row; both then read the same identity.
    await withFreeAlias(allBases(), (pick) =>
      pool.query(
        `insert into profiles (user_id, display_name, alias, avatar, email)
         values ($1, $2, $3, $4, $5)
         on conflict (user_id) do nothing`,
        [user.id, name, pick.alias, pick.avatar, email || null],
      ),
    );
    row = await readProfile(user.id);
    if (!row) throw new Error("profile vanished after insert");
  } else if (email && row.email !== email) {
    await pool.query("update profiles set email = $2, updated_at = now() where user_id = $1", [user.id, email]);
  }

  return {
    id: user.id,
    name: row.display_name,
    email,
    alias: row.alias,
    avatar: row.avatar,
    isAdmin: row.is_admin,
  };
}
