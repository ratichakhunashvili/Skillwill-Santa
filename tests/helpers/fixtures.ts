// Test fixtures against the Neon "dev" branch (DATABASE_URL in .env.local).
// Every helper creates fresh random rows, so test files can run in any order.
import { randomInt, randomUUID } from "node:crypto";
import { pool } from "@/server/db";
import { AVATARS, type UUID } from "@/contracts";

/**
 * A profile row as if the person had signed in. The alias is uuid-derived (guaranteed unique, so parallel
 * creation never races); tests of the real alias allocator go through ensureProfile instead.
 */
export async function createTestUser(
  displayName = `Test ${randomUUID().slice(0, 8)}`,
  opts: { email?: string | null } = {},
): Promise<UUID> {
  const id = randomUUID();
  const avatar = AVATARS[randomInt(AVATARS.length)].slug;
  const email = opts.email === undefined ? `${id.slice(0, 8)}@test.invalid` : opts.email;
  await pool.query(
    "insert into profiles (user_id, display_name, alias, avatar, email) values ($1, $2, $3, $4, $5)",
    [id, displayName, `ტესტი ${id}`, avatar, email],
  );
  return id;
}

export async function createTestUsers(n: number): Promise<UUID[]> {
  return Promise.all(Array.from({ length: n }, () => createTestUser()));
}

/** Grants admin rights to an existing test user. */
export async function makeAdmin(userId: UUID): Promise<UUID> {
  await pool.query("insert into admins (user_id) values ($1) on conflict do nothing", [userId]);
  return userId;
}

export async function createTestAdmin(displayName?: string): Promise<UUID> {
  return makeAdmin(await createTestUser(displayName));
}
