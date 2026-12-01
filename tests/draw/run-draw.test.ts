import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db";
import { createTestUser, createTestUsers } from "../helpers/fixtures";
import { cleanupEvents, eventRow, makeEvent, memberCount, setDrawAtPast } from "../events/_helpers";
import { getEventForViewer, joinEvent, listMyEvents } from "@/server/events/service";
import { runDraw, runDueDraws } from "@/server/draw/run-draw";
import type { UUID } from "@/contracts";

// tests/draw may read the assignments table directly to verify the draw itself;
// application code outside src/server/draw/** never does (see assignment.test.ts).
async function pairs(eventId: UUID): Promise<{ giver_id: string; receiver_id: string }[]> {
  const { rows } = await pool.query(
    "select giver_id, receiver_id from assignments where event_id = $1 order by giver_id",
    [eventId],
  );
  return rows;
}

async function eventWithMembers(n: number, over = {}): Promise<{ eventId: UUID; host: UUID; members: UUID[]; joinCode: string }> {
  const users = await createTestUsers(n);
  const [host, ...rest] = users;
  const { eventId, joinCode } = await makeEvent(host, over);
  for (const u of rest) {
    const r = await joinEvent(u, joinCode);
    if (!r.ok) throw new Error(`join failed: ${r.error}`);
  }
  return { eventId, host, members: users, joinCode };
}

function expectValidDerangement(rows: { giver_id: string; receiver_id: string }[], members: UUID[]) {
  expect(rows).toHaveLength(members.length);
  expect(new Set(rows.map((r) => r.giver_id))).toEqual(new Set(members));
  expect(new Set(rows.map((r) => r.receiver_id))).toEqual(new Set(members));
  for (const r of rows) expect(r.giver_id).not.toBe(r.receiver_id);
}

afterAll(cleanupEvents);

describe("runDraw", () => {
  it("returns not_found for unknown or malformed ids", async () => {
    expect(await runDraw("00000000-0000-0000-0000-000000000000", "manual", "00000000-0000-0000-0000-000000000000")).toEqual({
      outcome: "not_found",
    });
    expect(await runDraw("nope", "scheduled")).toEqual({ outcome: "not_found" });
  });

  it("manual by a non-admin (or without an actor) -> forbidden", async () => {
    const { eventId, members } = await eventWithMembers(3);
    expect(await runDraw(eventId, "manual", members[1])).toEqual({ outcome: "forbidden" });
    expect(await runDraw(eventId, "manual")).toEqual({ outcome: "forbidden" });
    expect((await eventRow(eventId)).status).toBe("open");
    expect(await pairs(eventId)).toEqual([]);
  });

  it("manual with 2 members -> too_few; the event stays open and joining still works", async () => {
    const { eventId, host, joinCode } = await eventWithMembers(2);
    expect(await runDraw(eventId, "manual", host)).toEqual({ outcome: "too_few", participantCount: 2 });
    expect((await eventRow(eventId)).status).toBe("open");
    const late = await createTestUser();
    expect((await joinEvent(late, joinCode)).ok).toBe(true);
    expect(await memberCount(eventId)).toBe(3);
  });

  it("scheduled/lazy before draw_at -> not_due", async () => {
    const { eventId } = await eventWithMembers(3);
    expect(await runDraw(eventId, "scheduled")).toEqual({ outcome: "not_due" });
    expect(await runDraw(eventId, "lazy")).toEqual({ outcome: "not_due" });
    expect((await eventRow(eventId)).status).toBe("open");
  });

  it("scheduled past the cutoff with 2 members -> cancelled_too_few, later joins rejected", async () => {
    const { eventId, joinCode } = await eventWithMembers(2);
    await setDrawAtPast(eventId);
    expect(await runDraw(eventId, "scheduled")).toEqual({ outcome: "cancelled_too_few", participantCount: 2 });
    const row = await eventRow(eventId);
    expect(row.status).toBe("cancelled_too_few");
    expect(row.closed_at).not.toBeNull();
    expect(row.drawn_at).toBeNull();
    expect(await runDraw(eventId, "scheduled")).toEqual({ outcome: "already_cancelled" });
    const late = await createTestUser();
    const res = await joinEvent(late, joinCode);
    expect(res.ok ? null : res.error).toBe("event_closed");
  });

  it("scheduled past the cutoff with enough members -> drawn, valid derangement", async () => {
    const { eventId, members } = await eventWithMembers(5);
    await setDrawAtPast(eventId);
    expect(await runDraw(eventId, "scheduled")).toEqual({ outcome: "drawn", participantCount: 5 });
    const row = await eventRow(eventId);
    expect(row.status).toBe("drawn");
    expect(row.drawn_at).not.toBeNull();
    expect(row.closed_at).not.toBeNull();
    expectValidDerangement(await pairs(eventId), members);
  });

  it("manual + scheduled together: exactly one draw, the rest already_drawn, assignments never change", async () => {
    const { eventId, host, members } = await eventWithMembers(6);
    await setDrawAtPast(eventId);

    const results = await Promise.all([
      ...Array.from({ length: 5 }, () => runDraw(eventId, "manual", host)),
      ...Array.from({ length: 5 }, () => runDraw(eventId, "scheduled")),
    ]);
    expect(results.filter((r) => r.outcome === "drawn")).toEqual([{ outcome: "drawn", participantCount: 6 }]);
    expect(results.filter((r) => r.outcome === "already_drawn")).toHaveLength(9);

    const before = await pairs(eventId);
    expectValidDerangement(before, members);

    await runDueDraws();
    expect(await runDraw(eventId, "manual", host)).toEqual({ outcome: "already_drawn" });
    expect(await runDraw(eventId, "lazy")).toEqual({ outcome: "already_drawn" });
    expect(await pairs(eventId)).toEqual(before);
  });

  it("includes participants with empty wishlists", async () => {
    const { eventId, host, members } = await eventWithMembers(4);
    // Give only the host a wishlist item; the other three have none.
    await pool.query("insert into wishlist_items (owner_id, name) values ($1, 'წიგნი')", [host]);
    expect(await runDraw(eventId, "manual", host)).toEqual({ outcome: "drawn", participantCount: 4 });
    expectValidDerangement(await pairs(eventId), members);
  });

  it("an early manual draw closes joining immediately", async () => {
    const { eventId, host, joinCode } = await eventWithMembers(3);
    expect(await runDraw(eventId, "manual", host)).toEqual({ outcome: "drawn", participantCount: 3 });
    expect((await eventRow(eventId)).status).toBe("drawn");
    const late = await createTestUser();
    const res = await joinEvent(late, joinCode);
    expect(res.ok ? null : res.error).toBe("event_closed");
  });

  it("join racing a draw: the joiner is either a participant or rejected, never half-in", async () => {
    const { eventId, host, members, joinCode } = await eventWithMembers(3);
    const late = await createTestUser();
    const [joinRes, drawRes] = await Promise.all([joinEvent(late, joinCode), runDraw(eventId, "manual", host)]);
    expect(drawRes.outcome).toBe("drawn");
    const rows = await pairs(eventId);
    if (joinRes.ok) {
      expectValidDerangement(rows, [...members, late]);
    } else {
      expect(joinRes.error).toBe("event_closed");
      expectValidDerangement(rows, members);
    }
  });
});

describe("lazy draw on page load", () => {
  it("getEventForViewer performs the due draw and shows the caller's recipient", async () => {
    const { eventId, members } = await eventWithMembers(3);
    await setDrawAtPast(eventId);
    const detail = await getEventForViewer(members[1], eventId);
    expect(detail?.status).toBe("drawn");
    expect(detail?.drawnAt).not.toBeNull();
    expect(detail?.recipient).not.toBeNull();
    expect(detail!.recipient!.userId).not.toBe(members[1]);
  });

  it("listMyEvents performs due draws (and cancels under-filled events)", async () => {
    const { eventId, members } = await eventWithMembers(2);
    await setDrawAtPast(eventId);
    const list = await listMyEvents(members[1]);
    const mine = list.find((e) => e.id === eventId);
    expect(mine?.status).toBe("cancelled_too_few");
    expect(mine?.recipient).toBeNull();
  });
});

describe("runDueDraws", () => {
  it("processes due events and returns counts only", async () => {
    const a = await eventWithMembers(3);
    const b = await eventWithMembers(2);
    const notDue = await eventWithMembers(3);
    await setDrawAtPast(a.eventId);
    await setDrawAtPast(b.eventId);

    const res = await runDueDraws();
    // Other leftover due events on the shared dev branch may be processed too, so only
    // the shape and our own events are asserted.
    expect(Object.keys(res).sort()).toEqual(["cancelled", "drawn", "failed", "processed"]);
    for (const v of Object.values(res)) expect(typeof v).toBe("number");

    expect((await eventRow(a.eventId)).status).toBe("drawn");
    expect((await eventRow(b.eventId)).status).toBe("cancelled_too_few");
    expect((await eventRow(notDue.eventId)).status).toBe("open");

    // A retried run changes nothing.
    const before = await pairs(a.eventId);
    await runDueDraws();
    expect(await pairs(a.eventId)).toEqual(before);
    expect((await eventRow(b.eventId)).status).toBe("cancelled_too_few");
  });

  it("two overlapping scheduled runs draw an event once", async () => {
    const { eventId, members } = await eventWithMembers(4);
    await setDrawAtPast(eventId);
    await Promise.all([runDueDraws(), runDueDraws()]);
    expect((await eventRow(eventId)).status).toBe("drawn");
    expectValidDerangement(await pairs(eventId), members);
  });
});
