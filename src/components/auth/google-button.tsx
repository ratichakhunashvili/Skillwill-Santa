"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { withRateLimitRetry } from "@/lib/rate-limit-retry";
import { rememberJoinIntent, safeNextPath } from "@/lib/next-path";
import { authText } from "./messages";
import { errorClass, secondaryButton } from "./styles";

/** Google sign-in. After Google the browser comes back to `next` (an invite link keeps its ?auto=1). */
export function GoogleButton({ next }: { next: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onClick() {
    setPending(true);
    setError(null);
    try {
      rememberJoinIntent(next);
      const { error: err } = await withRateLimitRetry(
        () =>
          authClient.signIn.social({
            provider: "google",
            callbackURL: `${window.location.origin}${safeNextPath(next)}`,
          }),
        { onWait: (left) => setNotice(authText.busy(left)) },
      );
      setNotice(null);
      if (err) {
        setError("Google-ით შესვლა ვერ მოხერხდა. სცადე თავიდან.");
        setPending(false);
      }
      // On success the SDK navigates the browser to Google; keep the button disabled meanwhile.
    } catch {
      setError("Google-ით შესვლა ვერ მოხერხდა. სცადე თავიდან.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={onClick} disabled={pending} className={secondaryButton}>
        {authText.google}
      </button>
      {notice ? (
        <p role="status" className="rounded-lg border-2 border-plum bg-gold px-3 py-2.5 text-base font-bold">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className={errorClass}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
