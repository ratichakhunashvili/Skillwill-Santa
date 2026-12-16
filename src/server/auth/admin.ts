import "server-only";
import type { PoolClient } from "pg";
import { pool } from "@/server/db";
import { isUuid } from "@/lib/uuid";

type Db = Pick<PoolClient, "query">;

/** Everyone with a proved address on this domain is an admin. The "@" keeps out look-alikes and subdomains. */
const ADMIN_DOMAIN = "@skillwill.ge";

/**
 * True when the user is in the admins table. People get there by signing in with an ADMIN_DOMAIN address
 * (resolveAdmin) or by hand (scripts/grant-admin.ts). Pass the transaction client to check inside a locked transaction.
 */
export async function isAdmin(userId: unknown, db: Db = pool): Promise<boolean> {
  if (!isUuid(userId)) return false;
  const { rowCount } = await db.query("select 1 from admins where user_id = $1", [userId]);
  return (rowCount ?? 0) > 0;
}

/**
 * isAdmin for the signed-in account, first adding it to admins if its address calls for that. The address must be
 * verified, so that typing someone's address into a sign-up form never grants anything.
 */
export async function resolveAdmin(
  user: { id: string; email?: string | null; emailVerified?: boolean | null },
  db: Db = pool,
): Promise<boolean> {
  const staff = user.emailVerified === true && user.email?.toLowerCase().endsWith(ADMIN_DOMAIN);
  if (!staff || !isUuid(user.id)) return isAdmin(user.id, db);
  await db.query("insert into admins (user_id) values ($1) on conflict do nothing", [user.id]);
  return true;
}
