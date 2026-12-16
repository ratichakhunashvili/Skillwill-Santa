// Grants (or revokes) admin rights by user id. Verified @skillwill.ge accounts get them on their own at sign-in
// (src/server/auth/admin.ts), so revoking one of those lasts only until their next visit.
// Usage: npx tsx scripts/grant-admin.ts <user-id>            (DATABASE_URL from .env.local, i.e. the dev branch)
//        npx tsx scripts/grant-admin.ts <user-id> --revoke
//        DATABASE_URL=... npx tsx scripts/grant-admin.ts <user-id>
// The user must have signed in once. Their id is in Neon Console -> the branch -> Auth -> Users.
import { config } from "dotenv";
import { Client } from "pg";

config({ path: ".env.local", quiet: true });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function main() {
  const [userId, flag] = process.argv.slice(2);
  if (!userId || !UUID_RE.test(userId) || (flag && flag !== "--revoke")) {
    throw new Error("usage: npx tsx scripts/grant-admin.ts <user-id> [--revoke]");
  }
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    if (flag === "--revoke") {
      const { rowCount } = await client.query("delete from admins where user_id = $1", [userId]);
      console.log(rowCount ? "admin rights revoked" : "was not an admin");
      return;
    }
    const account = await client.query('select 1 from neon_auth."user" where id = $1', [userId]);
    if (account.rowCount === 0) throw new Error("no account with that id (the user must sign in once first)");
    const joined = await client.query("select 1 from participants where user_id = $1", [userId]);
    if (joined.rowCount) throw new Error("this person is in the draw; remove them on the admin page first");
    await client.query("insert into admins (user_id) values ($1) on conflict do nothing", [userId]);
    console.log("admin rights granted");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error((err as Error).message);
  process.exit(1);
});
