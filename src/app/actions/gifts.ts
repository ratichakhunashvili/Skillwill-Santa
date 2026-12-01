"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/server/auth/session";
import { markGiftReady } from "@/server/draw/assignment";
import type { ActionResult, GiftStatus, UUID } from "@/contracts";

/** The Santa's own "საჩუქარი მზადაა" switch (ready = false undoes it until an admin approves). */
export async function markGiftReadyAction(eventId: UUID, ready: boolean): Promise<ActionResult<{ giftStatus: GiftStatus }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  try {
    const res = await markGiftReady(user.id, eventId, ready);
    if (res.ok) {
      revalidatePath(`/events/${eventId}`);
      revalidatePath("/admin");
    }
    return res;
  } catch (err) {
    console.error("[gifts] mark ready failed", { code: (err as { code?: string })?.code ?? "unknown" });
    return { ok: false, error: "unknown" };
  }
}
