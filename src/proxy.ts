import { auth } from "@/server/auth/neon";

// Neon Auth's gate. It also exchanges the token Google sign-in brings back to "/".
// loginUrl must NOT be "/": the library lets the login path through *before* that exchange, so sign-in would
// silently fail. No page lives at /sign-in; next.config.ts redirects it home.
export default auth.middleware({ loginUrl: "/sign-in", publicRoutes: ["/"] });

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|woff2?)$).*)"],
};
