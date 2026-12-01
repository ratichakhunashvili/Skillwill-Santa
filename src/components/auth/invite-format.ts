// Minimal Georgian formatting for the invite page (no dependency on the app-wide format helpers).

export function gel(n: number): string {
  return `${new Intl.NumberFormat("ka-GE", { maximumFractionDigits: 2 }).format(n)} ₾`;
}

export function tbilisiDateTime(iso: string): string {
  return new Intl.DateTimeFormat("ka-GE", {
    timeZone: "Asia/Tbilisi",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

/** "YYYY-MM-DD" -> long Georgian date (calendar date, no time zone shift). */
export function calendarDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat("ka-GE", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}
