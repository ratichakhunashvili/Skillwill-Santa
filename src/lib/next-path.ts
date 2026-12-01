// Safe handling of the `next` parameter used to return people to the page they came from
// (typically an invite link /j/{code}?auto=1). Pure: usable on the server, in the proxy and in the browser.

export const DEFAULT_NEXT_PATH = "/events";
const MAX_LENGTH = 2000;

/** Pages that must never be a sign-in destination (would bounce people between the forms). */
const AUTH_PAGES = /^\/(sign-in|sign-up)(?:[/?#]|$)/;

/**
 * Returns `raw` only when it is a same-site path: starts with exactly one "/", has no backslashes or control
 * characters (browsers strip tabs/newlines and treat "\" as "/", which would turn "/\t/evil.com" into
 * "//evil.com"), and resolves to the same origin. Anything else becomes "/events".
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (typeof raw !== "string") return DEFAULT_NEXT_PATH;
  if (raw.length === 0 || raw.length > MAX_LENGTH) return DEFAULT_NEXT_PATH;
  if (raw[0] !== "/" || raw[1] === "/" || raw[1] === "\\") return DEFAULT_NEXT_PATH;
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return DEFAULT_NEXT_PATH;
  if (AUTH_PAGES.test(raw)) return DEFAULT_NEXT_PATH;
  try {
    const probe = new URL(raw, "http://next-path.invalid");
    if (probe.origin !== "http://next-path.invalid") return DEFAULT_NEXT_PATH;
  } catch {
    return DEFAULT_NEXT_PATH;
  }
  return raw;
}

/** Link to a sign-in/up page that returns to `next` afterwards. */
export function withNext(page: "/sign-in" | "/sign-up", next: string): string {
  return `${page}?next=${encodeURIComponent(safeNextPath(next))}`;
}

/** First value of a Next.js searchParams entry. */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
