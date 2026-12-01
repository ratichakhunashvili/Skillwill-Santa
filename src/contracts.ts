// Shared interfaces agreed before parallel work. See docs/design.md and docs/plan.md.
// Changing anything here needs the lead's (main conversation's) OK, because three workers build against it.

export type UUID = string;

// ---------- Fixed rules ----------
export const MIN_PARTICIPANTS = 3;
export const MAX_CAPACITY = 1000;
export const TIMEZONE = "Asia/Tbilisi"; // UTC+4, no DST
export const JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1
export const JOIN_CODE_LENGTH = 6;

export type EventStatus = "open" | "drawn" | "cancelled_too_few";

// ---------- Error codes (Georgian messages live in src/i18n/ka.ts, owned by Worker 3) ----------
export type ErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "validation"
  | "event_full"
  | "event_closed" // drawn or cancelled
  | "deadline_passed" // draw_at reached (by DB clock) but draw not run yet
  | "too_few_participants" // manual draw below MIN_PARTICIPANTS; joining stays open
  | "already_drawn"
  | "capacity_below_members"
  | "draw_time_in_past"
  | "exchange_before_draw"
  | "unknown";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: ErrorCode; fieldErrors?: Record<string, string> };

// ---------- People / auth (Worker 2) ----------
export interface SessionUser {
  id: UUID; // Neon Auth user id == profiles.user_id
  name: string; // profiles.display_name
  email: string;
  image: string | null;
}

export interface PersonRef {
  userId: UUID;
  displayName: string;
  image: string | null;
}

export interface PersonSummary extends PersonRef {
  itemCount: number;
}

// ---------- Wishlist (Worker 2 writes; read helper is shared) ----------
export interface WishlistItem {
  id: UUID;
  name: string;
  note: string | null;
  url: string | null;
  priceGel: number | null;
  position: number;
}

export interface WishlistItemInput {
  name: string;
  note?: string | null;
  url?: string | null; // http(s) only
  priceGel?: number | null; // >= 0, 2 decimals
}

// ---------- Events (Worker 1) ----------
export interface EventInput {
  name: string;
  budgetGel: number; // > 0
  capacity: number; // MIN_PARTICIPANTS..MAX_CAPACITY, host counts toward it
  exchangeDate: string; // "YYYY-MM-DD", must be on/after the draw date (Tbilisi)
  drawAtLocal: string; // "YYYY-MM-DDTHH:mm" wall-clock time in Asia/Tbilisi, must be in the future
}

export interface EventSummary {
  id: UUID;
  name: string;
  budgetGel: number;
  capacity: number;
  memberCount: number;
  exchangeDate: string; // "YYYY-MM-DD"
  drawAt: string; // ISO 8601 UTC
  status: EventStatus;
  isHost: boolean;
  recipient: PersonRef | null; // the CURRENT user's own recipient only; null before draw
}

/** Shown on /j/[code] before sign-in or joining. Contains nothing secret. */
export interface EventPreview {
  id: UUID;
  name: string;
  hostName: string;
  budgetGel: number;
  capacity: number;
  memberCount: number;
  exchangeDate: string;
  drawAt: string;
  status: EventStatus;
}

export interface EventDetail extends EventSummary {
  hostId: UUID; // the organiser is visible to members anyway; used for the exact host badge
  hostName: string;
  joinCode: string; // visible to members; the share link is /j/{joinCode}
  members: PersonRef[]; // names only, never who-drew-whom
  drawnAt: string | null;
}

export interface MyAssignment {
  eventId: UUID;
  receiver: PersonRef;
  wishlist: WishlistItem[]; // may be empty
}

export type JoinResult = { eventId: UUID; alreadyMember: boolean };

export type DrawTrigger = "manual" | "scheduled" | "lazy";

export type DrawOutcome =
  | { outcome: "drawn"; participantCount: number } // this call performed the draw
  | { outcome: "already_drawn" } // someone else won; existing assignments untouched
  | { outcome: "cancelled_too_few"; participantCount: number } // this call closed the event
  | { outcome: "already_cancelled" }
  | { outcome: "too_few"; participantCount: number } // manual below minimum; stays open
  | { outcome: "not_due" } // scheduled/lazy before draw_at
  | { outcome: "not_found" }
  | { outcome: "forbidden" }; // manual by non-host

// ---------- Server function signatures (implementations in src/server/**) ----------
// Worker 2 — src/server/auth/session.ts
//   getCurrentUser(): Promise<SessionUser | null>        // also upserts the profiles row
//   requireUser(nextPath: string): Promise<SessionUser>  // redirects to /sign-in?next=<nextPath> when signed out
// Worker 2 — src/server/wishlist/service.ts
//   addItem(userId, input: WishlistItemInput): Promise<ActionResult<WishlistItem>>
//   updateItem(userId, itemId, input: WishlistItemInput): Promise<ActionResult<WishlistItem>>
//   deleteItem(userId, itemId): Promise<ActionResult>
//   moveItem(userId, itemId, direction: "up" | "down"): Promise<ActionResult>
// Shared — src/server/wishlist/read.ts
//   listWishlist(ownerId): Promise<WishlistItem[]>
// Worker 2 — src/server/people/service.ts
//   searchPeople(query: string, limit?: number): Promise<PersonSummary[]>   // Georgian + Latin, min 1 char
//   getPerson(userId): Promise<{ person: PersonRef; wishlist: WishlistItem[] } | null>
//   updateDisplayName(userId, name: string): Promise<ActionResult>
// Worker 1 — src/server/events/service.ts
//   createEvent(hostId, input: EventInput): Promise<ActionResult<{ eventId: UUID; joinCode: string }>>
//   updateEvent(hostId, eventId, input: EventInput): Promise<ActionResult>   // only while open
//   getEventPreview(joinCode): Promise<EventPreview | null>
//   getEventForMember(userId, eventId): Promise<EventDetail | null>          // null if not a member; runs lazy draw first
//   listMyEvents(userId): Promise<EventSummary[]>                           // runs lazy draw for due events first
//   joinEvent(userId, joinCode): Promise<ActionResult<JoinResult>>          // idempotent
//   leaveEvent(userId, eventId): Promise<ActionResult>                      // only while open; host cannot leave
//   removeMember(hostId, eventId, memberId): Promise<ActionResult>          // only while open; not the host
// Worker 1 — src/server/draw/run-draw.ts
//   runDraw(eventId, trigger: DrawTrigger, actorUserId?: UUID): Promise<DrawOutcome>
//   runDueDraws(): Promise<{ processed: number }>
// Worker 1 — src/server/draw/assignment.ts   (THE ONLY read path for assignments)
//   getMyAssignment(giverId, eventId): Promise<MyAssignment | null>
//
// Server actions (client components call these; they read the session themselves):
// Worker 1 — src/app/actions/events.ts
//   createEventAction(input: EventInput): Promise<ActionResult<{ eventId: UUID; joinCode: string }>>
//   updateEventAction(eventId, input: EventInput): Promise<ActionResult>
//   joinEventAction(joinCode): Promise<ActionResult<JoinResult>>
//   leaveEventAction(eventId): Promise<ActionResult>
//   removeMemberAction(eventId, memberId): Promise<ActionResult>
//   drawNowAction(eventId): Promise<ActionResult<DrawOutcome>>
// Worker 2 — src/app/actions/wishlist.ts and src/app/actions/profile.ts
//   addItemAction(input), updateItemAction(itemId, input), deleteItemAction(itemId), moveItemAction(itemId, direction)
//   updateDisplayNameAction(name)
