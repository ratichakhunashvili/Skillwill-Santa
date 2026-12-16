// Adds and removes only its own row, so it is safe to run while the dev branch holds real sign-ups.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db";
import { countParticipants } from "@/server/santa/participants";

const id = randomUUID();

afterAll(async () => {
  await pool.query("delete from participants where user_id = $1", [id]);
  await pool.end();
});

describe("countParticipants", () => {
  it("counts everyone who has joined", async () => {
    const before = await countParticipants();
    await pool.query(
      "insert into participants (user_id, first_name, last_name, email) values ($1, 'ა', 'ბ', 'count@test.invalid')",
      [id],
    );
    expect(await countParticipants()).toBe(before + 1);
  });
});
