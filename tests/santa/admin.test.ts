// Uses only the ids it makes itself, so it is safe to run while the dev branch holds real sign-ups.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { isAdmin, resolveAdmin } from "@/server/auth/admin";
import { pool } from "@/server/db";

const ids: string[] = [];

function account(email: string, emailVerified = true) {
  const id = randomUUID();
  ids.push(id);
  return { id, email, emailVerified };
}

afterAll(async () => {
  await pool.query("delete from admins where user_id = any($1::uuid[])", [ids]);
  await pool.end();
});

describe("admin rights from the Skillwill address", () => {
  it("makes a verified @skillwill.ge account an admin", async () => {
    const user = account("Nino@Skillwill.GE");
    expect(await resolveAdmin(user)).toBe(true);
    expect(await isAdmin(user.id)).toBe(true); // the draw and remove actions look the id up
    expect(await resolveAdmin(user)).toBe(true); // a second visit
  });

  it.each([
    "nino@gmail.com",
    "nino@skillwill.edu.ge",
    "nino@notskillwill.ge",
    "nino@mail.skillwill.ge",
    "nino@skillwill.ge.example.com",
  ])("leaves %s as a normal account", async (email) => {
    const user = account(email);
    expect(await resolveAdmin(user)).toBe(false);
    expect(await isAdmin(user.id)).toBe(false);
  });

  it("ignores an address nobody has proved they own", async () => {
    const user = account("nino@skillwill.ge", false);
    expect(await resolveAdmin(user)).toBe(false);
    expect(await isAdmin(user.id)).toBe(false);
  });

  it("keeps an admin who was granted by hand", async () => {
    const user = account("nino@gmail.com");
    await pool.query("insert into admins (user_id) values ($1)", [user.id]);
    expect(await resolveAdmin(user)).toBe(true);
  });
});
