// Shared interfaces (v2, 2026-12-01: anonymity, avatars, admin, gift approval, email).
// See docs/design.md. Changing anything here needs the lead's OK, because several workers build against it.

export type UUID = string;

// ---------- Fixed rules ----------
export const MIN_PARTICIPANTS = 3;
export const MAX_CAPACITY = 5000;
export const TIMEZONE = "Asia/Tbilisi"; // UTC+4, no DST
export const JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1
export const JOIN_CODE_LENGTH = 6;

export type EventStatus = "open" | "drawn" | "cancelled_too_few";

// ---------- Avatars and generated names ----------
/** The owner's 20 icons, served from /avatars/{slug}.webp (256 px) and /avatars/{slug}-96.webp. */
export const AVATARS = [
  { slug: "tree", noun: "ნაძვის ხე" },
  { slug: "reindeer", noun: "ირემი" },
  { slug: "snowman", noun: "თოვლის კაცი" },
  { slug: "penguin", noun: "პინგვინი" },
  { slug: "bear", noun: "თეთრი დათვი" },
  { slug: "gingerbread", noun: "ჯანჯაფილის კაცუნა" },
  { slug: "candy-cane", noun: "კანფეტის ჯოხი" },
  { slug: "cocoa", noun: "კაკაოს ფინჯანი" },
  { slug: "pudding", noun: "საშობაო პუდინგი" },
  { slug: "tangerine", noun: "მანდარინი" },
  { slug: "bell", noun: "ზარი" },
  { slug: "ornament", noun: "საახალწლო ბურთი" },
  { slug: "stocking", noun: "საშობაო წინდა" },
  { slug: "mitten", noun: "ხელთათმანი" },
  { slug: "candle", noun: "სანთელი" },
  { slug: "gift", noun: "საჩუქარი" },
  { slug: "sleigh", noun: "მარხილი" },
  { slug: "nutcracker", noun: "მაკნატუნა" },
  { slug: "chichilaki", noun: "ჩიჩილაკი" },
  { slug: "star", noun: "ვარსკვლავი" },
] as const;
export type AvatarSlug = (typeof AVATARS)[number]["slug"];

/** Adjectives for generated names ("{adjective} {noun}"). Georgian adjectives do not inflect for gender. */
export const ALIAS_ADJECTIVES = [
  "იდუმალი", "ფარული", "ცბიერი", "მხიარული", "ჭკვიანი", "თბილი", "ხალისიანი", "მოციმციმე",
  "ნიღბიანი", "ცნობისმოყვარე", "უჩინარი", "ჯადოსნური", "მომღიმარი", "თოვლიანი", "ლაღი", "კეთილი",
  "გულუხვი", "ოქროსფერი", "ფიფქიანი", "მეოცნებე",
  "ბედნიერი", "ცელქი", "ნაზი", "მამაცი", "ბრწყინვალე", "ფუმფულა", "ცქრიალა", "მშვიდი",
  "ზღაპრული", "ტკბილი", "მზიანი", "წყნარი", "გაბედული", "მოსიყვარულე", "ყინულოვანი", "ვარსკვლავიანი",
  "მოხერხებული", "დიდებული", "ნათელი", "სიტყვაძუნწი",
] as const;

// ---------- Error codes (Georgian messages live in src/i18n/ka.ts) ----------
export type ErrorCode =
  | "unauthenticated"
  | "forbidden" // includes "not an admin" and "removed by the organiser"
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
  | "not_drawn_yet" // gift actions before the draw
  | "gift_already_approved" // giver tries to un-mark an approved gift
  | "gift_not_ready" // admin approves a gift the Santa has not marked ready
  | "email_failed" // approval saved, but the notification could not be sent (retry from admin)
  | "unknown";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: ErrorCode; fieldErrors?: Record<string, string> };

// ---------- People ----------
/** The signed-in person. `name` and `email` are private: shown only to that person and to admins. */
export interface SessionUser {
  id: UUID;
  name: string; // real name (profiles.display_name)
  email: string;
  alias: string; // generated public name, e.g. "იდუმალი ირემი"
  avatar: AvatarSlug;
  isAdmin: boolean;
}

/** How a person appears to everyone except admins: generated name + icon. Never a real name, email or photo. */
export interface PersonRef {
  userId: UUID;
  alias: string;
  avatar: AvatarSlug;
}

/** How a person appears to admins only. */
export interface AdminPersonRef extends PersonRef {
  realName: string;
  email: string;
}

// ---------- Wishlist ----------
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

// ---------- Events ----------
export interface EventInput {
  name: string;
  budgetGel: number; // > 0
  capacity: number; // MIN_PARTICIPANTS..MAX_CAPACITY; the admin host is NOT auto-joined
  exchangeDate: string; // "YYYY-MM-DD", must be on/after the draw date (Tbilisi)
  drawAtLocal: string; // "YYYY-MM-DDTHH:mm" wall-clock time in Asia/Tbilisi, must be in the future
  pickupNote?: string | null; // where approved gifts are collected, ≤ 300 chars; shown to members and in the email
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
  isMember: boolean; // false for an admin viewing an event they organise but did not join
  recipient: PersonRef | null; // the CURRENT user's own recipient only; null before draw / non-member
}

/** Shown on /j/[code] before sign-in or joining. Contains nothing secret. */
export interface EventPreview {
  id: UUID;
  name: string;
  budgetGel: number;
  capacity: number;
  memberCount: number;
  exchangeDate: string;
  drawAt: string;
  status: EventStatus;
}

/** The event page lists this many members at first; "show more" loads EVENT_MEMBERS_PAGE at a time. */
export const EVENT_MEMBERS_PREVIEW = 24;
export const EVENT_MEMBERS_PAGE = 50;

export interface EventDetail extends EventSummary {
  joinCode: string; // the share link is /j/{joinCode}
  pickupNote: string | null;
  members: PersonRef[]; // the FIRST EVENT_MEMBERS_PREVIEW members by generated name (memberCount has the total); generated names + icons only, never who-drew-whom
  drawnAt: string | null;
}

// ---------- Gifts ----------
/** Per giver per event. "ready" = the Santa says the gift is prepared/handed in; "approved" = admin confirmed it. */
export type GiftStatus = "not_ready" | "ready" | "approved";

export interface MyAssignment {
  eventId: UUID;
  receiver: PersonRef; // generated name + icon only
  wishlist: WishlistItem[]; // may be empty
  giftStatus: GiftStatus; // the current user's own gift for this receiver
}

/** What a recipient learns about the gift coming to them: only that it is approved and ready to collect. */
export interface IncomingGift {
  eventId: UUID;
  approved: boolean;
  approvedAt: string | null;
}

export type EmailStatus = "none" | "queued" | "sent" | "failed" | "skipped_no_provider";

/** Admin dashboard row: one per giver in a drawn event. Admin-only — contains real names and the pairing. */
export interface AdminGiftRow {
  eventId: UUID;
  eventName: string;
  giver: AdminPersonRef;
  recipient: AdminPersonRef;
  status: GiftStatus;
  readyAt: string | null;
  approvedAt: string | null;
  emailStatus: EmailStatus;
  emailError: string | null; // provider/transport error of the last failed send (admin-only)
}

/** The admin's per-event giver list is paged so one 2,500-person event stays a small page. */
export const ADMIN_PAGE_SIZE = 25;

/** Dashboard filter: all, gifts ready for approval, approved, not ready, or approved gifts whose email is not yet sent. */
export type AdminGiftFilter = "all" | "ready" | "approved" | "not_ready" | "email_unsent";
export const ADMIN_GIFT_FILTERS: readonly AdminGiftFilter[] = ["all", "ready", "approved", "not_ready", "email_unsent"];

/** Counts for one drawn event on the admin overview. */
export interface AdminEventStats {
  eventId: UUID;
  total: number; // givers
  notReady: number;
  ready: number; // waiting for the admin's approval
  approved: number;
  emailsUnsent: number; // approved gifts whose email is not "sent" yet (waiting, failed or no provider)
  emailsFailed: number;
}

/** One page of an event's givers (admin-only), after search and filter. */
export interface AdminGiftPage {
  rows: AdminGiftRow[];
  total: number; // matching rows over all pages
  page: number; // 1-based, clamped to the last page
  pageCount: number;
}

export type JoinResult = { eventId: UUID; alreadyMember: boolean };

export type DrawTrigger = "manual" | "scheduled" | "lazy";

export type DrawOutcome =
  | { outcome: "drawn"; participantCount: number }
  | { outcome: "already_drawn" }
  | { outcome: "cancelled_too_few"; participantCount: number }
  | { outcome: "already_cancelled" }
  | { outcome: "too_few"; participantCount: number }
  | { outcome: "not_due" }
  | { outcome: "not_found" }
  | { outcome: "forbidden" };

// ---------- Server function signatures (implementations in src/server/**) ----------
// auth — src/server/auth/session.ts
//   getCurrentUser(): Promise<SessionUser | null>        // upserts profiles; assigns alias+avatar on first sight
//   requireUser(nextPath: string): Promise<SessionUser>
//   requireAdmin(nextPath: string): Promise<SessionUser> // non-admins get notFound()
// profile — src/server/people/profile.ts
//   setAvatar(userId, avatar: AvatarSlug): Promise<ActionResult<{ alias: string; avatar: AvatarSlug }>>  // alias noun follows the icon
//   rerollAlias(userId): Promise<ActionResult<{ alias: string }>>   // new adjective, same icon, unique
//   updateRealName(userId, name: string): Promise<ActionResult>     // private name, 1–80 chars
// wishlist — src/server/wishlist/service.ts (writes: owner only, unchanged)
//   addItem / updateItem / deleteItem / moveItem(userId, …)
// wishlist reads — src/server/wishlist/read.ts
//   listWishlist(ownerId): Promise<WishlistItem[]>   // INTERNAL: callers must already have authorised the viewer
// events — src/server/events/service.ts (create/update/draw/remove: admins only)
//   createEvent(adminId, input) · updateEvent(adminId, eventId, input)
//   updatePickupNote(adminId, eventId, note: string | null): Promise<ActionResult>   // any status, ≤ 300 chars
//   getEventPreview(joinCode) · getEventForViewer(userId, eventId): Promise<EventDetail | null>  // member or admin; lazy draw first
//   listMyEvents(userId, opts?: { isAdmin?: boolean }): Promise<EventSummary[]>   // admins: every event; others: events they joined
//   joinEvent(userId, joinCode) · leaveEvent(userId, eventId) · removeMember(adminId, eventId, memberId)
// draw — src/server/draw/run-draw.ts: runDraw(eventId, trigger, actorUserId?) · runDueDraws()
// assignments — src/server/draw/assignment.ts (the ONLY module that reads assignments)
//   getMyAssignment(giverId, eventId): Promise<MyAssignment | null>
//   markGiftReady(giverId, eventId, ready: boolean): Promise<ActionResult<{ giftStatus: GiftStatus }>>
//   getIncomingGift(receiverId, eventId): Promise<IncomingGift | null>
//   listGiftRows(adminId, eventId?): Promise<AdminGiftRow[]>       // admins only
//   approveGift(adminId, eventId, giverId): Promise<ActionResult<{ emailStatus: EmailStatus }>>  // queues + sends email once
//   retryGiftEmail(adminId, eventId, giverId): Promise<ActionResult<{ emailStatus: EmailStatus }>>
// email — src/server/email/*: outbox table + Resend transport (RESEND_API_KEY, EMAIL_FROM); no key → "skipped_no_provider"
//
// Server actions: src/app/actions/{events,gifts,wishlist,profile,admin}.ts — each re-reads the session.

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
