import "server-only";
import { pool } from "@/server/db";
import { isAdmin } from "@/server/auth/admin";
import { EVENT_FIELD_MAX, type EventInfo, type Result } from "@/contracts";

export async function getEventInfo(): Promise<EventInfo> {
  const { rows } = await pool.query<EventInfo>(
    'select budget, draw_day as "drawDay", hand_over as "handOver" from draw_state',
  );
  return rows[0];
}

/** The three lines, trimmed, or null if any is missing, not text, or too long. */
function parse(input: unknown): EventInfo | null {
  if (typeof input !== "object" || input === null) return null;
  const clean = (key: keyof EventInfo) => {
    const value = (input as Record<string, unknown>)[key];
    if (typeof value !== "string") return null;
    const text = value.normalize("NFC").trim();
    return Array.from(text).length > EVENT_FIELD_MAX ? null : text;
  };
  const budget = clean("budget");
  const drawDay = clean("drawDay");
  const handOver = clean("handOver");
  return budget === null || drawDay === null || handOver === null ? null : { budget, drawDay, handOver };
}

export async function saveEventInfo(adminId: string, input: unknown): Promise<Result> {
  if (!(await isAdmin(adminId))) return { ok: false, error: "forbidden" };
  const info = parse(input);
  if (!info) return { ok: false, error: "validation" };
  await pool.query("update draw_state set budget = $1, draw_day = $2, hand_over = $3", [
    info.budget,
    info.drawDay,
    info.handOver,
  ]);
  return { ok: true };
}
