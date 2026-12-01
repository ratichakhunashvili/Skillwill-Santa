import "server-only";
import { randomInt } from "node:crypto";
import {
  JOIN_CODE_ALPHABET,
  JOIN_CODE_LENGTH,
  MAX_CAPACITY,
  MIN_PARTICIPANTS,
  type EventInput,
} from "@/contracts";
import { isIsoDate, parseTbilisiLocal } from "@/lib/tbilisi";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JOIN_CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
const MAX_BUDGET_GEL = 99_999_999.99; // numeric(10,2)
const MAX_NAME_LENGTH = 120;
export const MAX_PICKUP_NOTE_LENGTH = 300;

/** Guards every id that reaches SQL, so malformed ids become not_found instead of a 22P02 error. */
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

/** Trim, drop inner spaces/dashes, upper-case. Returns null unless it is a well-formed join code. */
export function normalizeJoinCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.replace(/[\s-]+/g, "").toUpperCase();
  return JOIN_CODE_RE.test(code) ? code : null;
}

export function generateJoinCode(): string {
  let code = "";
  for (let i = 0; i < JOIN_CODE_LENGTH; i++) code += JOIN_CODE_ALPHABET[randomInt(JOIN_CODE_ALPHABET.length)];
  return code;
}

// Inline field messages (Georgian). Error codes themselves are translated in src/i18n/ka.ts.
export const FIELD_MESSAGES = {
  name: `სახელწოდება სავალდებულოა (მაქსიმუმ ${MAX_NAME_LENGTH} სიმბოლო)`,
  budgetGel: "ბიუჯეტი 0 ლარზე მეტი უნდა იყოს",
  capacity: `მონაწილეთა რაოდენობა ${MIN_PARTICIPANTS}-დან ${MAX_CAPACITY}-მდე უნდა იყოს`,
  exchangeDate: "მიუთითე საჩუქრების გაცვლის სწორი თარიღი",
  drawAtLocal: "მიუთითე წილისყრის სწორი თარიღი და დრო",
  drawTimeInPast: "წილისყრის დრო მომავალში უნდა იყოს",
  exchangeBeforeDraw: "გაცვლის თარიღი წილისყრის დღეზე ადრე ვერ იქნება",
  capacityBelowMembers: "მონაწილეთა მაქსიმალური რაოდენობა ამჟამინდელ რაოდენობაზე ნაკლები ვერ იქნება",
  pickupNote: `აღების ადგილის აღწერა ${MAX_PICKUP_NOTE_LENGTH} სიმბოლოს არ უნდა აღემატებოდეს`,
} as const;

export interface ValidEventInput {
  name: string;
  budgetGel: number;
  capacity: number;
  exchangeDate: string; // YYYY-MM-DD
  drawAtIso: string; // UTC instant
  drawDateTbilisi: string; // YYYY-MM-DD of the draw in Asia/Tbilisi
  /** undefined = not sent (keep the stored note on update); null = no note. */
  pickupNote: string | null | undefined;
}

export type EventInputCheck =
  | { ok: true; value: ValidEventInput }
  | { ok: false; fieldErrors: Record<string, string> };

/** Pure field validation. Time-vs-now checks happen against the database clock in the service. */
export function validateEventInput(input: unknown): EventInputCheck {
  const src = (input && typeof input === "object" ? input : {}) as Partial<Record<keyof EventInput, unknown>>;
  const fieldErrors: Record<string, string> = {};

  const name = typeof src.name === "string" ? src.name.trim() : "";
  const nameLength = [...name].length;
  if (nameLength < 1 || nameLength > MAX_NAME_LENGTH) fieldErrors.name = FIELD_MESSAGES.name;

  const rawBudget = src.budgetGel;
  const budgetGel = typeof rawBudget === "number" && Number.isFinite(rawBudget) ? Math.round(rawBudget * 100) / 100 : NaN;
  if (!(budgetGel > 0 && budgetGel <= MAX_BUDGET_GEL)) fieldErrors.budgetGel = FIELD_MESSAGES.budgetGel;

  const capacity = src.capacity;
  if (typeof capacity !== "number" || !Number.isInteger(capacity) || capacity < MIN_PARTICIPANTS || capacity > MAX_CAPACITY) {
    fieldErrors.capacity = FIELD_MESSAGES.capacity;
  }

  const exchangeDate = typeof src.exchangeDate === "string" ? src.exchangeDate : "";
  if (!isIsoDate(exchangeDate)) fieldErrors.exchangeDate = FIELD_MESSAGES.exchangeDate;

  let drawAtIso = "";
  let drawDateTbilisi = "";
  try {
    const local = src.drawAtLocal as string;
    drawAtIso = parseTbilisiLocal(local).toISOString();
    drawDateTbilisi = local.slice(0, 10);
  } catch {
    fieldErrors.drawAtLocal = FIELD_MESSAGES.drawAtLocal;
  }

  let pickupNote: string | null | undefined;
  if (src.pickupNote === undefined) pickupNote = undefined;
  else if (src.pickupNote === null) pickupNote = null;
  else if (typeof src.pickupNote !== "string") fieldErrors.pickupNote = FIELD_MESSAGES.pickupNote;
  else {
    const note = src.pickupNote.normalize("NFC").replace(/\r\n?/g, "\n").trim();
    if ([...note].length > MAX_PICKUP_NOTE_LENGTH) fieldErrors.pickupNote = FIELD_MESSAGES.pickupNote;
    else pickupNote = note || null;
  }

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return {
    ok: true,
    value: { name, budgetGel, capacity: capacity as number, exchangeDate, drawAtIso, drawDateTbilisi, pickupNote },
  };
}
