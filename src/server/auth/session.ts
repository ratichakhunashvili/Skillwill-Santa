import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import type { SessionUser } from "@/contracts";
import { isAdmin } from "./admin";
import { auth } from "./neon";

/**
 * The signed-in Google account, or null. Writes nothing: a participant row exists only once the person presses
 * "join". Memoised per request. Server actions must call this themselves; never trust proxy.ts alone.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  // Wait for a real request, outside the try/catch. cookies() is not enough: Next's prefetch prerender may read
  // cookies but not fetch, so getSession() failed there and filled the logs with errors.
  await connection();
  let user;
  try {
    const { data } = await auth.getSession();
    user = data?.user;
  } catch (err) {
    console.error("auth.getSession failed", (err as Error)?.name ?? "error");
    return null;
  }
  if (!user?.id) return null;
  return { id: user.id, name: user.name ?? "", email: user.email ?? "", isAdmin: await isAdmin(user.id) };
});

/** Admin-only pages: signed-out visitors go home, signed-in non-admins get the 404 page. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (!user.isAdmin) notFound();
  return user;
}
