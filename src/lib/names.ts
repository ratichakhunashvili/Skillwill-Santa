import { NAME_MAX } from "@/contracts";

function clean(v: unknown): string {
  return typeof v === "string" ? v.normalize("NFC").replace(/\s+/g, " ").trim() : "";
}

const tooLong = (s: string) => Array.from(s).length > NAME_MAX;

/** First word, then the rest: used to prefill the join form from the Google profile name. */
export function splitName(full: string | null | undefined): { firstName: string; lastName: string } {
  const [firstName = "", ...rest] = clean(full).split(" ");
  return { firstName, lastName: rest.join(" ") };
}

/** Validates untrusted input. Null when a required name is missing or anything is too long. */
export function parseName(input: unknown): { firstName: string; lastName: string; groupName: string | null } | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const firstName = clean(raw.firstName);
  const lastName = clean(raw.lastName);
  const groupName = clean(raw.groupName);
  if (!firstName || !lastName || [firstName, lastName, groupName].some(tooLong)) return null;
  return { firstName, lastName, groupName: groupName || null };
}
