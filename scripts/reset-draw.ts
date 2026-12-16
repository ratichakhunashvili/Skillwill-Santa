// Deletes every participant, every removal and the draw, e.g. after testing and before sharing the link.
// Admin rights are kept.
// Usage: npx tsx scripts/reset-draw.ts          shows what would be deleted, changes nothing
//        npx tsx scripts/reset-draw.ts --yes    deletes it
// DATABASE_URL comes from .env.local (the dev branch) unless it is already set.
import { config } from "dotenv";
import { Client } from "pg";

config({ path: ".env.local", quiet: true });

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const args = process.argv.slice(2);
  if (args.some((a) => a !== "--yes")) throw new Error("usage: npx tsx scripts/reset-draw.ts [--yes]");

  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("begin");
    const state = await client.query<{ drawn: boolean }>("select drawn_at is not null as drawn from draw_state for update");
    const counts = await client.query<{ participants: number; removed: number }>(
      `select (select count(*)::int from participants) as participants,
              (select count(*)::int from removed) as removed`,
    );
    const { participants, removed } = counts.rows[0];
    console.log(`database: ${new URL(url).hostname}`);
    console.log(`participants: ${participants}, removed: ${removed}, drawn: ${state.rows[0].drawn ? "yes" : "no"}`);

    if (!args.includes("--yes")) {
      await client.query("rollback");
      console.log("nothing changed; add --yes to delete all of the above");
      process.exitCode = 1;
      return;
    }
    await client.query("delete from participants");
    await client.query("delete from removed");
    await client.query("update draw_state set drawn_at = null");
    await client.query("commit");
    console.log("deleted");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error((err as Error).message);
  process.exit(1);
});
