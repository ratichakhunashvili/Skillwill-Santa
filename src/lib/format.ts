import { TIMEZONE } from "@/contracts";

const LOCALE = "ka-GE";

const gelWhole = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "GEL",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const gelCents = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "GEL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIMEZONE,
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: "UTC", // date-only values are anchored at noon UTC, so UTC keeps the calendar day
  day: "numeric",
  month: "long",
  year: "numeric",
});

const shortDateFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});

const shortDateTimeParts = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIMEZONE,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Money in lari, e.g. "50 ₾" or "12,50 ₾". pg returns numeric columns as strings, so strings are accepted. */
export function formatGel(amount: number | string): string {
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(n)) return "";
  return Number.isInteger(n) ? gelWhole.format(n) : gelCents.format(n);
}

/** ISO instant -> "24 დეკემბერი, 2026, 20:00" in Asia/Tbilisi. */
export function formatTbilisiDateTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "";
  return dateTimeFormatter.format(d);
}

function ymdToUtcNoon(ymd: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd);
  if (!m) return null;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "YYYY-MM-DD" -> "24 დეკემბერი, 2026" (calendar date, no timezone shift). */
export function formatTbilisiDate(ymd: string): string {
  const d = ymdToUtcNoon(ymd);
  return d ? dateFormatter.format(d) : "";
}

/** "YYYY-MM-DD" -> "24 დეკ." compact form for tight cards. */
export function formatTbilisiShortDate(ymd: string): string {
  const d = ymdToUtcNoon(ymd);
  return d ? shortDateFormatter.format(d) : "";
}

/** ISO instant -> "18 დეკ. · 18:00" (compact, Asia/Tbilisi) for event cards. */
export function formatTbilisiShortDateTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "";
  const p: Record<string, string> = {};
  for (const part of shortDateTimeParts.formatToParts(d)) p[part.type] = part.value;
  return `${p.day} ${p.month}. · ${p.hour}:${p.minute}`;
}

/** ISO instant -> "YYYY-MM-DDTHH:mm" Tbilisi wall-clock value for <input type="datetime-local">. */
export function toTbilisiInputValue(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "";
  const p: Record<string, string> = {};
  for (const part of partsFormatter.formatToParts(d)) p[part.type] = part.value;
  const hour = p.hour === "24" ? "00" : p.hour;
  return `${p.year}-${p.month}-${p.day}T${hour}:${p.minute}`;
}

/** Hostname of a product link for compact display (never the full raw URL). */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.length > 40 ? `${url.slice(0, 37)}…` : url;
  }
}

/** Only http(s) links are ever rendered as clickable. */
export function isSafeHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/** First letter(s) for avatar placeholders. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = Array.from(parts[0])[0] ?? "?";
  const second = parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] ?? "") : "";
  return (first + second).toUpperCase();
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Route params go straight into uuid columns; anything else is a 404, never a database error. */
export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

/** Server clock in ms. Call it from server components after the session has been read (request time). */
export function nowMs(): number {
  return Date.now();
}
