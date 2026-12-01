import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { pool } from "@/server/db";
import { ensureProfile, fallbackName } from "@/server/auth/profile";
import { ALIAS_ADJECTIVES, AVATARS } from "@/contracts";

const ids: string[] = [];
const fresh = () => {
  const id = randomUUID();
  ids.push(id);
  return id;
};

afterAll(async () => {
  await pool.query("delete from profiles where user_id = any($1::uuid[])", [ids]);
});

/** "{adjective} {noun of the avatar}" with an optional " n" suffix (n >= 2). */
function expectGeneratedAlias(alias: string, avatar: string) {
  const noun = AVATARS.find((a) => a.slug === avatar)?.noun;
  expect(noun).toBeTruthy();
  const m = /^(\S+) (.+?)(?: (\d+))?$/.exec(alias);
  expect(m).not.toBeNull();
  expect(ALIAS_ADJECTIVES as readonly string[]).toContain(m![1]);
  expect(m![2]).toBe(noun);
  if (m![3]) expect(Number(m![3])).toBeGreaterThanOrEqual(2);
}

describe("fallbackName", () => {
  it("prefers the session name, then the email local part, never exceeding 80 chars", () => {
    expect(fallbackName("  ნუცა ", "n@x.ge")).toBe("ნუცა");
    expect(fallbackName("", "nutsa.b@x.ge")).toBe("nutsa.b");
    expect(fallbackName(null, "")).toBe("მომხმარებელი");
    expect(Array.from(fallbackName("ა".repeat(200), "n@x.ge")).length).toBe(80);
  });
});

describe("ensureProfile", () => {
  it("creates the profile on first sight with a generated alias and icon, private name and email", async () => {
    const id = fresh();
    const u = await ensureProfile({ id, name: "ნუცა", email: "nutsa@example.com" });
    expect(u).toMatchObject({ id, name: "ნუცა", email: "nutsa@example.com", isAdmin: false });
    expect(Object.keys(u).sort()).toEqual(["alias", "avatar", "email", "id", "isAdmin", "name"]);
    expectGeneratedAlias(u.alias, u.avatar);
    const { rows } = await pool.query("select display_name, alias, avatar, email, image from profiles where user_id = $1", [id]);
    expect(rows[0]).toMatchObject({ display_name: "ნუცა", alias: u.alias, avatar: u.avatar, email: "nutsa@example.com" });
    expect(rows[0].image).toBeNull(); // the identity provider's photo is never stored
  });

  it("falls back to the email local part when the session has no name", async () => {
    const id = fresh();
    const u = await ensureProfile({ id, name: "", email: "someone@example.com" });
    expect(u.name).toBe("someone");
  });

  it("keeps an edited real name and the alias, but follows the session email", async () => {
    const id = fresh();
    const first = await ensureProfile({ id, name: "Old", email: "o@example.com" });
    await pool.query("update profiles set display_name = 'Edited' where user_id = $1", [id]);
    const again = await ensureProfile({ id, name: "Old", email: "new@example.com" });
    expect(again.name).toBe("Edited");
    expect(again.alias).toBe(first.alias);
    expect(again.avatar).toBe(first.avatar);
    expect(again.email).toBe("new@example.com");
    const { rows } = await pool.query("select email from profiles where user_id = $1", [id]);
    expect(rows[0].email).toBe("new@example.com");
  });

  it("reports isAdmin from the admins table only", async () => {
    const id = fresh();
    expect((await ensureProfile({ id, name: "A", email: "admin@skillwill.edu.ge" })).isAdmin).toBe(false);
    await pool.query("insert into admins (user_id) values ($1)", [id]);
    expect((await ensureProfile({ id, name: "A", email: "admin@skillwill.edu.ge" })).isAdmin).toBe(true);
  });

  it("is safe when two requests create the same profile at once (one identity)", async () => {
    const id = fresh();
    const [a, b] = await Promise.all([
      ensureProfile({ id, name: "Race", email: "r@example.com" }),
      ensureProfile({ id, name: "Race", email: "r@example.com" }),
    ]);
    expect(a.name).toBe("Race");
    expect(b).toEqual(a);
  });

  it("gives many people signing in at once distinct aliases", async () => {
    const people = Array.from({ length: 12 }, () => fresh());
    const users = await Promise.all(people.map((id, i) => ensureProfile({ id, name: `P${i}`, email: `p${i}@example.com` })));
    expect(new Set(users.map((u) => u.alias)).size).toBe(users.length);
    for (const u of users) expectGeneratedAlias(u.alias, u.avatar);
  });
});
