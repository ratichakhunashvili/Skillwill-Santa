// The scheduled draw check skips the database only while nothing can be due.
import { afterAll, describe, expect, it } from "vitest";
import { canSkipDueCheck, forgetNextDue, rememberNextDue } from "@/server/draw/next-due";
import { pool } from "@/server/db";
import { createTestAdmin } from "../helpers/fixtures";
import { cleanupEvents, makeEvent } from "../events/_helpers";

afterAll(cleanupEvents);

describe("next-due cache", () => {
  it("never skips without a cached time", async () => {
    await forgetNextDue();
    expect(await canSkipDueCheck()).toBe(false);
  });

  it("skips before the earliest open draw and not after it", async () => {
    await makeEvent(await createTestAdmin());
    await rememberNextDue();
    const { rows } = await pool.query<{ at: Date }>("select min(draw_at) as at from events where status = 'open'");
    const at = new Date(rows[0].at).getTime();
    expect(await canSkipDueCheck(at - 60_000)).toBe(true);
    expect(await canSkipDueCheck(at + 1)).toBe(false);
  });

  it("creating an event clears the cached time (the next draw may now be earlier)", async () => {
    await rememberNextDue();
    expect(await canSkipDueCheck(Date.now())).toBe(true);
    await makeEvent(await createTestAdmin());
    expect(await canSkipDueCheck(Date.now())).toBe(false);
  });
});
