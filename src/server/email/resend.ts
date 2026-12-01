import "server-only";

// Resend transport over its REST API (no SDK): POST https://api.resend.com/emails.
// Never throws: every failure becomes { ok: false, error } so the caller can record it on the outbox row.
// Errors may contain the address, so callers store them in the database and log only the HTTP status.

export const RESEND_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_ERROR_LENGTH = 500;

export interface OutgoingEmail {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Same key => Resend sends at most once (keys live 24 h). One key per outbox row. */
  idempotencyKey: string;
}

export type SendResult =
  | { ok: true; providerId: string }
  | { ok: false; error: string; httpStatus: number | null };

/** Success: { id }. Error: { statusCode, name, message }. */
interface ResendResponse {
  id?: unknown;
  name?: unknown;
  message?: unknown;
}

function clip(s: string): string {
  return s.length > MAX_ERROR_LENGTH ? `${s.slice(0, MAX_ERROR_LENGTH - 1)}…` : s;
}

export async function sendViaResend(
  apiKey: string,
  email: OutgoingEmail,
  options: { timeoutMs?: number } = {},
): Promise<SendResult> {
  let res: Response;
  try {
    res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": email.idempotencyKey,
      },
      body: JSON.stringify({
        from: email.from,
        to: [email.to],
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    const name = (err as Error)?.name ?? "Error";
    return {
      ok: false,
      httpStatus: null,
      error: name === "TimeoutError" || name === "AbortError" ? "timeout" : `network error (${name})`,
    };
  }

  let body: ResendResponse | null = null;
  try {
    body = (await res.json()) as ResendResponse | null;
  } catch {
    body = null;
  }

  if (res.ok && typeof body?.id === "string" && body.id) return { ok: true, providerId: body.id };

  const parts = [`HTTP ${res.status}`];
  if (typeof body?.name === "string") parts.push(body.name);
  if (typeof body?.message === "string") parts.push(body.message);
  if (res.ok) parts.push("response without an email id");
  return { ok: false, httpStatus: res.status, error: clip(parts.join(" · ")) };
}
