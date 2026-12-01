"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/server/auth/session";
import { updateDisplayName } from "@/server/people/service";
import type { ActionResult } from "@/contracts";

export async function updateDisplayNameAction(name: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  const result = await updateDisplayName(user.id, name);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
