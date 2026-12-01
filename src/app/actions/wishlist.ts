"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/server/auth/session";
import { addItem, deleteItem, moveItem, updateItem } from "@/server/wishlist/service";
import type { ActionResult, UUID, WishlistItem, WishlistItemInput } from "@/contracts";

const UNAUTH = { ok: false, error: "unauthenticated" } as const;

// A wishlist is shown on /wishlist, on /people/[id] and to the person who drew its owner (event pages).
function refresh() {
  revalidatePath("/wishlist");
  revalidatePath("/people", "layout");
  revalidatePath("/events", "layout");
}

export async function addItemAction(input: WishlistItemInput): Promise<ActionResult<WishlistItem>> {
  const user = await getCurrentUser();
  if (!user) return UNAUTH;
  const result = await addItem(user.id, input);
  if (result.ok) refresh();
  return result;
}

export async function updateItemAction(itemId: UUID, input: WishlistItemInput): Promise<ActionResult<WishlistItem>> {
  const user = await getCurrentUser();
  if (!user) return UNAUTH;
  const result = await updateItem(user.id, itemId, input);
  if (result.ok) refresh();
  return result;
}

export async function deleteItemAction(itemId: UUID): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return UNAUTH;
  const result = await deleteItem(user.id, itemId);
  if (result.ok) refresh();
  return result;
}

export async function moveItemAction(itemId: UUID, direction: "up" | "down"): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return UNAUTH;
  const result = await moveItem(user.id, itemId, direction);
  if (result.ok) refresh();
  return result;
}
