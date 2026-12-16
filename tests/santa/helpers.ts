// Shared helpers for tests/santa. Not a test file.
// These tests run against the Neon "dev" branch (DATABASE_URL in .env.local) and empty the draw between tests.
import { randomUUID } from "node:crypto";
import { pool } from "@/server/db";
import { join } from "@/server/santa/participants";

const adminsMade: string[] = [];

export function makeUser(): { id: string; email: string } {
  const id = randomUUID();
  return { id, email: `${id.slice(0, 8)}@test.invalid` };
}

/** Empties the draw. Refuses when the database holds anyone who is not a test user. */
export async function resetDraw(): Promise<void> {
  const real = await pool.query("select 1 from participants where email not like '%@test.invalid' limit 1");
  if (real.rowCount) {
    throw new Error("refusing to reset: this database has real participants (scripts/reset-draw.ts clears them)");
  }
  await pool.query("delete from participants");
  await pool.query("delete from removed");
  await pool.query("update draw_state set drawn_at = null");
  // Only the admins these helpers created: the owner's own grant must survive a test run.
  if (adminsMade.length) await pool.query("delete from admins where user_id = any($1::uuid[])", [adminsMade.splice(0)]);
}

export async function makeAdmin(): Promise<string> {
  const id = randomUUID();
  await pool.query("insert into admins (user_id) values ($1)", [id]);
  adminsMade.push(id);
  return id;
}

export async function joinUser(firstName = "ნინო", lastName = "ბერიძე"): Promise<{ id: string; email: string }> {
  const user = makeUser();
  const res = await join(user, { firstName, lastName, groupName: "" });
  if (!res.ok) throw new Error(`join failed: ${res.error}`);
  return user;
}

export async function setDrawn(): Promise<void> {
  await pool.query("update draw_state set drawn_at = now()");
}
