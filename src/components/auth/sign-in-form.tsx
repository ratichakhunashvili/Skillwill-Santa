"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { withRateLimitRetry } from "@/lib/rate-limit-retry";
import { rememberJoinIntent, safeNextPath } from "@/lib/next-path";
import { authErrorMessage, authText } from "./messages";
import Link from "next/link";
import { errorClass, inputClass, labelClass, linkClass, primaryButton } from "./styles";

export function SignInForm({ next }: { next: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setError(null);
    setPending(true);
    try {
      const { error: err } = await withRateLimitRetry(() => authClient.signIn.email({ email, password }), {
        onWait: (left) => setNotice(authText.busy(left)),
      });
      setNotice(null);
      if (err) {
        setError(authErrorMessage(err, "sign-in"));
        setPending(false);
        return;
      }
      // Full navigation: the server must see the new session cookie, and no signed-out page may stay cached.
      rememberJoinIntent(next);
      window.location.replace(safeNextPath(next));
    } catch {
      setError(authErrorMessage(null, "sign-in"));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="email" className={labelClass}>
          {authText.email}
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className={labelClass}>
          {authText.password}
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
        <p className="mt-2 text-meta">
          <Link href={next === "/events" ? "/forgot-password" : `/forgot-password?next=${encodeURIComponent(next)}`} className={linkClass}>
            {authText.forgotPassword}
          </Link>
        </p>
      </div>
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
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? authText.signingIn : authText.signIn}
      </button>
    </form>
  );
}
