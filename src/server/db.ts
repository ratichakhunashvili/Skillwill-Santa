import "server-only";
import { Pool, type PoolClient, types } from "pg";
import { attachDatabasePool } from "@vercel/functions";

// numeric -> number (GEL amounts fit comfortably), date -> "YYYY-MM-DD" string.
types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
types.setTypeParser(1082, (v) => v);

const globalForPool = globalThis as unknown as { __santaPool?: Pool };

export const pool: Pool =
  globalForPool.__santaPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 5_000,
  });

if (!globalForPool.__santaPool) {
  globalForPool.__santaPool = pool;
  attachDatabasePool(pool);
}

/** Run fn inside one transaction on one connection. Rolls back on throw. */
export async function withTx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
