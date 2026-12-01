// Test fixtures against the Neon "dev" branch (DATABASE_URL in .env.local).
// Every helper creates fresh random rows, so test files can run in any order.
import { randomUUID } from "node:crypto";
import { pool } from "@/server/db";
import type { UUID } from "@/contracts";

export async function createTestUser(displayName = `Test ${randomUUID().slice(0, 8)}`): Promise<UUID> {
  const id = randomUUID();
  await pool.query(
    "insert into profiles (user_id, display_name, search_key) values ($1, $2, lower($2))",
    [id, displayName],
  );
  return id;
}

export async function createTestUsers(n: number): Promise<UUID[]> {
  return Promise.all(Array.from({ length: n }, () => createTestUser()));
}
