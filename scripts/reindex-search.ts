// Recomputes profiles.search_key with the current toSearchKey rules.
// Run after changing src/server/people/search-key.ts:  npx tsx scripts/reindex-search.ts
import { config } from "dotenv";
import { Client } from "pg";
import { toSearchKey } from "../src/server/people/search-key";

config({ path: ".env.local", quiet: true });

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ user_id: string; display_name: string; search_key: string }>(
      "select user_id, display_name, search_key from profiles",
    );
    let changed = 0;
    for (const r of rows) {
      const key = toSearchKey(r.display_name);
      if (key === r.search_key) continue;
      await client.query("update profiles set search_key = $2 where user_id = $1", [r.user_id, key]);
      changed++;
    }
    console.log(`reindexed ${changed} of ${rows.length} profiles`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
