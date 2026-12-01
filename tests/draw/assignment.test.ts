import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db";
import { createTestUser, createTestUsers } from "../helpers/fixtures";
import { cleanupEvents, makeEvent } from "../events/_helpers";
import { getEventForViewer, joinEvent, listMyEvents } from "@/server/events/service";
import { runDraw } from "@/server/draw/run-draw";
import { getMyAssignment } from "@/server/draw/assignment";
import type { UUID } from "@/contracts";

afterAll(cleanupEvents);

async function drawnEvent(users: UUID[]): Promise<UUID> {
  const [host, ...rest] = users;
  const { eventId, joinCode } = await makeEvent(host);
  for (const u of rest) {
    const r = await joinEvent(u, joinCode);
    if (!r.ok) throw new Error(r.error);
  }
  const out = await runDraw(eventId, "manual", host);
  if (out.outcome !== "drawn") throw new Error(out.outcome);
  return eventId;
}

describe("getMyAssignment", () => {
  it("gives each member a different receiver who is never themselves", async () => {
    const users = await createTestUsers(5);
    const eventId = await drawnEvent(users);
    const mine = await Promise.all(users.map((u) => getMyAssignment(u, eventId)));
    const receivers = mine.map((m) => m!.receiver.userId);
    expect(new Set(receivers)).toEqual(new Set(users));
    users.forEach((u, i) => expect(receivers[i]).not.toBe(u));
    for (const m of mine) expect(m!.eventId).toBe(eventId);
  });

  it("the host only ever gets the host's own receiver", async () => {
    const users = await createTestUsers(4);
    const eventId = await drawnEvent(users);
    const hostView = await getMyAssignment(users[0], eventId);
    const { rows } = await pool.query("select receiver_id from assignments where event_id = $1 and giver_id = $2", [
      eventId,
      users[0],
    ]);
    expect(hostView!.receiver.userId).toBe(rows[0].receiver_id);
    // The result carries exactly one person and that person's wishlist, nothing about other givers.
    expect(Object.keys(hostView!).sort()).toEqual(["eventId", "giftStatus", "receiver", "wishlist"]);
    expect(Object.keys(hostView!.receiver).sort()).toEqual(["alias", "avatar", "userId"]);
  });

  it("returns null for non-members, undrawn events and malformed ids", async () => {
    const users = await createTestUsers(3);
    const eventId = await drawnEvent(users);
    const stranger = await createTestUser();
    expect(await getMyAssignment(stranger, eventId)).toBeNull();
    expect(await getMyAssignment("x", eventId)).toBeNull();
    expect(await getMyAssignment(users[0], "x")).toBeNull();

    const open = await makeEvent(users[0]);
    expect(await getMyAssignment(users[0], open.eventId)).toBeNull();
  });

  it("two events give the same user two independent recipients", async () => {
    const users = await createTestUsers(6);
    const me = users[0];
    const e1 = await drawnEvent([me, users[1], users[2]]);
    const e2 = await drawnEvent([users[3], me, users[4], users[5]]);
    const a1 = await getMyAssignment(me, e1);
    const a2 = await getMyAssignment(me, e2);
    expect([users[1], users[2]]).toContain(a1!.receiver.userId);
    expect([users[3], users[4], users[5]]).toContain(a2!.receiver.userId);
    expect(a1!.eventId).toBe(e1);
    expect(a2!.eventId).toBe(e2);
  });

  it("includes the receiver's wishlist, or [] when it is empty", async () => {
    const users = await createTestUsers(3);
    // Everyone but users[0] has items; whoever draws users[0] sees [].
    for (const u of users.slice(1)) {
      await pool.query(
        "insert into wishlist_items (owner_id, name, url, price_gel, position) values ($1, 'სათამაშო', 'https://example.com/x', 12.5, 0)",
        [u],
      );
    }
    const eventId = await drawnEvent(users);
    for (const u of users) {
      const a = (await getMyAssignment(u, eventId))!;
      if (a.receiver.userId === users[0]) {
        expect(a.wishlist).toEqual([]);
      } else {
        expect(a.wishlist).toHaveLength(1);
        expect(a.wishlist[0]).toMatchObject({ name: "სათამაშო", url: "https://example.com/x", priceGel: 12.5 });
      }
    }
  });
});

describe("member views expose only the caller's own recipient", () => {
  it("getEventForViewer and listMyEvents match getMyAssignment for each caller", async () => {
    const users = await createTestUsers(4);
    const eventId = await drawnEvent(users);
    for (const u of users) {
      const mine = await getMyAssignment(u, eventId);
      const detail = await getEventForViewer(u, eventId);
      expect(detail!.recipient).toEqual(mine!.receiver);
      // Members are listed as plain people, with no pairing information.
      for (const m of detail!.members) expect(Object.keys(m).sort()).toEqual(["alias", "avatar", "userId"]);
      expect(JSON.stringify(detail)).not.toMatch(/giver|receiver|assignment/i);

      const listed = (await listMyEvents(u)).find((e) => e.id === eventId);
      expect(listed!.recipient).toEqual(mine!.receiver);
    }
  });
});

describe("secrecy: only src/server/draw/** mentions the assignments table", () => {
  function walk(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
      const p = path.join(dir, name);
      if (statSync(p).isDirectory()) walk(p, out);
      else if (/\.(ts|tsx|js|jsx|mjs|cjs|sql)$/.test(name)) out.push(p);
    }
    return out;
  }

  // Remove /* */ and // comments (good enough for this codebase; strings with "//" like URLs
  // are left alone because the line-comment rule requires start-of-line or whitespace before it).
  function stripComments(src: string): string {
    return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1").replace(/^\s*--.*$/gm, "");
  }

  it("the detector itself flags code but not comments", () => {
    expect(/\bassignments\b/i.test(stripComments('pool.query("select * from assignments")'))).toBe(true);
    expect(/\bassignments\b/i.test(stripComments("const u = 'https://x.y/z'; // assignments are secret"))).toBe(false);
    expect(/\bassignments\b/i.test(stripComments("/* the assignments table */ const x = 1;"))).toBe(false);
  });

  it("finds no mention outside src/server/draw/", () => {
    const root = path.resolve(__dirname, "../../src");
    const drawDir = path.join(root, "server", "draw") + path.sep;
    const offenders: string[] = [];
    for (const file of walk(root)) {
      if (file.startsWith(drawDir)) continue;
      const code = stripComments(readFileSync(file, "utf8"));
      if (/\bassignments\b/i.test(code)) offenders.push(path.relative(root, file));
    }
    expect(offenders).toEqual([]);
  });
});
