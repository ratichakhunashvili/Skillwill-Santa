// Shared types and limits (docs/design.md).

export const MIN_PARTICIPANTS = 3;

/** The signed-in Google account. */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
}

// ---------- One draw ----------

export const NAME_MAX = 40;
export const WISH_MAX = 1000;

export type SantaError =
  | "unauthenticated"
  | "forbidden"
  | "validation"
  | "draw_done"
  | "not_drawn"
  | "removed"
  | "not_joined"
  | "too_few"
  | "not_found"
  | "unknown";

export type Result = { ok: true } | { ok: false; error: SantaError };

/** Longest budget or date line an admin can save. The database checks the same number. */
export const EVENT_FIELD_MAX = 100;

/** What participants are told about the event. An empty line is not shown. */
export interface EventInfo {
  budget: string;
  drawDay: string;
  handOver: string;
}

export interface NameInput {
  firstName: string;
  lastName: string;
  groupName: string;
}

export interface Person {
  firstName: string;
  lastName: string;
  groupName: string | null;
  wish: string;
}

/** What the signed-in person sees on "/". Only their own recipient ever appears here. */
export type View =
  | { state: "removed" }
  | { state: "closed" }
  | { state: "not_joined" }
  | { state: "waiting"; me: Person; count: number }
  | { state: "drawn"; me: Person; count: number; recipient: Person };

export interface AdminOverview {
  drawnAt: string | null;
  count: number;
  participants: {
    userId: string;
    firstName: string;
    lastName: string;
    groupName: string | null;
    email: string;
    hasWish: boolean;
  }[];
}
