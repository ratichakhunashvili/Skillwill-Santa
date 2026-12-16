"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { ka } from "@/i18n/ka";
import { authClient } from "@/lib/auth-client";
import { withRateLimitRetry } from "@/lib/rate-limit-retry";

/** Google sign-in. After Google the browser comes back to "/". */
export function GoogleButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [wait, setWait] = useState<number | null>(null);

  async function onClick() {
    setPending(true);
    setError(false);
    try {
      const { error: err } = await withRateLimitRetry(
        () => authClient.signIn.social({ provider: "google", callbackURL: `${window.location.origin}/` }),
        { onWait: setWait },
      );
      setWait(null);
      if (err) {
        setError(true);
        setPending(false);
      }
      // On success the SDK navigates the browser to Google; keep the button disabled meanwhile.
    } catch {
      setError(true);
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button full onClick={onClick} disabled={pending}>
        {ka.auth.google}
      </Button>
      {wait ? (
        <p role="status" className="rounded-lg border-2 border-plum bg-gold px-3 py-2.5 text-base font-bold">
          {ka.auth.busy(wait)}
        </p>
      ) : null}
      {error ? <FormError>{ka.auth.googleError}</FormError> : null}
    </div>
  );
}
