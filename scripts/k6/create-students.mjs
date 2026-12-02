// Creates throwaway student accounts for the k6 load test by signing up through a running LOCAL copy of the app
// (which must be connected to the Neon TEST branch). Waits out the login service's sign-up rate limit like the
// real sign-up form does. Writes [{ email, password }] to the output file; the file holds test-only credentials,
// so keep it out of the repository.
//
//   node scripts/k6/create-students.mjs <count> <output.json> [baseUrl=http://localhost:3200]
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const [countArg, out, baseArg] = process.argv.slice(2);
const count = Number(countArg);
const BASE = (baseArg ?? "http://localhost:3200").replace(/\/+$/, "");
if (!count || !out) throw new Error("usage: create-students.mjs <count> <output.json> [baseUrl]");
const host = new URL(BASE).hostname;
if (host !== "localhost" && host !== "127.0.0.1") throw new Error("this script only creates accounts on a local copy of the app");

const run = randomBytes(3).toString("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const students = [];

for (let i = 1; i <= count; i++) {
  const email = `k6-${run}-student-${String(i).padStart(2, "0")}@example.com`;
  const password = `k6-${randomBytes(9).toString("base64url")}`;
  let done = false;
  for (let attempt = 1; attempt <= 12 && !done; attempt++) {
    const res = await fetch(`${BASE}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE },
      body: JSON.stringify({ email, password, name: `K6 Student ${i} ${run}` }),
    });
    await res.arrayBuffer();
    if (res.status === 200) {
      students.push({ email, password });
      done = true;
    } else if (res.status === 429) {
      await sleep(3000 + Math.random() * 3000);
    } else {
      throw new Error(`sign-up failed for student ${i}: HTTP ${res.status}`);
    }
  }
  if (!done) throw new Error(`could not create student ${i} (rate limited too long)`);
  if (i % 10 === 0) console.log(`created ${i}/${count}`);
}

writeFileSync(out, JSON.stringify({ run, students }, null, 2));
console.log(`done: ${students.length} test students (run id ${run}) written to ${out}`);
