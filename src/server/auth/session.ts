import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import type { SessionUser } from "@/contracts";
import { safeNextPath, withNext } from "@/lib/next-path";
import { auth } from "./neon";
import { ensureProfile } from "./profile";

/**
 * The signed-in user, or null. Reads the Neon Auth session cookie and makes sure the profiles row exists
 * (assigning the generated name and icon on first sight). Memoised per request.
 * Server actions and route handlers must call this themselves; never trust proxy.ts alone.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  // Mark the render as request-time *outside* the try/catch, so Next's prerender bail-out
  // is never swallowed and a session is never baked into a static shell.
  await cookies();
  let user;
  try {
    const { data } = await auth.getSession();
    user = data?.user;
  } catch (err) {
    console.error("auth.getSession failed", (err as Error)?.name ?? "error");
    return null;
  }
  if (!user?.id) return null;
  return ensureProfile({ id: user.id, name: user.name, email: user.email });
});

/** Like getCurrentUser, but sends signed-out visitors to /sign-in and back to `nextPath` afterwards. */
export async function requireUser(nextPath: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(withNext("/sign-in", safeNextPath(nextPath)));
  return user;
}

/** Admin-only pages: signed-out visitors go to /sign-in, signed-in non-admins get the 404 page. */
export async function requireAdmin(nextPath: string): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (!user.isAdmin) notFound();
  return user;
}
