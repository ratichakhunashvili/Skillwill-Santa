const dateTime = new Intl.DateTimeFormat("ka-GE", {
  timeZone: "Asia/Tbilisi",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "21 დეკემბერი, 01:05" in Tbilisi time. Format on the server, so browser and server never disagree. */
export function formatTbilisi(iso: string): string {
  return dateTime.format(new Date(iso));
}
