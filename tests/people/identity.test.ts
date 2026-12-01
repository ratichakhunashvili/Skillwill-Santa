import { readFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db";
import { ensureProfile } from "@/server/auth/profile";
import { rerollAlias, setAvatar, updateRealName } from "@/server/people/profile";
import { adjectiveOf, allBases } from "@/server/people/alias";
import { ALIAS_ADJECTIVES, AVATARS, type AvatarSlug } from "@/contracts";

const ids: string[] = [];
async function newUser(): Promise<{ id: string; alias: string; avatar: AvatarSlug }> {
  const id = randomUUID();
  ids.push(id);
  const u = await ensureProfile({ id, name: "სახელი", email: `${id.slice(0, 8)}@example.com` });
  return { id, alias: u.alias, avatar: u.avatar };
}

afterAll(async () => {
  await pool.query("delete from profiles where user_id = any($1::uuid[])", [ids]);
});

const nounOf = (slug: string) => AVATARS.find((a) => a.slug === slug)!.noun;

function parse(alias: string): { adjective: string; noun: string; suffix: number | null } {
  const m = /^(\S+) (.+?)(?: (\d+))?$/.exec(alias)!;
  return { adjective: m[1], noun: m[2], suffix: m[3] ? Number(m[3]) : null };
}

describe("generated identity", () => {
  it("adjectiveOf recognises every adjective, also with a suffix", () => {
    for (const adjective of ALIAS_ADJECTIVES) {
      expect(adjectiveOf(`${adjective} ${AVATARS[0].noun}`)).toBe(adjective);
      expect(adjectiveOf(`${adjective} ${AVATARS[3].noun} 7`)).toBe(adjective);
    }
    expect(adjectiveOf("ტესტი something")).toBeNull();
  });

  it("every adjective × icon combination is distinct", () => {
    const bases = allBases().map((b) => b.base);
    expect(bases).toHaveLength(ALIAS_ADJECTIVES.length * AVATARS.length);
    expect(new Set(bases).size).toBe(bases.length);
  });

  it("a new user gets a name from the lowest level that still has a free one (no suffix while bases are free)", async () => {
    const taken = new Set((await pool.query<{ alias: string }>("select alias from profiles")).rows.map((r) => r.alias));
    const bases = allBases().map((b) => b.base);
    let lowest = 1;
    while (bases.every((b) => taken.has(lowest === 1 ? b : `${b} ${lowest}`))) lowest++;

    const u = await newUser();
    expect(taken.has(u.alias)).toBe(false);
    expect(parse(u.alias).suffix ?? 1).toBe(lowest);
    expect(parse(u.alias).noun).toBe(nounOf(u.avatar));
  });

  it("every profile in the database has a unique alias and a valid icon", async () => {
    const { rows } = await pool.query<{ dupes: number; bad: number; missing: number }>(
      `select (select count(*)::int from (select alias from profiles group by alias having count(*) > 1) d) as dupes,
              (select count(*)::int from profiles where not (avatar = any($1::text[]))) as bad,
              (select count(*)::int from profiles where alias is null or avatar is null) as missing`,
      [AVATARS.map((a) => a.slug)],
    );
    expect(rows[0]).toEqual({ dupes: 0, bad: 0, missing: 0 });
  });
});

describe("setAvatar", () => {
  it("keeps the adjective, switches the noun to the new icon, and stays unique", async () => {
    const u = await newUser();
    const target = AVATARS.find((a) => a.slug !== u.avatar)!.slug;
    const res = await setAvatar(u.id, target);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.avatar).toBe(target);
    const before = parse(u.alias);
    const after = parse(res.data.alias);
    expect(after.adjective).toBe(before.adjective);
    expect(after.noun).toBe(nounOf(target));
    const { rows } = await pool.query("select alias, avatar from profiles where user_id = $1", [u.id]);
    expect(rows[0]).toEqual({ alias: res.data.alias, avatar: target });
    const dup = await pool.query("select count(*)::int as n from profiles where alias = $1", [res.data.alias]);
    expect(dup.rows[0].n).toBe(1);
  });

  it("two people with the same adjective picking the same icon get different names", async () => {
    const [a, b] = [await newUser(), await newUser()];
    // Give both the same adjective (and different icons) so the switch lands on the same base.
    const adjective = ALIAS_ADJECTIVES[0];
    await pool.query("update profiles set alias = $2, avatar = 'tree' where user_id = $1", [a.id, `${adjective} ${a.id}`]);
    await pool.query("update profiles set alias = $2, avatar = 'tree' where user_id = $1", [b.id, `${adjective} ${b.id}`]);
    const [ra, rb] = await Promise.all([setAvatar(a.id, "star"), setAvatar(b.id, "star")]);
    expect(ra.ok && rb.ok).toBe(true);
    if (!ra.ok || !rb.ok) return;
    expect(ra.data.alias).not.toBe(rb.data.alias);
    expect(parse(ra.data.alias)).toMatchObject({ adjective, noun: nounOf("star") });
    expect(parse(rb.data.alias)).toMatchObject({ adjective, noun: nounOf("star") });
  });

  it("choosing the current icon changes nothing; unknown icons and ids are rejected", async () => {
    const u = await newUser();
    expect(await setAvatar(u.id, u.avatar)).toEqual({ ok: true, data: { alias: u.alias, avatar: u.avatar } });
    const bad = await setAvatar(u.id, "unicorn" as AvatarSlug);
    expect(bad.ok ? null : bad.error).toBe("validation");
    const missing = await setAvatar(randomUUID(), "star");
    expect(missing.ok ? null : missing.error).toBe("not_found");
  });
});

describe("rerollAlias", () => {
  it("picks a different adjective with the same icon, unique", async () => {
    const u = await newUser();
    const res = await rerollAlias(u.id);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const before = parse(u.alias);
    const after = parse(res.data.alias);
    expect(after.adjective).not.toBe(before.adjective);
    expect(ALIAS_ADJECTIVES as readonly string[]).toContain(after.adjective);
    expect(after.noun).toBe(nounOf(u.avatar));
    const { rows } = await pool.query("select alias, avatar from profiles where user_id = $1", [u.id]);
    expect(rows[0]).toEqual({ alias: res.data.alias, avatar: u.avatar });
  });

  it("returns not_found for unknown users", async () => {
    const res = await rerollAlias(randomUUID());
    expect(res.ok ? null : res.error).toBe("not_found");
  });
});

describe("updateRealName", () => {
  it("updates the private name and validates its length", async () => {
    const u = await newUser();
    expect(await updateRealName(u.id, "  ნინო   ბერიძე ")).toEqual({ ok: true, data: undefined });
    const { rows } = await pool.query("select display_name from profiles where user_id = $1", [u.id]);
    expect(rows[0].display_name).toBe("ნინო ბერიძე");
    for (const bad of ["", "   ", "ა".repeat(81)]) {
      const r = await updateRealName(u.id, bad);
      expect(r.ok ? null : r.error).toBe("validation");
    }
  });
});

describe("migration 0200 backfill lists", () => {
  it("mirror AVATARS and ALIAS_ADJECTIVES from the contracts", () => {
    const sql = readFileSync(path.resolve(__dirname, "../../db/migrations/0200_v2.sql"), "utf8");
    for (const a of AVATARS) {
      expect(sql).toContain(`'${a.slug}'`);
      expect(sql).toContain(`'${a.noun}'`);
    }
    for (const adjective of ALIAS_ADJECTIVES) expect(sql).toContain(`'${adjective}'`);
  });
});
