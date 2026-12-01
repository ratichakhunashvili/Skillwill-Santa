import "server-only";
import { cache } from "react";
import type { SessionUser } from "@/contracts";
import { getCurrentUser, requireUser } from "@/server/auth/session";

/**
 * Per-request memoised session lookup, so the layout header and the page itself share one
 * getCurrentUser() call (which upserts the profile row). Reading the session reads cookies, so
 * callers must render inside <Suspense> (see src/app/loading.tsx and the layout).
 */
export const getViewer = cache(async (): Promise<SessionUser | null> => getCurrentUser());

/** Signed-in user or redirect to /sign-in?next=<nextPath>. */
export async function requireViewer(nextPath: string): Promise<SessionUser> {
  const user = await getViewer();
  if (user) return user;
  return requireUser(nextPath); // redirects when signed out
}
