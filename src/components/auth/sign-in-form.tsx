"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { rememberJoinIntent, safeNextPath } from "@/lib/next-path";
import { authErrorMessage, authText } from "./messages";
import Link from "next/link";
import { errorClass, inputClass, labelClass, linkClass, primaryButton } from "./styles";

export function SignInForm({ next }: { next: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setError(null);
    setPending(true);
    try {
      const { error: err } = await authClient.signIn.email({ email, password });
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
