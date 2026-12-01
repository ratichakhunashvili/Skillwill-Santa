// v2: admin-only event management, the admin host is not auto-joined, anonymity (generated names only)
// and wishlist visibility (owner, the owner's Santa, admins — nobody else).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db";
import { createTestAdmin, createTestUser, createTestUsers } from "../helpers/fixtures";
import { cleanupEvents, eventInput, makeBareEvent, memberCount } from "./_helpers";
import {
  createEvent,
  getEventForViewer,
  joinEvent,
  listMyEvents,
  removeMember,
  updateEvent,
} from "@/server/events/service";
import { runDraw } from "@/server/draw/run-draw";
import { getMyAssignment } from "@/server/draw/assignment";
import { addItem } from "@/server/wishlist/service";
import type { UUID } from "@/contracts";

afterAll(cleanupEvents);

const errorOf = (r: { ok: boolean; error?: string }) => (r.ok ? null : r.error);

/** An admin's event with `n` non-admin members who joined through the code. */
async function adminEvent(n: number) {
  const admin = await createTestAdmin();
  const members = await createTestUsers(n);
  const ev = await makeBareEvent(admin);
  for (const m of members) {
    const r = await joinEvent(m, ev.joinCode);
    if (!r.ok) throw new Error(r.error);
  }
  return { admin, members, ...ev };
}

describe("events are managed by admins only", () => {
  it("a non-admin cannot create an event (even with invalid input) and nothing is written", async () => {
    const user = await createTestUser();
    const before = await pool.query("select count(*)::int as n from events where host_id = $1", [user]);
    expect(errorOf(await createEvent(user, eventInput()))).toBe("forbidden");
    expect(errorOf(await createEvent(user, eventInput({ capacity: 0 })))).toBe("forbidden");
    const after = await pool.query("select count(*)::int as n from events where host_id = $1", [user]);
    expect(after.rows[0].n).toBe(before.rows[0].n);
  });

  it("the creating admin is the host but holds no seat, and can join through the code like anyone", async () => {
    const admin = await createTestAdmin();
    const { eventId, joinCode } = await makeBareEvent(admin, { capacity: 3, pickupNote: "მისაღები, მე-2 სართული" });
    expect(await memberCount(eventId)).toBe(0);
    const d = await getEventForViewer(admin, eventId);
    expect(d).toMatchObject({ isHost: true, isMember: false, memberCount: 0, recipient: null, joinCode });
    expect(d!.pickupNote).toBe("მისაღები, მე-2 სართული");

    expect(await joinEvent(admin, joinCode)).toEqual({ ok: true, data: { eventId, alreadyMember: false } });
    expect((await getEventForViewer(admin, eventId))!.isMember).toBe(true);
  });

  it("non-admins get forbidden for edit, draw now and remove; any admin (not only the host) may do them", async () => {
    const { admin, members, eventId } = await adminEvent(4);
    const [m1, m2] = members;
    const otherAdmin = await createTestAdmin();

    expect(errorOf(await updateEvent(m1, eventId, eventInput()))).toBe("forbidden");
    expect(errorOf(await updateEvent(m1, eventId, eventInput({ capacity: -1 })))).toBe("forbidden");
    expect(await runDraw(eventId, "manual", m1)).toEqual({ outcome: "forbidden" });
    expect(errorOf(await removeMember(m1, eventId, m2))).toBe("forbidden");
    expect(await memberCount(eventId)).toBe(4);

    expect((await updateEvent(otherAdmin, eventId, eventInput({ capacity: 6 }))).ok).toBe(true);
    expect((await removeMember(otherAdmin, eventId, m2)).ok).toBe(true);
    expect(await memberCount(eventId)).toBe(3);
    expect(await runDraw(eventId, "manual", admin)).toEqual({ outcome: "drawn", participantCount: 3 });
    // Still forbidden for a non-admin after the draw (no status leak through "draw now").
    expect(await runDraw(eventId, "manual", m1)).toEqual({ outcome: "forbidden" });
  });
});

describe("event views", () => {
  it("getEventForViewer: members and any admin; strangers and removed members get null", async () => {
    const { admin, members, eventId } = await adminEvent(3);
    const stranger = await createTestUser();
    const otherAdmin = await createTestAdmin();

    expect(await getEventForViewer(stranger, eventId)).toBeNull();
    expect(await getEventForViewer(members[0], eventId)).toMatchObject({ isMember: true, isHost: false });
    expect(await getEventForViewer(otherAdmin, eventId)).toMatchObject({ isMember: false, isHost: false });

    expect((await removeMember(admin, eventId, members[2])).ok).toBe(true);
    expect(await getEventForViewer(members[2], eventId)).toBeNull();
  });

  it("listMyEvents shows an admin events they did not join", async () => {
    const { eventId } = await adminEvent(0);
    const otherAdmin = await createTestAdmin();
    const listed = (await listMyEvents(otherAdmin)).find((e) => e.id === eventId);
    expect(listed).toMatchObject({ isHost: false, isMember: false, recipient: null, memberCount: 0 });
    const stranger = await createTestUser();
    expect((await listMyEvents(stranger)).some((e) => e.id === eventId)).toBe(false);
  });

  it("members are shown by generated name + icon only, never real names or emails", async () => {
    const admin = await createTestAdmin();
    const names = ["ნამდვილი სახელი ერთი", "ნამდვილი სახელი ორი", "ნამდვილი სახელი სამი"];
    const members = await Promise.all(names.map((n, i) => createTestUser(n, { email: `real${i}-${Date.now()}@example.com` })));
    const { eventId, joinCode } = await makeBareEvent(admin);
    for (const m of members) await joinEvent(m, joinCode);
    await runDraw(eventId, "manual", admin);

    for (const viewer of [...members, admin]) {
      const d = (await getEventForViewer(viewer, eventId))!;
      for (const m of d.members) expect(Object.keys(m).sort()).toEqual(["alias", "avatar", "userId"]);
      const json = JSON.stringify([d, await listMyEvents(viewer)]);
      for (const n of names) expect(json).not.toContain(n);
      expect(json).not.toMatch(/@example\.com/);
    }
  });
});

describe("wishlist visibility", () => {
  it("only the Santa sees the recipient's wishlist (alias-only), nobody else through any event read", async () => {
    const { admin, members, eventId } = await adminEvent(4);
    const secretItem = (u: UUID) => `სურვილი-${u.slice(0, 8)}`;
    for (const m of members) await addItem(m, { name: secretItem(m) });
    const stranger = await createTestUser();
    expect(await runDraw(eventId, "manual", admin)).toMatchObject({ outcome: "drawn" });

    for (const giver of members) {
      const mine = (await getMyAssignment(giver, eventId))!;
      const receiver = mine.receiver.userId;
      expect(Object.keys(mine.receiver).sort()).toEqual(["alias", "avatar", "userId"]);
      expect(mine.wishlist.map((i) => i.name)).toEqual([secretItem(receiver)]);
      const { rows } = await pool.query("select display_name, alias from profiles where user_id = $1", [receiver]);
      expect(mine.receiver.alias).toBe(rows[0].alias);
      expect(JSON.stringify(mine)).not.toContain(rows[0].display_name);

      // The event page and list never carry wishlists: only the Santa's own assignment does.
      const viewJson = JSON.stringify([await getEventForViewer(giver, eventId), await listMyEvents(giver)]);
      for (const m of members) expect(viewJson).not.toContain(secretItem(m));
    }

    // A non-member, and the admin who is not a participant, have no assignment to read wishlists through.
    expect(await getMyAssignment(stranger, eventId)).toBeNull();
    expect(await getMyAssignment(admin, eventId)).toBeNull();
    const adminJson = JSON.stringify([await getEventForViewer(admin, eventId), await listMyEvents(admin)]);
    for (const m of members) expect(adminJson).not.toContain(secretItem(m));
  });

  it("the people directory is gone and listWishlist is only reachable through allowed modules", () => {
    const root = path.resolve(__dirname, "../../src");
    expect(existsSync(path.join(root, "server/people/service.ts"))).toBe(false);
    expect(existsSync(path.join(root, "server/people/search-key.ts"))).toBe(false);

    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = path.join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(name)) files.push(p);
      }
    };
    walk(root);
    const offenders: string[] = [];
    for (const f of files) {
      const rel = path.relative(root, f).split(path.sep).join("/");
      const code = readFileSync(f, "utf8");
      if (/\b(searchPeople|getPerson)\b/.test(code)) offenders.push(`${rel}: directory function`);
      // Server code may read a wishlist only on the Santa's behalf (src/server/draw/**) or define it.
      if (rel.startsWith("server/") && /\blistWishlist\b/.test(code)) {
        if (!rel.startsWith("server/draw/") && rel !== "server/wishlist/read.ts") offenders.push(`${rel}: listWishlist`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
