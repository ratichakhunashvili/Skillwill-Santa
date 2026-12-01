// Shared helpers for tests/events, tests/draw and tests/gifts. Not a test file.
import { randomUUID } from "node:crypto";
import { pool } from "@/server/db";
import { createEvent, joinEvent } from "@/server/events/service";
import { toTbilisiLocalInput } from "@/lib/tbilisi";
import type { EventInput, UUID } from "@/contracts";
import { makeAdmin } from "../helpers/fixtures";

export const DAY = 24 * 60 * 60 * 1000;

/** Tbilisi wall-clock "YYYY-MM-DDTHH:mm" for now + ms. */
export function localIn(ms: number): string {
  return toTbilisiLocalInput(new Date(Date.now() + ms));
}

export function addDays(ymd: string, days: number): string {
  const t = new Date(`${ymd}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}

export function eventInput(over: Partial<EventInput> = {}): EventInput {
  const drawAtLocal = over.drawAtLocal ?? localIn(7 * DAY);
  return {
    name: `ტესტი ${randomUUID().slice(0, 6)}`,
    budgetGel: 50,
    capacity: 10,
    exchangeDate: addDays(drawAtLocal.slice(0, 10), 3),
    drawAtLocal,
    ...over,
  };
}

const createdEvents: UUID[] = [];

/** Creates an event without joining anyone (v2: the admin host is not auto-joined). `adminId` must be an admin. */
export async function makeBareEvent(
  adminId: UUID,
  over: Partial<EventInput> = {},
): Promise<{ eventId: UUID; joinCode: string }> {
  const res = await createEvent(adminId, eventInput(over));
  if (!res.ok) throw new Error(`createEvent failed: ${res.error} ${JSON.stringify(res.fieldErrors)}`);
  createdEvents.push(res.data.eventId);
  return res.data;
}

/**
 * v1-shaped event: `host` is made an admin, creates the event and then joins it through the invite like anyone
 * else, so the host holds a seat (keeps the v1 seat arithmetic of the older tests).
 */
export async function makeEvent(
  host: UUID,
  over: Partial<EventInput> = {},
): Promise<{ eventId: UUID; joinCode: string }> {
  await makeAdmin(host);
  const ev = await makeBareEvent(host, over);
  const joined = await joinEvent(host, ev.joinCode);
  if (!joined.ok) throw new Error(`host join failed: ${joined.error}`);
  return ev;
}

export function trackEvent(eventId: UUID): void {
  createdEvents.push(eventId);
}

/** Move the cutoff into the past by the database clock, without running any draw. */
export async function setDrawAtPast(eventId: UUID): Promise<void> {
  await pool.query("update events set draw_at = now() - interval '1 minute' where id = $1", [eventId]);
}

export async function memberCount(eventId: UUID): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    "select count(*)::int as n from event_members where event_id = $1",
    [eventId],
  );
  return rows[0].n;
}

export async function eventRow(eventId: UUID): Promise<{
  status: string;
  drawn_at: Date | null;
  closed_at: Date | null;
}> {
  const { rows } = await pool.query("select status, drawn_at, closed_at from events where id = $1", [eventId]);
  return rows[0];
}

/** Delete the events this test file created (members, assignments, gifts and outbox rows cascade). */
export async function cleanupEvents(): Promise<void> {
  if (createdEvents.length === 0) return;
  await pool.query("delete from events where id = any($1::uuid[])", [createdEvents.splice(0)]);
}
