import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db";
import { createTestUser } from "../helpers/fixtures";
import { addItem, deleteItem, moveItem, updateItem } from "@/server/wishlist/service";
import { listWishlist } from "@/server/wishlist/read";
import type { WishlistItemInput } from "@/contracts";

let a: string;
let b: string;

beforeAll(async () => {
  a = await createTestUser();
  b = await createTestUser();
});

afterAll(async () => {
  await pool.query("delete from profiles where user_id = any($1::uuid[])", [[a, b]]);
});

const names = async (u: string) => (await listWishlist(u)).map((i) => i.name);

describe("addItem validation", () => {
  it("accepts a name alone and appends at the end", async () => {
    const x = await addItem(a, { name: "  წიგნი  " });
    expect(x.ok && x.data).toMatchObject({ name: "წიგნი", note: null, url: null, priceGel: null });
    const y = await addItem(a, { name: "ჩაი", note: " მწვანე ", url: "https://example.com/tea?x=1", priceGel: 12.345 });
    expect(y.ok).toBe(true);
    if (y.ok) {
      expect(y.data.note).toBe("მწვანე");
      expect(y.data.priceGel).toBe(12.35);
      expect(y.data.position).toBeGreaterThan(x.ok ? x.data.position : -1);
    }
    expect(await names(a)).toEqual(["წიგნი", "ჩაი"]);
  });

  const bad: [string, WishlistItemInput, string][] = [
    ["empty name", { name: "   " }, "name"],
    ["name over 200", { name: "x".repeat(201) }, "name"],
    ["note over 1000", { name: "ok", note: "x".repeat(1001) }, "note"],
    ["javascript url", { name: "ok", url: "javascript:alert(1)" }, "url"],
    ["ftp url", { name: "ok", url: "ftp://example.com/x" }, "url"],
    ["not a url", { name: "ok", url: "not a url" }, "url"],
    ["relative url", { name: "ok", url: "/x" }, "url"],
    ["url over 2000", { name: "ok", url: "https://e.com/" + "a".repeat(2000) }, "url"],
    ["negative price", { name: "ok", priceGel: -1 }, "priceGel"],
    ["NaN price", { name: "ok", priceGel: Number.NaN }, "priceGel"],
    ["huge price", { name: "ok", priceGel: 1e9 }, "priceGel"],
  ];
  it.each(bad)("rejects %s", async (_label, input, field) => {
    const before = (await listWishlist(a)).length;
    const r = await addItem(a, input);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toBe("validation");
      expect(r.fieldErrors?.[field]).toBeTruthy();
    }
    expect((await listWishlist(a)).length).toBe(before);
  });

  it("treats blank optional fields as absent and allows price 0", async () => {
    const r = await addItem(a, { name: "ცარიელი", note: "  ", url: "", priceGel: 0 });
    expect(r.ok && r.data).toMatchObject({ note: null, url: null, priceGel: 0 });
  });

  it("rejects non-object input and non-string names at runtime", async () => {
    expect((await addItem(a, null as unknown as WishlistItemInput)).ok).toBe(false);
    expect((await addItem(a, { name: 5 } as unknown as WishlistItemInput)).ok).toBe(false);
  });
});

describe("updateItem / deleteItem ownership", () => {
  it("lets the owner edit and delete", async () => {
    const created = await addItem(b, { name: "ძველი" });
    if (!created.ok) throw new Error("setup");
    const upd = await updateItem(b, created.data.id, { name: "ახალი", url: "http://example.org" });
    expect(upd.ok && upd.data).toMatchObject({ name: "ახალი", url: "http://example.org" });
    expect((await deleteItem(b, created.data.id)).ok).toBe(true);
    expect(await names(b)).not.toContain("ახალი");
  });

  it("does not let another user edit or delete someone else's item", async () => {
    const mine = await addItem(a, { name: "A-ს ნივთი" });
    if (!mine.ok) throw new Error("setup");
    expect(await updateItem(b, mine.data.id, { name: "გატეხილი" })).toEqual({ ok: false, error: "not_found" });
    expect(await deleteItem(b, mine.data.id)).toEqual({ ok: false, error: "not_found" });
    expect(await moveItem(b, mine.data.id, "up")).toEqual({ ok: false, error: "not_found" });
    const item = (await listWishlist(a)).find((i) => i.id === mine.data.id);
    expect(item?.name).toBe("A-ს ნივთი");
  });

  it("answers not_found for unknown or malformed ids", async () => {
    expect(await deleteItem(a, "00000000-0000-4000-8000-000000000000")).toEqual({ ok: false, error: "not_found" });
    expect(await deleteItem(a, "nope")).toEqual({ ok: false, error: "not_found" });
    expect(await updateItem(a, "nope", { name: "x" })).toEqual({ ok: false, error: "not_found" });
  });

  it("validates input on update", async () => {
    const mine = await addItem(a, { name: "შესამოწმებელი" });
    if (!mine.ok) throw new Error("setup");
    const r = await updateItem(a, mine.data.id, { name: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("validation");
  });
});

describe("moveItem", () => {
  it("swaps neighbours, is a no-op at the edges, and keeps positions dense", async () => {
    const u = await createTestUser();
    try {
      const ids: string[] = [];
      for (const n of ["1", "2", "3"]) {
        const r = await addItem(u, { name: n });
        if (!r.ok) throw new Error("setup");
        ids.push(r.data.id);
      }
      expect((await moveItem(u, ids[2], "up")).ok).toBe(true);
      expect(await names(u)).toEqual(["1", "3", "2"]);
      expect((await moveItem(u, ids[0], "up")).ok).toBe(true); // edge: no-op
      expect(await names(u)).toEqual(["1", "3", "2"]);
      expect((await moveItem(u, ids[0], "down")).ok).toBe(true);
      expect(await names(u)).toEqual(["3", "1", "2"]);
      expect((await moveItem(u, ids[1], "down")).ok).toBe(true); // last item, no-op
      expect((await listWishlist(u)).map((i) => i.position)).toEqual([0, 1, 2]);
    } finally {
      await pool.query("delete from profiles where user_id = $1", [u]);
    }
  });

  it("recovers when concurrent adds produced tied positions", async () => {
    const u = await createTestUser();
    try {
      const results = await Promise.all(["x", "y", "z"].map((n) => addItem(u, { name: n })));
      expect(results.every((r) => r.ok)).toBe(true);
      const list = await listWishlist(u);
      await moveItem(u, list[list.length - 1].id, "up");
      const after = await listWishlist(u);
      expect(new Set(after.map((i) => i.position)).size).toBe(3);
      expect(after.map((i) => i.id)).not.toEqual(list.map((i) => i.id));
    } finally {
      await pool.query("delete from profiles where user_id = $1", [u]);
    }
  });
});
