// resetDraw() refuses a database with real sign-ups, which matters here: startNewRound deletes everyone.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "@/server/db";
import { runDraw, startNewRound } from "@/server/santa/draw";
import { getEventInfo, saveEventInfo } from "@/server/santa/event";
import { join, removeParticipant } from "@/server/santa/participants";
import { joinUser, makeAdmin, makeUser, resetDraw } from "./helpers";

const info = { budget: "50 ₾", drawDay: "17 დეკემბერი", handOver: "21 დეკემბერი" };

let before: Awaited<ReturnType<typeof getEventInfo>>;

beforeEach(async () => {
  await resetDraw();
  before ??= await getEventInfo();
});

afterAll(async () => {
  await resetDraw();
  if (before) {
    await pool.query("update draw_state set budget = $1, draw_day = $2, hand_over = $3", [
      before.budget,
      before.drawDay,
      before.handOver,
    ]);
  }
  await pool.end();
});

const count = async (table: "participants" | "removed") =>
  (await pool.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0].n;

describe("saveEventInfo", () => {
  it("lets an admin change what participants see", async () => {
    const admin = await makeAdmin();
    expect(await saveEventInfo(admin, { ...info, budget: "  50 ₾  " })).toEqual({ ok: true });
    expect(await getEventInfo()).toEqual(info);
  });

  it("accepts an empty line, which hides it", async () => {
    const admin = await makeAdmin();
    expect(await saveEventInfo(admin, { ...info, handOver: "" })).toEqual({ ok: true });
    expect((await getEventInfo()).handOver).toBe("");
  });

  it("is for admins only", async () => {
    const stored = await getEventInfo();
    expect(await saveEventInfo(makeUser().id, info)).toEqual({ ok: false, error: "forbidden" });
    expect(await getEventInfo()).toEqual(stored);
  });

  it.each([null, {}, { ...info, budget: 50 }, { ...info, handOver: "ა".repeat(101) }])(
    "refuses %j",
    async (bad) => {
      const admin = await makeAdmin();
      expect(await saveEventInfo(admin, bad)).toEqual({ ok: false, error: "validation" });
    },
  );
});

describe("startNewRound", () => {
  it("clears everyone and the draw, but keeps admins and the event details", async () => {
    const admin = await makeAdmin();
    await saveEventInfo(admin, info);
    const gone = await joinUser();
    await removeParticipant(admin, gone.id);
    await joinUser();
    await joinUser();
    await joinUser();
    expect(await runDraw(admin)).toEqual({ ok: true });

    expect(await startNewRound(admin)).toEqual({ ok: true });

    expect(await count("participants")).toBe(0);
    expect(await count("removed")).toBe(0);
    expect((await pool.query("select drawn_at from draw_state")).rows[0].drawn_at).toBeNull();
    expect(await getEventInfo()).toEqual(info);
    // The same people, removed ones included, can join the new round, and the admin can still run it.
    expect(await join(gone, { firstName: "ნინო", lastName: "ბერიძე", groupName: "" })).toEqual({ ok: true });
    expect(await runDraw(admin)).toEqual({ ok: false, error: "too_few" });
  });

  it("is for admins only", async () => {
    await joinUser();
    expect(await startNewRound(makeUser().id)).toEqual({ ok: false, error: "forbidden" });
    expect(await count("participants")).toBe(1);
  });
});
