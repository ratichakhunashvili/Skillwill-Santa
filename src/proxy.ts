import type { NextRequest } from "next/server";
import { auth } from "@/server/auth/neon";
import { safeNextPath } from "@/lib/next-path";

const LOGIN_PATH = "/sign-in";

// "/" matches only the home page. Every other entry matches the path and its sub-paths.
// /api/internal is public to sessions on purpose: the Vercel schedule calls it with a bearer CRON_SECRET, which
// that route handler verifies itself. Every page, action and handler still re-checks the session on its own.
const sessionGate = auth.middleware({
  loginUrl: LOGIN_PATH,
  publicRoutes: ["/", "/sign-up", "/forgot-password", "/j", "/brand", "/api/internal"],
});

/**
 * Neon's middleware redirects signed-out visitors to the login URL but forgets where they were going.
 * Add `next=<path>` to that redirect (and only that one, so the OAuth verifier redirect and cookies are untouched).
 */
export default async function proxy(request: NextRequest) {
  const response = await sessionGate(request);
  const location = response.headers.get("location");
  if (location) {
    const target = new URL(location, request.url);
    const here = request.nextUrl;
    if (target.origin === here.origin && target.pathname === LOGIN_PATH && here.pathname !== LOGIN_PATH) {
      const params = new URLSearchParams(here.search);
      params.delete("_rsc");
      const query = params.toString();
      const next = safeNextPath(here.pathname + (query ? `?${query}` : ""));
      target.search = "";
      target.searchParams.set("next", next);
      response.headers.set("location", target.toString());
    }
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|woff2?)$).*)"],
};
