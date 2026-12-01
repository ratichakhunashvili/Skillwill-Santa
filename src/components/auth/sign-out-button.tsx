"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { authText } from "./messages";

/** Signs out, then does a full page load so no signed-in page stays in the router cache. */
export function SignOutButton({ className }: { className?: string }) {
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    try {
      await authClient.signOut();
    } finally {
      window.location.assign("/");
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className={
        className ??
        "inline-flex min-h-12 items-center justify-center rounded-lg border-2 border-plum bg-snow px-5 py-3 text-base font-bold text-plum hover:bg-gold disabled:opacity-60"
      }
    >
      {authText.signOut}
    </button>
  );
}
