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
        "inline-flex items-center justify-center rounded-lg border border-line bg-surface-2 px-4 py-2 text-sm font-semibold text-white hover:border-brand disabled:opacity-60"
      }
    >
      {authText.signOut}
    </button>
  );
}
