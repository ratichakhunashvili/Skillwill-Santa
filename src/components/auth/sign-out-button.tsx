"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ka } from "@/i18n/ka";
import { authClient } from "@/lib/auth-client";

/** Signs out, then does a full page load so no signed-in page stays in the router cache. */
export function SignOutButton() {
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    try {
      await authClient.signOut();
    } finally {
      window.location.replace("/");
    }
  }

  return (
    <Button variant="secondary" size="sm" onClick={onClick} disabled={pending}>
      {ka.nav.signOut}
    </Button>
  );
}
