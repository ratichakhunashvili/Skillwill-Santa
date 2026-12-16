import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "@/server/db";
import { redoDraw, runDraw } from "@/server/santa/draw";
import { getView, join } from "@/server/santa/participants";
import { joinUser, makeAdmin, makeUser, resetDraw } from "./helpers";

beforeEach(resetDraw);
afterAll(resetDraw);

const NAMES = ["ანა", "ბექა", "გია", "დეა", "ელა"];

async function joinFive() {
  const users = [];
  for (const first of NAMES) users.push({ first, ...(await joinUser(first, "ტესტი")) });
  return users;
}

async function pairs(): Promise<{ user_id: string; receiver_id: string | null }[]> {
  const { rows } = await pool.query("select user_id, receiver_id from participants");
  return rows;
}

function expectCompleteDraw(rows: { user_id: string; receiver_id: string | null }[]) {
  const receivers = rows.map((r) => r.receiver_id);
  expect(receivers).not.toContain(null);
  expect(new Set(receivers).size).toBe(rows.length);
  expect(new Set(receivers)).toEqual(new Set(rows.map((r) => r.user_id)));
  for (const r of rows) expect(r.receiver_id).not.toBe(r.user_id);
}

describe("runDraw", () => {
  it("is for admins only", async () => {
    const [user] = await joinFive();
    expect(await runDraw(user.id)).toEqual({ ok: false, error: "forbidden" });
    expect(await redoDraw(user.id)).toEqual({ ok: false, error: "forbidden" });
  });

  it("needs at least 3 participants", async () => {
    const admin = await makeAdmin();
    await joinUser();
    await joinUser();
    expect(await runDraw(admin)).toEqual({ ok: false, error: "too_few" });
    expect((await pairs()).map((r) => r.receiver_id)).toEqual([null, null]);
  });

  it("gives everyone one recipient, never themselves", async () => {
    const admin = await makeAdmin();
    await joinFive();
    expect(await runDraw(admin)).toEqual({ ok: true });
    expectCompleteDraw(await pairs());
  });

  it("produces one result when pressed twice at once", async () => {
    const admin = await makeAdmin();
    await joinFive();
    const results = await Promise.all([runDraw(admin), runDraw(admin)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, error: "draw_done" });
    expectCompleteDraw(await pairs());
  });

  it("never leaves a late joiner half in", async () => {
    const admin = await makeAdmin();
    await joinFive();
    const late = makeUser();
    const [drawn, joined] = await Promise.all([
      runDraw(admin),
      join(late, { firstName: "ვახო", lastName: "ტესტი", groupName: "" }),
    ]);
    expect(drawn).toEqual({ ok: true });
    const rows = await pairs();
    expectCompleteDraw(rows);
    expect(rows.some((r) => r.user_id === late.id)).toBe(joined.ok);
    if (!joined.ok) expect(joined.error).toBe("draw_done");
  });

  it("shows each person exactly their own recipient", async () => {
    const admin = await makeAdmin();
    const users = await joinFive();
    await runDraw(admin);
    const nameOf = new Map(users.map((u) => [u.id, u.first]));
    for (const row of await pairs()) {
      const view = await getView(row.user_id);
      expect(view.state).toBe("drawn");
      if (view.state === "drawn") expect(view.recipient.firstName).toBe(nameOf.get(row.receiver_id!));
    }
  });
});

describe("redoDraw", () => {
  it("clears every pair and reopens joining", async () => {
    const admin = await makeAdmin();
    await joinFive();
    expect(await redoDraw(admin)).toEqual({ ok: false, error: "not_drawn" });
    await runDraw(admin);
    expect(await redoDraw(admin)).toEqual({ ok: true });
    expect((await pairs()).every((r) => r.receiver_id === null)).toBe(true);
    await joinUser("ზურა", "ტესტი");
    expect(await runDraw(admin)).toEqual({ ok: true });
    expectCompleteDraw(await pairs());
  });
});
