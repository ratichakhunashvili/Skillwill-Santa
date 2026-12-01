// Regression tests for the v2 independent review's findings.
import { afterAll, describe, expect, it } from "vitest";
import { getEventForViewer, joinEvent, updatePickupNote } from "@/server/events/service";
import { runDraw } from "@/server/draw/run-draw";
import { pool } from "@/server/db";
import { createTestAdmin, createTestUsers } from "../helpers/fixtures";
import { cleanupEvents, makeEvent } from "./_helpers";

afterAll(cleanupEvents);

describe("pickup note after the draw", () => {
  it("only admins can change it, and they can after the draw", async () => {
    const admin = await createTestAdmin();
    const members = await createTestUsers(3);
    const { eventId, joinCode } = await makeEvent(admin);
    for (const m of members) expect((await joinEvent(m, joinCode)).ok).toBe(true);
    expect((await runDraw(eventId, "manual", admin)).outcome).toBe("drawn");

    expect(await updatePickupNote(members[0], eventId, "ჰოლი")).toEqual({ ok: false, error: "forbidden" });
    expect((await updatePickupNote(admin, eventId, "  მე-3 სართული, ოთახი 301  ")).ok).toBe(true);
    const detail = await getEventForViewer(members[0], eventId);
    expect(detail?.pickupNote).toBe("მე-3 სართული, ოთახი 301");
    const tooLong = await updatePickupNote(admin, eventId, "ა".repeat(301));
    expect(tooLong.ok).toBe(false);
    expect((await updatePickupNote(admin, eventId, "")).ok).toBe(true);
    expect((await getEventForViewer(members[0], eventId))?.pickupNote).toBeNull();
  });
});

describe("member list order", () => {
  it("is alphabetical by generated name, never join order", async () => {
    const admin = await createTestAdmin();
    const members = await createTestUsers(4);
    const { eventId, joinCode } = await makeEvent(admin);
    for (const m of members) await joinEvent(m, joinCode);
    const detail = await getEventForViewer(members[0], eventId);
    const aliases = detail!.members.map((m) => m.alias);
    const { rows } = await pool.query<{ alias: string }>(
      "select p.alias from event_members m join profiles p on p.user_id = m.user_id where m.event_id = $1 order by p.alias",
      [eventId],
    );
    expect(aliases).toEqual(rows.map((r) => r.alias));
  });
});
