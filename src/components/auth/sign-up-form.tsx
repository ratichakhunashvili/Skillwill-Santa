"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { withRateLimitRetry } from "@/lib/rate-limit-retry";
import { rememberJoinIntent, safeNextPath } from "@/lib/next-path";
import { authErrorMessage, authText, MIN_PASSWORD_LENGTH } from "./messages";
import { errorClass, inputClass, labelClass, primaryButton } from "./styles";

export function SignUpForm({ next }: { next: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name") ?? "").replace(/\s+/g, " ").trim();
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (!name) {
      setError("მიუთითე სახელი და გვარი.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError("პაროლი მინიმუმ 8 სიმბოლოსგან უნდა შედგებოდეს.");
      return;
    }
    setError(null);
    setPending(true);
    try {
      const { error: err } = await withRateLimitRetry(() => authClient.signUp.email({ email, password, name: name.slice(0, 80) }), {
        onWait: (left) => setNotice(authText.busy(left)),
      });
      setNotice(null);
      if (err) {
        setError(authErrorMessage(err, "sign-up"));
        setPending(false);
        return;
      }
      // Full navigation: the server must see the new session cookie. For an invite this lands on /j/{code}?auto=1.
      rememberJoinIntent(next);
      window.location.replace(safeNextPath(next));
    } catch {
      setError(authErrorMessage(null, "sign-up"));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="name" className={labelClass}>
          {authText.name}
        </label>
        <input id="name" name="name" type="text" autoComplete="name" required maxLength={80} className={inputClass} />
      </div>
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
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          className={inputClass}
        />
        <p className="mt-1.5 text-meta text-muted">{authText.passwordHint}</p>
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
        {pending ? authText.signingUp : authText.signUp}
      </button>
    </form>
  );
}
