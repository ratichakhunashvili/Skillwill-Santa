"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { safeNextPath } from "@/lib/next-path";
import { MIN_PASSWORD_LENGTH, authText, resetErrorMessage } from "./messages";
import { errorClass, inputClass, labelClass, primaryButton, secondaryButton } from "./styles";

/**
 * Password reset with a one-time code (Neon Auth email OTP; codes work with Neon's built-in email sender).
 * Step 1: email -> code sent. Step 2: code + new password -> password reset, signed in, back to `next`.
 * The first step never reveals whether an account exists for the address.
 */
export function ForgotPasswordForm({ next }: { next: string }) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function sendCode(e?: FormEvent<HTMLFormElement>) {
    e?.preventDefault();
    const address = email.trim();
    if (!address) {
      setError(authText.reset.emailRequired);
      return;
    }
    setError(null);
    setPending(true);
    try {
      const { error: err } = await authClient.emailOtp.sendVerificationOtp({ email: address, type: "forget-password" });
      // Rate limits and server errors are shown; anything else (e.g. unknown address) looks like success.
      if (err && ((err.status ?? 0) >= 500 || err.status === 429)) {
        setError(resetErrorMessage(err));
      } else {
        // Same message whether or not the address has an account.
        setNotice(authText.reset.codeSent);
        setStep("code");
      }
    } catch {
      setError(resetErrorMessage(null));
    }
    setPending(false);
  }

  async function reset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const otp = String(form.get("otp") ?? "").replace(/\s+/g, "");
    const password = String(form.get("new-password") ?? "");
    const confirm = String(form.get("confirm-password") ?? "");
    if (!/^\d{6}$/.test(otp)) {
      setError(authText.reset.codeFormat);
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(authText.reset.passwordShort);
      return;
    }
    if (password !== confirm) {
      setError(authText.reset.passwordMismatch);
      return;
    }
    setError(null);
    setNotice(null);
    setPending(true);
    try {
      const address = email.trim();
      const { error: err } = await authClient.emailOtp.resetPassword({ email: address, otp, password });
      if (err) {
        setError(resetErrorMessage(err));
        setPending(false);
        return;
      }
      // Sign straight in with the new password; if that fails, the sign-in page is one tap away.
      const signedIn = await authClient.signIn.email({ email: address, password });
      window.location.replace(signedIn.error ? `/sign-in?reset=1` : safeNextPath(next));
    } catch {
      setError(resetErrorMessage(null));
      setPending(false);
    }
  }

  if (step === "email") {
    return (
      <form onSubmit={sendCode} className="flex flex-col gap-4" noValidate>
        <p className="text-base">{authText.reset.intro}</p>
        <div>
          <label htmlFor="reset-email" className={labelClass}>
            {authText.email}
          </label>
          <input
            id="reset-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </div>
        {error ? (
          <p role="alert" className={errorClass}>
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? authText.reset.sending : authText.reset.sendCode}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={reset} className="flex flex-col gap-4" noValidate>
      {notice ? (
        <p role="status" className="rounded-lg border-2 border-plum bg-gold px-3 py-2.5 text-base font-bold">
          {notice}
        </p>
      ) : null}
      <div>
        <label htmlFor="otp" className={labelClass}>
          {authText.reset.code}
        </label>
        <input
          id="otp"
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          className={`${inputClass} tracking-[0.4em]`}
        />
      </div>
      <div>
        <label htmlFor="new-password" className={labelClass}>
          {authText.reset.newPassword}
        </label>
        <input id="new-password" name="new-password" type="password" autoComplete="new-password" required className={inputClass} />
        <p className="mt-1 text-meta text-muted">{authText.passwordHint}</p>
      </div>
      <div>
        <label htmlFor="confirm-password" className={labelClass}>
          {authText.reset.confirmPassword}
        </label>
        <input id="confirm-password" name="confirm-password" type="password" autoComplete="new-password" required className={inputClass} />
      </div>
      {error ? (
        <p role="alert" className={errorClass}>
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? authText.reset.saving : authText.reset.save}
      </button>
      <button type="button" disabled={pending} onClick={() => void sendCode()} className={secondaryButton}>
        {authText.reset.resend}
      </button>
    </form>
  );
}
