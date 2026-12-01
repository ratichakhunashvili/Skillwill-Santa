import "server-only";
import { pool } from "@/server/db";
import { isUuid } from "@/server/events/validate";
import type { ActionResult, AvatarSlug, UUID } from "@/contracts";
import {
  adjectiveOf,
  basesForAvatar,
  basesForReroll,
  isAvatarSlug,
  randomAdjective,
  withFreeAlias,
} from "./alias";

// The signed-in person's own identity: generated public name + icon, and the private real name.

const NOT_FOUND = { ok: false, error: "not_found" } as const;

async function currentIdentity(userId: string): Promise<{ alias: string; avatar: AvatarSlug } | null> {
  const { rows } = await pool.query<{ alias: string; avatar: AvatarSlug }>(
    "select alias, avatar from profiles where user_id = $1",
    [userId],
  );
  return rows[0] ?? null;
}

async function writeIdentity(userId: string, alias: string, avatar: AvatarSlug): Promise<void> {
  await pool.query("update profiles set alias = $2, avatar = $3, updated_at = now() where user_id = $1", [
    userId,
    alias,
    avatar,
  ]);
}

/** Switch icon. The adjective stays, the noun follows the icon; a " 2"-style suffix keeps the name unique if needed. */
export async function setAvatar(
  userId: UUID,
  avatar: AvatarSlug,
): Promise<ActionResult<{ alias: string; avatar: AvatarSlug }>> {
  if (!isAvatarSlug(avatar)) return { ok: false, error: "validation", fieldErrors: { avatar: "აირჩიე ერთ-ერთი ხატულა" } };
  if (!isUuid(userId)) return NOT_FOUND;
  const current = await currentIdentity(userId);
  if (!current) return NOT_FOUND;
  if (current.avatar === avatar) return { ok: true, data: current };

  const adjective = adjectiveOf(current.alias) ?? randomAdjective();
  const pick = await withFreeAlias(basesForAvatar(adjective, avatar), async (p) => {
    await writeIdentity(userId, p.alias, p.avatar);
    return p;
  });
  return { ok: true, data: { alias: pick.alias, avatar: pick.avatar } };
}

/** New adjective (never the current one), same icon, unique. */
export async function rerollAlias(userId: UUID): Promise<ActionResult<{ alias: string }>> {
  if (!isUuid(userId)) return NOT_FOUND;
  const current = await currentIdentity(userId);
  if (!current) return NOT_FOUND;

  const pick = await withFreeAlias(basesForReroll(adjectiveOf(current.alias), current.avatar), async (p) => {
    await writeIdentity(userId, p.alias, p.avatar);
    return p;
  });
  return { ok: true, data: { alias: pick.alias } };
}

/** The private real name (shown only to its owner and to admins). 1–80 characters. */
export async function updateRealName(userId: UUID, name: string): Promise<ActionResult> {
  const clean = typeof name === "string" ? name.normalize("NFC").replace(/\s+/g, " ").trim() : "";
  if (clean.length < 1 || Array.from(clean).length > 80) {
    return { ok: false, error: "validation", fieldErrors: { name: "სახელი 1-დან 80 სიმბოლომდე უნდა შედგებოდეს" } };
  }
  if (!isUuid(userId)) return NOT_FOUND;
  const { rowCount } = await pool.query(
    "update profiles set display_name = $2, updated_at = now() where user_id = $1",
    [userId, clean],
  );
  return rowCount === 0 ? NOT_FOUND : { ok: true, data: undefined };
}
