import { afterAll, describe, expect, it } from "vitest";
import { MAX_CAPACITY } from "@/contracts";
import { createTestAdmin, createTestUser, createTestUsers } from "../helpers/fixtures";
import {
  DAY,
  addDays,
  cleanupEvents,
  eventInput,
  eventRow,
  localIn,
  makeEvent,
  memberCount,
  setDrawAtPast,
  trackEvent,
} from "./_helpers";
import {
  createEvent,
  getEventForViewer,
  getEventPreview,
  joinEvent,
  leaveEvent,
  listMyEvents,
  removeMember,
  updateEvent,
} from "@/server/events/service";
import { runDraw } from "@/server/draw/run-draw";
import { parseTbilisiLocal } from "@/lib/tbilisi";
import type { ActionResult } from "@/contracts";

afterAll(cleanupEvents);

function errorOf(res: ActionResult<unknown>): string | null {
  return res.ok ? null : res.error;
}

describe("createEvent", () => {
  it("an admin creates an open event, becomes its host but is not auto-joined", async () => {
    const host = await createTestAdmin("მასპინძელი");
    const input = eventInput({ capacity: 5, budgetGel: 49.999 });
    const res = await createEvent(host, input);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    trackEvent(res.data.eventId);
    expect(res.data.joinCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

    const detail = await getEventForViewer(host, res.data.eventId);
    expect(detail).not.toBeNull();
    expect(detail!.isHost).toBe(true);
    expect(detail!.isMember).toBe(false);
    expect(detail!.status).toBe("open");
    expect(detail!.memberCount).toBe(0);
    expect(detail!.members).toEqual([]);
    expect(detail!.pickupNote).toBeNull();
    expect(detail!.joinCode).toBe(res.data.joinCode);
    expect(detail!.budgetGel).toBe(50);
    expect(detail!.capacity).toBe(5);
    expect(detail!.exchangeDate).toBe(input.exchangeDate);
    expect(detail!.drawAt).toBe(parseTbilisiLocal(input.drawAtLocal).toISOString());
    expect(detail!.recipient).toBeNull();
    expect(detail!.drawnAt).toBeNull();
  });

  it("rejects a draw time in the past", async () => {
    const host = await createTestAdmin();
    const res = await createEvent(host, eventInput({ drawAtLocal: localIn(-60_000) }));
    expect(errorOf(res)).toBe("draw_time_in_past");
  });

  it("rejects an exchange date before the draw date (compared in Tbilisi)", async () => {
    const host = await createTestAdmin();
    const drawAtLocal = localIn(10 * DAY);
    const res = await createEvent(
      host,
      eventInput({ drawAtLocal, exchangeDate: addDays(drawAtLocal.slice(0, 10), -1) }),
    );
    expect(errorOf(res)).toBe("exchange_before_draw");
  });

  it("allows the exchange on the draw day even when the UTC date is the day before", async () => {
    const host = await createTestAdmin();
    // 02:00 Tbilisi is 22:00 UTC on the previous day.
    const day = localIn(20 * DAY).slice(0, 10);
    const drawAtLocal = `${day}T02:00`;
    const res = await createEvent(host, eventInput({ drawAtLocal, exchangeDate: day }));
    expect(res.ok).toBe(true);
    if (res.ok) trackEvent(res.data.eventId);
  });

  it.each([
    ["capacity 2", { capacity: 2 }, "capacity"],
    ["capacity above the maximum", { capacity: MAX_CAPACITY + 1 }, "capacity"],
    ["capacity 3.5", { capacity: 3.5 }, "capacity"],
    ["budget 0", { budgetGel: 0 }, "budgetGel"],
    ["budget negative", { budgetGel: -5 }, "budgetGel"],
    ["budget NaN", { budgetGel: Number.NaN }, "budgetGel"],
    ["blank name", { name: "   " }, "name"],
    ["name too long", { name: "ა".repeat(121) }, "name"],
    ["bad draw time", { drawAtLocal: "2026-12-24 20:00" }, "drawAtLocal"],
    ["bad exchange date", { exchangeDate: "2026-02-30" }, "exchangeDate"],
  ] as const)("returns validation for %s", async (_label, over, field) => {
    const host = await createTestAdmin();
    const res = await createEvent(host, eventInput(over as never));
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toBe("validation");
    expect(res.fieldErrors?.[field]).toBeTruthy();
  });

  it("survives a non-object input without throwing", async () => {
    const host = await createTestAdmin();
    const res = await createEvent(host, null as never);
    expect(errorOf(res)).toBe("validation");
  });
});

describe("getEventPreview", () => {
  it("finds an event by code (case and spaces tolerated) and hides nothing secret", async () => {
    const host = await createTestUser("ნინო");
    const { eventId, joinCode } = await makeEvent(host, { capacity: 4 });
    const preview = await getEventPreview(` ${joinCode.toLowerCase()} `);
    expect(preview).toMatchObject({ id: eventId, capacity: 4, memberCount: 1, status: "open" });
    // v2: no organiser name either.
    expect(Object.keys(preview!).sort()).toEqual(
      ["budgetGel", "capacity", "drawAt", "exchangeDate", "id", "memberCount", "name", "status"].sort(),
    );
    expect(JSON.stringify(preview)).not.toContain("ნინო");
    expect(await getEventPreview("ZZZZZZ")).toBeNull();
    expect(await getEventPreview("bad!")).toBeNull();
  });
});

describe("joinEvent", () => {
  it("is idempotent: joining twice keeps one seat", async () => {
    const [host, u] = await createTestUsers(2);
    const { eventId, joinCode } = await makeEvent(host);
    const first = await joinEvent(u, joinCode);
    const second = await joinEvent(u, joinCode.toLowerCase());
    expect(first).toEqual({ ok: true, data: { eventId, alreadyMember: false } });
    expect(second).toEqual({ ok: true, data: { eventId, alreadyMember: true } });
    expect(await memberCount(eventId)).toBe(2);
    // The host re-opening the invite does not take a seat either.
    expect(await joinEvent(host, joinCode)).toEqual({ ok: true, data: { eventId, alreadyMember: true } });
    expect(await memberCount(eventId)).toBe(2);
  });

  it("returns not_found for an unknown or malformed code", async () => {
    const u = await createTestUser();
    expect(errorOf(await joinEvent(u, "ZZZZZZ"))).toBe("not_found");
    expect(errorOf(await joinEvent(u, "'; drop table events; --"))).toBe("not_found");
  });

  it("rejects joins when full, but an existing member re-opening the invite is fine", async () => {
    const [host, a, b, c] = await createTestUsers(4);
    const { eventId, joinCode } = await makeEvent(host, { capacity: 3 });
    expect((await joinEvent(a, joinCode)).ok).toBe(true);
    expect((await joinEvent(b, joinCode)).ok).toBe(true);
    expect(errorOf(await joinEvent(c, joinCode))).toBe("event_full");
    expect(await joinEvent(a, joinCode)).toEqual({ ok: true, data: { eventId, alreadyMember: true } });
    expect(await memberCount(eventId)).toBe(3);
  });

  it("last seat race: exactly one of two simultaneous joins wins", async () => {
    const [host, m, x, y] = await createTestUsers(4);
    const { eventId, joinCode } = await makeEvent(host, { capacity: 3 });
    expect((await joinEvent(m, joinCode)).ok).toBe(true);

    const results = await Promise.all([joinEvent(x, joinCode), joinEvent(y, joinCode)]);
    const oks = results.filter((r) => r.ok);
    const fulls = results.filter((r) => !r.ok && r.error === "event_full");
    expect(oks).toHaveLength(1);
    expect(fulls).toHaveLength(1);
    expect(await memberCount(eventId)).toBe(3);
  });

  it("many racers for two seats: exactly two win", async () => {
    const host = await createTestUser();
    const racers = await createTestUsers(5);
    const { eventId, joinCode } = await makeEvent(host, { capacity: 3 });
    const results = await Promise.all(racers.map((u) => joinEvent(u, joinCode)));
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    expect(results.filter((r) => !r.ok && r.error === "event_full")).toHaveLength(3);
    expect(await memberCount(eventId)).toBe(3);
  });

  it("the same user joining twice at once takes one seat", async () => {
    const [host, u] = await createTestUsers(2);
    const { eventId, joinCode } = await makeEvent(host);
    const results = await Promise.all([joinEvent(u, joinCode), joinEvent(u, joinCode)]);
    expect(results.every((r) => r.ok)).toBe(true);
    const already = results.map((r) => (r.ok ? r.data.alreadyMember : null)).sort();
    expect(already).toEqual([false, true]);
    expect(await memberCount(eventId)).toBe(2);
  });

  it("late join: after draw_at (DB clock) with no draw run -> deadline_passed", async () => {
    const [host, a, late] = await createTestUsers(3);
    const { eventId, joinCode } = await makeEvent(host);
    expect((await joinEvent(a, joinCode)).ok).toBe(true);
    await setDrawAtPast(eventId);
    expect(errorOf(await joinEvent(late, joinCode))).toBe("deadline_passed");
    expect((await eventRow(eventId)).status).toBe("open");
    expect(await memberCount(eventId)).toBe(2);
  });

  it("after a draw -> event_closed; an existing member still gets alreadyMember", async () => {
    const [host, a, b, late] = await createTestUsers(4);
    const { eventId, joinCode } = await makeEvent(host);
    await joinEvent(a, joinCode);
    await joinEvent(b, joinCode);
    expect(await runDraw(eventId, "manual", host)).toEqual({ outcome: "drawn", participantCount: 3 });
    expect(errorOf(await joinEvent(late, joinCode))).toBe("event_closed");
    expect(await joinEvent(a, joinCode)).toEqual({ ok: true, data: { eventId, alreadyMember: true } });
  });
});

describe("leaveEvent / removeMember", () => {
  it("a member can leave while open; so can the admin host, who joined voluntarily (v2)", async () => {
    const [host, a, stranger] = await createTestUsers(3);
    const { eventId, joinCode } = await makeEvent(host);
    await joinEvent(a, joinCode);
    expect(await leaveEvent(a, eventId)).toEqual({ ok: true, data: undefined });
    expect(await memberCount(eventId)).toBe(1);
    expect(await leaveEvent(host, eventId)).toEqual({ ok: true, data: undefined });
    expect(await memberCount(eventId)).toBe(0);
    expect(errorOf(await leaveEvent(host, eventId))).toBe("not_found");
    expect(errorOf(await leaveEvent(stranger, eventId))).toBe("not_found");
    expect(errorOf(await leaveEvent(a, "not-a-uuid"))).toBe("not_found");
  });

  it("leave is rejected after the cutoff and after the draw", async () => {
    const [host, a, b, c] = await createTestUsers(4);
    const ev1 = await makeEvent(host);
    await joinEvent(a, ev1.joinCode);
    await setDrawAtPast(ev1.eventId);
    expect(errorOf(await leaveEvent(a, ev1.eventId))).toBe("deadline_passed");

    const ev2 = await makeEvent(host);
    await joinEvent(a, ev2.joinCode);
    await joinEvent(b, ev2.joinCode);
    await joinEvent(c, ev2.joinCode);
    await runDraw(ev2.eventId, "manual", host);
    expect(errorOf(await leaveEvent(a, ev2.eventId))).toBe("event_closed");
    expect(await memberCount(ev2.eventId)).toBe(4);
  });

  it("only admins remove members, never themselves, only while open", async () => {
    const [host, a, b, c, stranger] = await createTestUsers(5);
    const { eventId, joinCode } = await makeEvent(host);
    for (const u of [a, b, c]) await joinEvent(u, joinCode);

    expect(errorOf(await removeMember(a, eventId, b))).toBe("forbidden");
    expect(errorOf(await removeMember(host, eventId, host))).toBe("forbidden");
    expect(errorOf(await removeMember(host, eventId, stranger))).toBe("not_found");
    expect(await removeMember(host, eventId, c)).toEqual({ ok: true, data: undefined });
    expect(await memberCount(eventId)).toBe(3);

    await runDraw(eventId, "manual", host);
    expect(errorOf(await removeMember(host, eventId, b))).toBe("event_closed");
    expect(await memberCount(eventId)).toBe(3);
  });
});

describe("updateEvent", () => {
  it("lets an admin edit settings while open, including the pickup note", async () => {
    const host = await createTestUser();
    const { eventId } = await makeEvent(host);
    const input = eventInput({
      name: "ახალი სახელი",
      budgetGel: 80,
      capacity: 20,
      drawAtLocal: localIn(14 * DAY),
      pickupNote: " მე-3 სართული, მისაღები ",
    });
    expect(await updateEvent(host, eventId, input)).toEqual({ ok: true, data: undefined });
    const d = await getEventForViewer(host, eventId);
    expect(d).toMatchObject({
      name: "ახალი სახელი",
      budgetGel: 80,
      capacity: 20,
      exchangeDate: input.exchangeDate,
      pickupNote: "მე-3 სართული, მისაღები",
    });
    // Omitting pickupNote keeps it; an empty one clears it; over 300 characters is rejected.
    expect((await updateEvent(host, eventId, { ...input, pickupNote: undefined })).ok).toBe(true);
    expect((await getEventForViewer(host, eventId))!.pickupNote).toBe("მე-3 სართული, მისაღები");
    expect(errorOf(await updateEvent(host, eventId, { ...input, pickupNote: "ა".repeat(301) }))).toBe("validation");
    expect((await updateEvent(host, eventId, { ...input, pickupNote: "  " })).ok).toBe(true);
    expect((await getEventForViewer(host, eventId))!.pickupNote).toBeNull();
    expect(d!.drawAt).toBe(parseTbilisiLocal(input.drawAtLocal).toISOString());
  });

  it("enforces admin-only, capacity >= members, dates and open status", async () => {
    const [host, a, b, c] = await createTestUsers(4);
    const { eventId, joinCode } = await makeEvent(host);
    for (const u of [a, b, c]) await joinEvent(u, joinCode);

    expect(errorOf(await updateEvent(a, eventId, eventInput()))).toBe("forbidden");
    expect(errorOf(await updateEvent(host, eventId, eventInput({ capacity: 3 })))).toBe("capacity_below_members");
    expect((await updateEvent(host, eventId, eventInput({ capacity: 4 }))).ok).toBe(true);
    expect(errorOf(await updateEvent(host, eventId, eventInput({ drawAtLocal: localIn(-60_000) })))).toBe(
      "draw_time_in_past",
    );
    const drawAtLocal = localIn(5 * DAY);
    expect(
      errorOf(
        await updateEvent(host, eventId, eventInput({ drawAtLocal, exchangeDate: addDays(drawAtLocal.slice(0, 10), -1) })),
      ),
    ).toBe("exchange_before_draw");
    expect(errorOf(await updateEvent(host, eventId, eventInput({ capacity: 0 })))).toBe("validation");
    expect(errorOf(await updateEvent(host, "00000000-0000-0000-0000-000000000000", eventInput()))).toBe("not_found");

    await runDraw(eventId, "manual", host);
    expect(errorOf(await updateEvent(host, eventId, eventInput()))).toBe("event_closed");
  });

  it("cannot postpone an event whose cutoff has already passed", async () => {
    const host = await createTestUser();
    const { eventId } = await makeEvent(host);
    await setDrawAtPast(eventId);
    expect(errorOf(await updateEvent(host, eventId, eventInput()))).toBe("deadline_passed");
  });
});

describe("member views", () => {
  it("getEventForViewer returns null for non-members and malformed ids", async () => {
    const [host, stranger] = await createTestUsers(2);
    const { eventId } = await makeEvent(host);
    expect(await getEventForViewer(stranger, eventId)).toBeNull();
    expect(await getEventForViewer(host, "abc")).toBeNull();
    expect(await getEventForViewer(host, "00000000-0000-0000-0000-000000000000")).toBeNull();
  });

  it("listMyEvents: a non-admin sees only joined events; an admin sees every event with host/member flags", async () => {
    const [host, a, other] = await createTestUsers(3);
    const ev1 = await makeEvent(host);
    const ev2 = await makeEvent(other);
    const ev3 = await makeEvent(other);
    await joinEvent(a, ev1.joinCode);
    await joinEvent(a, ev2.joinCode);

    const mine = await listMyEvents(a);
    expect(mine.map((e) => e.id).sort()).toEqual([ev1.eventId, ev2.eventId].sort());
    const e1 = mine.find((e) => e.id === ev1.eventId)!;
    expect(e1).toMatchObject({ isHost: false, isMember: true, memberCount: 2, status: "open", recipient: null });

    const hosts = await listMyEvents(host); // host is an admin (makeEvent grants it)
    const byId = new Map(hosts.map((e) => [e.id, e]));
    expect(byId.get(ev1.eventId)).toMatchObject({ isHost: true, isMember: true });
    expect(byId.get(ev2.eventId)).toMatchObject({ isHost: false, isMember: false, recipient: null });
    expect(byId.get(ev3.eventId)).toMatchObject({ isHost: false, isMember: false });
  });
});
