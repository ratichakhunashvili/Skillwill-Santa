"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/server/auth/session";
import { rerollAlias, setAvatar, updateRealName } from "@/server/people/profile";
import type { ActionResult, AvatarSlug } from "@/contracts";

// The signed-in person's own identity. The generated name and icon appear on every page (header, member lists,
// recipient cards), so the whole layout is refreshed.

const UNAUTH = { ok: false, error: "unauthenticated" } as const;

async function guarded<T>(name: string, fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    const res = await fn();
    if (res.ok) revalidatePath("/", "layout");
    return res;
  } catch (err) {
    console.error(`[profile] ${name} failed`, { code: (err as { code?: string })?.code ?? "unknown" });
    return { ok: false, error: "unknown" };
  }
}

export async function setAvatarAction(avatar: AvatarSlug): Promise<ActionResult<{ alias: string; avatar: AvatarSlug }>> {
  const user = await getCurrentUser();
  if (!user) return UNAUTH;
  return guarded("setAvatar", () => setAvatar(user.id, avatar));
}

export async function rerollAliasAction(): Promise<ActionResult<{ alias: string }>> {
  const user = await getCurrentUser();
  if (!user) return UNAUTH;
  return guarded("rerollAlias", () => rerollAlias(user.id));
}

export async function updateRealNameAction(name: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return UNAUTH;
  return guarded("updateRealName", () => updateRealName(user.id, name));
}
