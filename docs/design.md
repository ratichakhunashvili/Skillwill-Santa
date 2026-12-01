# Skillwill Secret Santa — agreed design

Approved by the product owner on 2026-12-01. This file is the source of truth for rules; `src/contracts.ts` is the source of truth for shared types and signatures.

## Decisions taken with defaults (owner may change later)
- Hosting: Vercel **Hobby** for the test deployment. Hobby terms are for personal, non-commercial use; a Skillwill-owned or Pro account may be needed for real use.
- Google sign-in: Neon Auth **shared Google credentials** (consent screen shows Neon). Swap in Skillwill's own Google OAuth client later — no code change.
- Logo: official main logo `public/brand/main-logo.png` ("SKILLWILL COLLEGE", from skillwill.edu.ge/path-selector). Small mark: `public/brand/sm-white-logo.png`.

## Verified environment (2026-12-01)
- Vercel team `ratichakhunashvilis-projects`, plan **hobby**. Neon org "Rati", plan **free** (100 CU-hours/project/month, 1 GB storage).
- Neon project `skillwill-secret-santa` (`empty-river-37955696`, aws-eu-central-1, Postgres 17).
  - `main` branch (`br-soft-heart-bgt3i4fm`) → test deployment. Auth URL `https://ep-lucky-dream-bge518l1.neonauth.c-9.eu-central-1.aws.neon.tech/neondb/auth`
  - `dev` branch (`br-fragrant-sound-bg2eow7b`) → local dev + automated tests (`.env.local`).
- Database locale C.UTF-8; `lower()` folds Georgian Mtavruli; `pg_trgm` produces trigrams for Georgian text (checked).
- Neon Auth (managed Better Auth): email+password on, email verification off, Google via shared credentials, localhost allowed. SDK `@neon/auth` 0.8.2, `createNeonAuth` from `@neon/auth/next/server`.

## Stack
Next.js 16 (App Router, TypeScript, Tailwind 4) · `pg` Pool on Neon pooled URL · Neon Auth · Vercel Schedules for the unattended draw · Vitest (integration tests on the `dev` branch) · Playwright (end-to-end).

## Product rules
**Language:** Georgian everywhere (`<html lang="ka">`), dates/times shown in Asia/Tbilisi.

**Accounts:** register with any email + password, or Google. After sign-in from an invite, the user lands back on that invite and is joined. Display name comes from sign-up (or Google) and can be edited.

**Wishlist:** one per person, shared by all their events. Item = name (required), note, product link (http/https), price in GEL (all optional). Owner can add, edit, delete, reorder. **Visible to every signed-in user** — the editor always says so.

**Search:** any signed-in user finds any profile by name, Georgian or Latin (transliteration both ways: "nuca" ↔ "ნუცა"). Results show name, avatar and item count; opening one shows the wishlist. Never emails, never event membership, never assignments.

**Events:** any signed-in user can create many. Fields: name, budget (GEL > 0), capacity (3–1000, host counts), exchange date (≥ draw date), draw date+time in Asia/Tbilisi (must be in the future). Host is auto-joined. Members see name, budget, exchange date, draw time, member names, join code/link. Before the draw the host can edit settings (capacity ≥ current members) and remove members; members can leave (host cannot).

**Joining:** via `/j/{code}` link or by typing the 6-char code. One transaction locks the event row (`select … for update`), checks `status = 'open'`, **database clock** `now() < draw_at`, `member_count < capacity`; inserts `on conflict do nothing`. Re-opening an invite never takes a second seat. Two users racing for the last seat: exactly one wins; the other gets `event_full`. A join after `draw_at` is rejected (`deadline_passed` or `event_closed`) even if no draw has run yet.

**QR invite (added 2026-12-01):** every event has its own QR code encoding `https://<site>/j/{joinCode}` — scanning it runs the normal invite flow. Plum-ink modules on white, the Skillwill Santa parcel (from the owner's master logo) on a white badge in the centre, error correction H (badge covers < 8% of the code). Served as SVG by `GET /events/{id}/qr` to members only (`?download=1` = attachment), never cached publicly. Shown in the invite box while the event is open, with a download button.

**Removal is final:** a member the host removes cannot rejoin that event with its code (`event_removed_members`); a member who leaves voluntarily can.

**Invite auto-join:** `/j/{code}?auto=1` auto-joins only when the same tab just completed our own sign-in/up/Google for that code (sessionStorage intent); a shared `?auto=1` link alone shows the join button.

**Draw:** one function `runDraw(eventId, trigger)` used by all triggers:
1. `manual` — host's "Draw now" button (any time while open).
2. `scheduled` — Vercel Schedule runs `runDueDraws()`; processes every open event with `draw_at <= now()`.
3. `lazy` — any member's page load of an event (or event list) whose `draw_at` has passed.

Inside one transaction holding the event row lock:
- status `drawn` → `already_drawn` (existing assignments returned untouched). status `cancelled_too_few` → `already_cancelled`.
- `manual` by a non-host → `forbidden`. `scheduled`/`lazy` with `now() < draw_at` → `not_due`.
- Participants = members at this moment (for scheduled/lazy that is everyone who joined before the cutoff, because joins after `draw_at` are impossible). Empty wishlists are included.
- Fewer than 3: `manual` → `too_few`, event stays open; `scheduled`/`lazy` → status `cancelled_too_few`, `closed_at = now()`, shown in Georgian to members.
- Otherwise: uniformly random derangement using `crypto.randomInt` (shuffle, reject if any fixed point, retry). Each gives once, receives once, never self; mutual pairs allowed (impossible only when n = 3). Insert assignments, set `status = 'drawn'`, `drawn_at = closed_at = now()`. A successful early manual draw closes joining immediately.
Concurrency: manual + scheduled together, or a retried schedule, serialize on the row lock; the loser sees `already_drawn`; the first assignments survive.

**Secrecy of assignments:**
- Only `src/server/draw/**` touches the `assignments` table. The only read is `getMyAssignment(giverId = current user, eventId)`.
- No endpoint, action, page or search ever returns another giver's assignment — including to the host.
- Pages showing an assignment are dynamic (read the session cookie), not statically cached; responses for them must not be publicly cacheable.
- Draw results and logs contain counts and event ids only, never user pairs.

**After the draw:** the event page leads with "შენ საჩუქარს ყიდულობ: {name}", the recipient's wishlist with clickable product links, budget and exchange date. Empty wishlist → name still shown with a "ჯერ არაფერი დაუმატებია" note. Each event shows its own recipient. The assignment is visible whenever the user signs back in.

**Out of scope (release 1):** chat, anonymous questions, read receipts, completion tracking, email notifications, exclusions/couples rules.

## Look
Original Skillwill interface: near-black background, white text, Skillwill red `#d52b1e`, Noto Sans Georgian. Logo top-left. Decorative motif = the logo's stepped red pixel squares (pixel gifts/snow), used sparingly. Mobile-first: on an event page the recipient, budget and exchange date are visible without scrolling on a 375×812 screen.

## Scheduling and delay (Hobby, verified limits)
Vercel Schedules on Hobby: most frequent cron every 15 min, jitter always 15 min. Schedule `*/15 * * * *`, timezone UTC.
- A member who opens the event after the cutoff triggers the lazy draw → recipient in about 1 s (+~0.5 s if Neon is waking up).
- Unattended: draw completes 0–30 min after `draw_at` (typically ~15–20).
- Pro would allow every minute with 1-min jitter (≤ ~2 min).
- Neon free compute: a 15-min check wakes the database; measure CU-hours on the test deployment and report.
