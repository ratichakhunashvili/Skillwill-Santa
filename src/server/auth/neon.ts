import { createNeonAuth } from "@neon/auth/next/server";

// Single Neon Auth server instance: API route handler, proxy, and getSession() for server code.
// Intentionally not "server-only": src/proxy.ts imports it too.
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
  },
});
