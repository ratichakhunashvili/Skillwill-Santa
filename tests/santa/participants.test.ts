import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  getAdminOverview,
  getView,
  join,
  removeParticipant,
  saveWish,
  updateName,
} from "@/server/santa/participants";
import { joinUser, makeAdmin, makeUser, resetDraw, setDrawn } from "./helpers";

const name = { firstName: "გიორგი", lastName: "კაპანაძე", groupName: "" };

beforeEach(resetDraw);
afterAll(resetDraw);

describe("joining", () => {
  it("puts a new person in the waiting state", async () => {
    const user = makeUser();
    expect(await getView(user.id)).toEqual({ state: "not_joined" });
    expect(await join(user, name)).toEqual({ ok: true });
    expect(await getView(user.id)).toEqual({
      state: "waiting",
      count: 1,
      me: { firstName: "გიორგი", lastName: "კაპანაძე", groupName: null, wish: "" },
    });
  });

  it("keeps one row and the first name when pressed twice", async () => {
    const user = makeUser();
    await join(user, name);
    expect(await join(user, { ...name, firstName: "სხვა" })).toEqual({ ok: true });
    const view = await getView(user.id);
    expect(view).toMatchObject({ state: "waiting", count: 1, me: { firstName: "გიორგი" } });
  });

  it("refuses a bad name", async () => {
    expect(await join(makeUser(), { ...name, lastName: "" })).toEqual({ ok: false, error: "validation" });
  });

  it("is closed once the draw has happened", async () => {
    const early = await joinUser();
    await setDrawn();
    const late = makeUser();
    expect(await join(late, name)).toEqual({ ok: false, error: "draw_done" });
    expect(await getView(late.id)).toEqual({ state: "closed" });
    expect(await updateName(early.id, name)).toEqual({ ok: false, error: "draw_done" });
    expect(await saveWish(early.id, "წიგნი")).toEqual({ ok: true });
  });
});

describe("editing", () => {
  it("saves the name and the wish before the draw", async () => {
    const user = await joinUser();
    expect(await updateName(user.id, { ...name, groupName: "B-12" })).toEqual({ ok: true });
    expect(await saveWish(user.id, "  წიგნი\r\nან ჩაი ")).toEqual({ ok: true });
    expect(await getView(user.id)).toMatchObject({ me: { groupName: "B-12", wish: "წიგნი\nან ჩაი" } });
  });

  it("limits the wish to 1,000 characters", async () => {
    const user = await joinUser();
    expect(await saveWish(user.id, "ა".repeat(1000))).toEqual({ ok: true });
    expect(await saveWish(user.id, "ა".repeat(1001))).toEqual({ ok: false, error: "validation" });
  });

  it("refuses someone who has not joined", async () => {
    expect(await saveWish(makeUser().id, "წიგნი")).toEqual({ ok: false, error: "not_joined" });
    expect(await updateName(makeUser().id, name)).toEqual({ ok: false, error: "not_joined" });
  });
});

describe("removing", () => {
  it("keeps a removed person out", async () => {
    const admin = await makeAdmin();
    const user = await joinUser();
    expect(await removeParticipant(admin, user.id)).toEqual({ ok: true });
    expect(await getView(user.id)).toEqual({ state: "removed" });
    expect(await join(user, name)).toEqual({ ok: false, error: "removed" });
    expect(await saveWish(user.id, "წიგნი")).toEqual({ ok: false, error: "not_joined" });
  });

  it("is for admins only, and only before the draw", async () => {
    const admin = await makeAdmin();
    const user = await joinUser();
    const other = await joinUser();
    expect(await removeParticipant(other.id, user.id)).toEqual({ ok: false, error: "forbidden" });
    expect(await removeParticipant(admin, makeUser().id)).toEqual({ ok: false, error: "not_found" });
    await setDrawn();
    expect(await removeParticipant(admin, user.id)).toEqual({ ok: false, error: "draw_done" });
  });

  it("lets an admin who removed themselves join again", async () => {
    const admin = await makeAdmin();
    const self = { id: admin, email: "admin@test.invalid" };
    await join(self, name);
    expect(await removeParticipant(admin, admin)).toEqual({ ok: true });
    expect(await join(self, name)).toEqual({ ok: true });
  });
});

describe("the organiser overview", () => {
  it("lists participants for an admin only", async () => {
    const admin = await makeAdmin();
    const user = await joinUser("ნინო", "ბერიძე");
    await saveWish(user.id, "წიგნი");
    expect(await getAdminOverview(user.id)).toBeNull();
    expect(await getAdminOverview(admin)).toEqual({
      drawnAt: null,
      count: 1,
      participants: [
        { userId: user.id, firstName: "ნინო", lastName: "ბერიძე", groupName: null, email: user.email, hasWish: true },
      ],
    });
  });

  it("lists nobody once drawn", async () => {
    const admin = await makeAdmin();
    await joinUser();
    await setDrawn();
    const overview = await getAdminOverview(admin);
    expect(overview).toMatchObject({ count: 1, participants: [] });
    expect(overview?.drawnAt).not.toBeNull();
  });
});
