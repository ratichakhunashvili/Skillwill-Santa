"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/server/auth/session";
import {
  createEvent,
  joinEvent,
  leaveEvent,
  listEventMembers,
  removeMember,
  updateEvent,
  updatePickupNote,
} from "@/server/events/service";
import { runDraw } from "@/server/draw/run-draw";
import type { ActionResult, DrawOutcome, EventInput, JoinResult, PersonRef, UUID } from "@/contracts";

// Every action re-reads the session itself (never trusts proxy.ts) and lets the service
// enforce authorization (admin-only create/edit/draw/remove, member-only leave) inside its own
// locked transaction.

const UNAUTHENTICATED = { ok: false, error: "unauthenticated" } as const;

/** Unexpected failures become "unknown"; only the action name and SQLSTATE are logged. */
async function guarded<T>(name: string, fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (err) {
    console.error(`[events] ${name} failed`, { code: (err as { code?: string })?.code ?? "unknown" });
    return { ok: false, error: "unknown" };
  }
}

function refreshEvent(eventId?: string): void {
  revalidatePath("/events");
  revalidatePath("/admin");
  if (eventId) revalidatePath(`/events/${eventId}`);
}

export async function createEventAction(
  input: EventInput,
): Promise<ActionResult<{ eventId: UUID; joinCode: string }>> {
  const user = await getCurrentUser();
  if (!user) return UNAUTHENTICATED;
  return guarded("create", async () => {
    const res = await createEvent(user.id, input);
    if (res.ok) refreshEvent();
    return res;
  });
}

export async function updateEventAction(eventId: UUID, input: EventInput): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return UNAUTHENTICATED;
  return guarded("update", async () => {
    const res = await updateEvent(user.id, eventId, input);
    if (res.ok) refreshEvent(eventId);
    return res;
  });
}

export async function updatePickupNoteAction(eventId: UUID, note: string | null): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return UNAUTHENTICATED;
  return guarded("updatePickupNote", async () => {
    const res = await updatePickupNote(user.id, eventId, note);
    if (res.ok) refreshEvent(eventId);
    return res;
  });
}

export async function joinEventAction(joinCode: string): Promise<ActionResult<JoinResult>> {
  const user = await getCurrentUser();
  if (!user) return UNAUTHENTICATED;
  return guarded("join", async () => {
    const res = await joinEvent(user.id, joinCode);
    if (res.ok) refreshEvent(res.data.eventId);
    return res;
  });
}

export async function leaveEventAction(eventId: UUID): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return UNAUTHENTICATED;
  return guarded("leave", async () => {
    const res = await leaveEvent(user.id, eventId);
    if (res.ok) refreshEvent(eventId);
    return res;
  });
}

export async function removeMemberAction(eventId: UUID, memberId: UUID): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return UNAUTHENTICATED;
  return guarded("remove", async () => {
    const res = await removeMember(user.id, eventId, memberId);
    if (res.ok) refreshEvent(eventId);
    return res;
  });
}

/** "Show more" on the event page: the next page of member names (generated name + icon only). */
export async function loadMoreMembersAction(eventId: UUID, offset: number): Promise<ActionResult<{ members: PersonRef[] }>> {
  const user = await getCurrentUser();
  if (!user) return UNAUTHENTICATED;
  return guarded("members", async () => {
    const members = await listEventMembers(user.id, eventId, offset);
    return members ? { ok: true, data: { members } } : { ok: false, error: "not_found" };
  });
}

/**
 * Admin's "draw now". Always `ok: true` with the DrawOutcome (drawn, already_drawn, too_few,
 * forbidden, not_found, ...); `ok: false` only for unauthenticated or an unexpected failure.
 * The outcome carries counts only, never who gives to whom.
 */
export async function drawNowAction(eventId: UUID): Promise<ActionResult<DrawOutcome>> {
  const user = await getCurrentUser();
  if (!user) return UNAUTHENTICATED;
  return guarded("draw", async () => {
    const outcome = await runDraw(eventId, "manual", user.id);
    if (outcome.outcome === "drawn" || outcome.outcome === "already_drawn") refreshEvent(eventId);
    return { ok: true, data: outcome };
  });
}
