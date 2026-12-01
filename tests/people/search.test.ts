import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { pool } from "@/server/db";
import { createTestUser } from "../helpers/fixtures";
import { getPerson, searchPeople, updateDisplayName } from "@/server/people/service";
import { addItem } from "@/server/wishlist/service";

// Letters only, so the tag survives transliteration unchanged.
const tag = Array.from(randomBytes(6), (b) => String.fromCharCode(97 + (b % 26))).join("");
const ids: string[] = [];

async function person(name: string): Promise<string> {
  const id = await createTestUser("tmp");
  ids.push(id);
  const r = await updateDisplayName(id, name);
  expect(r.ok).toBe(true);
  return id;
}

let georgian: string;
let mtavruli: string;
let latin: string;
let other: string;

beforeAll(async () => {
  georgian = await person(`ნუცა ${tag}`);
  mtavruli = await person(`ᲑᲔᲠᲘᲫᲔ ${tag}`);
  latin = await person(`Tamar ${tag}`);
  other = await person(`დათო ${tag}`);
  await addItem(georgian, { name: "წიგნი" });
  await addItem(georgian, { name: "ჩაი" });
});

afterAll(async () => {
  await pool.query("delete from profiles where user_id = any($1::uuid[])", [ids]);
});

const found = async (q: string) => (await searchPeople(q, 50)).map((p) => p.userId);

describe("searchPeople", () => {
  it("finds a Georgian name by a Georgian query and a prefix", async () => {
    expect(await found("ნუცა")).toContain(georgian);
    expect(await found("ნუც")).toContain(georgian);
  });

  it("finds Mtavruli-stored names with Mkhedruli queries and the other way round", async () => {
    expect(await found("ბერიძე")).toContain(mtavruli);
    expect(await found("ᲑᲔᲠᲘᲫᲔ")).toContain(mtavruli);
    expect(await found("ᲜᲣᲪᲐ")).toContain(georgian);
  });

  it("finds Georgian names from Latin spellings, both nuca and nutsa", async () => {
    expect(await found("nuca")).toContain(georgian);
    expect(await found("nutsa")).toContain(georgian);
    expect(await found("NUTSA")).toContain(georgian);
    expect(await found("beridze")).toContain(mtavruli);
  });

  it("finds Latin-stored names from Georgian queries", async () => {
    expect(await found("თამარ")).toContain(latin);
    expect(await found("tamar")).toContain(latin);
  });

  it("ignores extra spaces and matches every word in any order", async () => {
    expect(await found(`   nuca    ${tag}  `)).toContain(georgian);
    expect(await found(`${tag} ნუცა`)).toContain(georgian);
    expect(await found(`nuca ${tag}`)).not.toContain(other);
  });

  it("does not treat % and _ as wildcards", async () => {
    expect(await found("%")).not.toContain(georgian);
    expect(await found("ნ_ცა")).not.toContain(georgian);
  });

  it("returns [] for empty or whitespace queries", async () => {
    expect(await searchPeople("")).toEqual([]);
    expect(await searchPeople("   ")).toEqual([]);
  });

  it("returns summaries with item count and never an email", async () => {
    const results = await searchPeople(`ნუცა ${tag}`);
    const mine = results.find((p) => p.userId === georgian);
    expect(mine).toBeDefined();
    expect(mine!.itemCount).toBe(2);
    expect(mine!.displayName).toBe(`ნუცა ${tag}`);
    for (const r of results) {
      expect(Object.keys(r).sort()).toEqual(["displayName", "image", "itemCount", "userId"]);
    }
  });

  it("caps the result size at 20 by default", async () => {
    expect((await searchPeople(tag)).length).toBeLessThanOrEqual(20);
  });
});

describe("getPerson", () => {
  it("returns the profile and wishlist without an email", async () => {
    const p = await getPerson(georgian);
    expect(p).not.toBeNull();
    expect(p!.person.displayName).toBe(`ნუცა ${tag}`);
    expect(p!.wishlist.map((i) => i.name)).toEqual(["წიგნი", "ჩაი"]);
    expect(JSON.stringify(p)).not.toContain("@");
  });

  it("returns null for unknown or malformed ids instead of throwing", async () => {
    expect(await getPerson("00000000-0000-4000-8000-000000000000")).toBeNull();
    expect(await getPerson("garbage")).toBeNull();
  });
});

describe("updateDisplayName", () => {
  it("rejects empty and over-long names and updates the search key", async () => {
    expect((await updateDisplayName(latin, "   ")).ok).toBe(false);
    expect((await updateDisplayName(latin, "x".repeat(81))).ok).toBe(false);
    const ok = await updateDisplayName(latin, `Salome ${tag}`);
    expect(ok.ok).toBe(true);
    expect(await found("სალომე")).toContain(latin);
    expect(await found("tamar")).not.toContain(latin);
  });

  it("is a not_found for a user without a profile", async () => {
    const r = await updateDisplayName("00000000-0000-4000-8000-000000000000", "x");
    expect(r).toEqual({ ok: false, error: "not_found" });
  });
});
