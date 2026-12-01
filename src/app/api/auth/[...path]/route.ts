import { auth } from "@/server/auth/neon";

// Neon Auth proxy: the browser client talks to /api/auth/*, this forwards to Neon Auth and manages the cookies.
export const { GET, POST, PUT, DELETE, PATCH } = auth.handler();
