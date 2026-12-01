import "server-only";
import type { PoolClient } from "pg";
import { pool } from "@/server/db";
import { isUuid } from "@/server/events/validate";

type Db = Pick<PoolClient, "query">;

/**
 * True when the user is in the admins table. Admin rights are granted by user id only (scripts/grant-admin.ts),
 * never derived from an email address. Pass the transaction client to check inside a locked transaction.
 */
export async function isAdmin(userId: unknown, db: Db = pool): Promise<boolean> {
  if (!isUuid(userId)) return false;
  const { rowCount } = await db.query("select 1 from admins where user_id = $1", [userId]);
  return (rowCount ?? 0) > 0;
}
