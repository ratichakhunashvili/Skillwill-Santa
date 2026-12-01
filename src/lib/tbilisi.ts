// Asia/Tbilisi wall-clock <-> UTC instant conversion.
// Georgia is UTC+4 all year (no DST since 2005), so a fixed offset is exact.
// Safe to import from client components (no server-only dependencies).

const TBILISI_OFFSET_MS = 4 * 60 * 60 * 1000;
const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::00)?$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True if y-m-d is a real calendar date (rejects 2026-02-30 etc.). */
function isRealDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/**
 * Parse "YYYY-MM-DDTHH:mm" (optionally ":00" seconds, as some datetime-local inputs send)
 * interpreted as Asia/Tbilisi wall-clock time. Throws on anything else.
 */
export function parseTbilisiLocal(local: string): Date {
  const m = typeof local === "string" ? LOCAL_RE.exec(local) : null;
  if (!m) throw new RangeError(`Invalid Tbilisi local date-time: ${JSON.stringify(local)}`);
  const [y, mo, d, h, mi] = m.slice(1, 6).map(Number);
  if (!isRealDate(y, mo, d) || h > 23 || mi > 59) {
    throw new RangeError(`Invalid Tbilisi local date-time: ${JSON.stringify(local)}`);
  }
  return new Date(Date.UTC(y, mo - 1, d, h, mi) - TBILISI_OFFSET_MS);
}

/** Format an instant as "YYYY-MM-DDTHH:mm" in Asia/Tbilisi (value for <input type="datetime-local">). */
export function toTbilisiLocalInput(d: Date | string): string {
  const t = typeof d === "string" ? new Date(d) : d;
  const ms = t instanceof Date ? t.getTime() : Number.NaN;
  if (!Number.isFinite(ms)) throw new RangeError(`Invalid date: ${String(d)}`);
  return new Date(ms + TBILISI_OFFSET_MS).toISOString().slice(0, 16);
}

/** True if s is "YYYY-MM-DD" and a real calendar date. */
export function isIsoDate(s: string): boolean {
  const m = typeof s === "string" ? DATE_RE.exec(s) : null;
  return !!m && isRealDate(Number(m[1]), Number(m[2]), Number(m[3]));
}
