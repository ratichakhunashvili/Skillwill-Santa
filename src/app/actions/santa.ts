"use server";

import { revalidatePath } from "next/cache";
import type { Result, SessionUser } from "@/contracts";
import { getCurrentUser } from "@/server/auth/session";
import { redoDraw, runDraw, startNewRound } from "@/server/santa/draw";
import { saveEventInfo } from "@/server/santa/event";
import { join, removeParticipant, saveWish, updateName } from "@/server/santa/participants";

// Every action re-reads the session itself and leaves authorization to the service, which checks it inside its
// own transaction. The pages are refreshed even after a refusal, so a stale tab shows the current state.

async function act(name: string, run: (user: SessionUser) => Promise<Result>): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  try {
    const result = await run(user);
    revalidatePath("/");
    revalidatePath("/admin");
    return result;
  } catch (err) {
    // pg error detail can contain row values, so log the action and SQLSTATE only.
    console.error(`[santa] ${name} failed`, { code: (err as { code?: string })?.code ?? "unknown" });
    return { ok: false, error: "unknown" };
  }
}

export async function joinAction(input: unknown): Promise<Result> {
  return act("join", (user) => join(user, input));
}

export async function updateNameAction(input: unknown): Promise<Result> {
  return act("updateName", (user) => updateName(user.id, input));
}

export async function saveWishAction(wish: unknown): Promise<Result> {
  return act("saveWish", (user) => saveWish(user.id, wish));
}

export async function removeParticipantAction(userId: string): Promise<Result> {
  return act("remove", (user) => removeParticipant(user.id, userId));
}

export async function drawAction(): Promise<Result> {
  return act("draw", (user) => runDraw(user.id));
}

export async function redoDrawAction(): Promise<Result> {
  return act("redo", (user) => redoDraw(user.id));
}

export async function saveEventInfoAction(input: unknown): Promise<Result> {
  return act("saveEventInfo", (user) => saveEventInfo(user.id, input));
}

export async function startNewRoundAction(): Promise<Result> {
  return act("newRound", (user) => startNewRound(user.id));
}
