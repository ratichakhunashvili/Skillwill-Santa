"use client";

import { createAuthClient } from "@neon/auth/next";

// Browser Neon Auth client (signIn, signUp, signOut). Talks to our own /api/auth proxy route.
export const authClient = createAuthClient();
