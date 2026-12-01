import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { pool } from "@/server/db";
import { ensureProfile, fallbackName } from "@/server/auth/profile";

const ids: string[] = [];
const fresh = () => {
  const id = randomUUID();
  ids.push(id);
  return id;
};

afterAll(async () => {
  await pool.query("delete from profiles where user_id = any($1::uuid[])", [ids]);
});

describe("fallbackName", () => {
  it("prefers the session name, then the email local part, never exceeding 80 chars", () => {
    expect(fallbackName("  ნუცა ", "n@x.ge")).toBe("ნუცა");
    expect(fallbackName("", "nutsa.b@x.ge")).toBe("nutsa.b");
    expect(fallbackName(null, "")).toBe("მომხმარებელი");
    expect(Array.from(fallbackName("ა".repeat(200), "n@x.ge")).length).toBe(80);
  });
});

describe("ensureProfile", () => {
  it("creates the profile with a search key on first sight", async () => {
    const id = fresh();
    const u = await ensureProfile({ id, name: "ნუცა", email: "nutsa@example.com", image: null });
    expect(u).toEqual({ id, name: "ნუცა", email: "nutsa@example.com", image: null });
    const { rows } = await pool.query("select display_name, search_key from profiles where user_id = $1", [id]);
    expect(rows[0].display_name).toBe("ნუცა");
    expect(rows[0].search_key).toContain("nutsa");
  });

  it("falls back to the email local part when the session has no name", async () => {
    const id = fresh();
    const u = await ensureProfile({ id, name: "", email: "someone@example.com", image: null });
    expect(u.name).toBe("someone");
  });

  it("never overwrites an edited display name but follows the image", async () => {
    const id = fresh();
    await ensureProfile({ id, name: "Old", email: "o@example.com", image: null });
    await pool.query("update profiles set display_name = 'Edited' where user_id = $1", [id]);
    const u = await ensureProfile({ id, name: "Old", email: "o@example.com", image: "https://img.example/a.png" });
    expect(u.name).toBe("Edited");
    expect(u.image).toBe("https://img.example/a.png");
    const { rows } = await pool.query("select image from profiles where user_id = $1", [id]);
    expect(rows[0].image).toBe("https://img.example/a.png");
  });

  it("is safe when two requests create the same profile at once", async () => {
    const id = fresh();
    const [a, b] = await Promise.all([
      ensureProfile({ id, name: "Race", email: "r@example.com", image: null }),
      ensureProfile({ id, name: "Race", email: "r@example.com", image: null }),
    ]);
    expect(a.name).toBe("Race");
    expect(b.name).toBe("Race");
  });
});
