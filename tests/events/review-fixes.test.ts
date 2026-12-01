// Regression tests for the independent review's findings.
import { afterAll, describe, expect, it } from "vitest";
import { joinEvent, leaveEvent, removeMember } from "@/server/events/service";
import { safeNextPath } from "@/lib/next-path";
import { foldSearchText, toSearchKey } from "@/server/people/search-key";
import { createTestUser } from "../helpers/fixtures";
import { cleanupEvents, makeEvent, memberCount } from "./_helpers";

afterAll(cleanupEvents);

describe("removed members", () => {
  it("cannot rejoin the event they were removed from, but someone who left can", async () => {
    const host = await createTestUser();
    const kicked = await createTestUser();
    const leaver = await createTestUser();
    const { eventId, joinCode } = await makeEvent(host);
    expect((await joinEvent(kicked, joinCode)).ok).toBe(true);
    expect((await joinEvent(leaver, joinCode)).ok).toBe(true);

    expect((await removeMember(host, eventId, kicked)).ok).toBe(true);
    const again = await joinEvent(kicked, joinCode);
    expect(again).toEqual({ ok: false, error: "forbidden" });

    expect((await leaveEvent(leaver, eventId)).ok).toBe(true);
    expect((await joinEvent(leaver, joinCode)).ok).toBe(true);
    expect(await memberCount(eventId)).toBe(2);
  });
});

describe("safeNextPath normalises before checking", () => {
  it.each(["/.//evil.com", "/a/..//evil.com", "/./sign-in", "/x/../sign-up?next=/a"])("%s -> /events", (p) => {
    expect(safeNextPath(p)).toBe("/events");
  });
  it("keeps invite paths", () => {
    expect(safeNextPath("/j/ABC234?auto=1")).toBe("/j/ABC234?auto=1");
  });
});

describe("search spelling variants", () => {
  it("matches k/q/ck spellings both ways", () => {
    expect(toSearchKey("Nick Jones")).toContain(foldSearchText("ნიკ"));
    expect(toSearchKey("ყიფიანი")).toContain(foldSearchText("kipiani"));
    expect(toSearchKey("ნუცა")).toContain(foldSearchText("nuca"));
  });
});
