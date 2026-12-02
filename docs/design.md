# Skillwill Secret Santa — agreed design

Approved by the product owner on 2026-12-01. This file is the source of truth for rules; `src/contracts.ts` is the source of truth for shared types and signatures.

## Decisions taken with defaults (owner may change later)
- Hosting: Vercel **Hobby** for the test deployment. Hobby terms are for personal, non-commercial use; a Skillwill-owned or Pro account may be needed for real use.
- Google sign-in: Neon Auth **shared Google credentials** (consent screen shows Neon). Swap in Skillwill's own Google OAuth client later — no code change.
- Logo: official main logo `public/brand/main-logo.png` ("SKILLWILL COLLEGE", from skillwill.edu.ge/path-selector). Small mark: `public/brand/sm-white-logo.png`.

## Verified environment (2026-12-01)
- Vercel plan **hobby**; Neon plan **free** (100 CU-hours/project/month, 1 GB storage). Project ids, hosts and auth URLs live in the Neon Console and in environment variables, not in this repository.
- Neon project `skillwill-secret-santa` (aws-eu-central-1, Postgres 17).
  - `main` branch → production deployment.
  - `dev` branch → local dev + automated tests (`.env.local`).
- Database locale C.UTF-8; `lower()` folds Georgian Mtavruli; `pg_trgm` produces trigrams for Georgian text (checked).
- Neon Auth (managed Better Auth): email+password on, email verification off, Google via shared credentials, localhost allowed. SDK `@neon/auth` 0.8.2, `createNeonAuth` from `@neon/auth/next/server`.

## Stack
Next.js 16 (App Router, TypeScript, Tailwind 4) · `pg` Pool on Neon pooled URL · Neon Auth · Vercel Schedules for the unattended draw · Vitest (integration tests on the `dev` branch) · Playwright (end-to-end).

## Product rules
**Language:** Georgian everywhere (`<html lang="ka">`), dates/times shown in Asia/Tbilisi.

**Accounts:** register with any email + password, or Google. After sign-in from an invite, the user lands back on that invite and is joined. Display name comes from sign-up (or Google) and can be edited.

**Wishlist:** one per person, shared by all their events. Item = name (required), note, product link (http/https), price in GEL (all optional). Owner can add, edit, delete, reorder. **Visible to every signed-in user** — the editor always says so.

**Search:** any signed-in user finds any profile by name, Georgian or Latin (transliteration both ways: "nuca" ↔ "ნუცა"). Results show name, avatar and item count; opening one shows the wishlist. Never emails, never event membership, never assignments.

**Events:** any signed-in user can create many. Fields: name, budget (GEL > 0), capacity (3–5000; the admin host is not auto-joined), exchange date (≥ draw date), draw date+time in Asia/Tbilisi (must be in the future). Host is auto-joined. Members see name, budget, exchange date, draw time, member names, join code/link. Before the draw the host can edit settings (capacity ≥ current members) and remove members; members can leave (host cannot).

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

---

# v2 — anonymity, admin, gift approval, email, avatars (approved 2026-12-01)

Owner's decisions: **fully anonymous**, **only the admin creates events**, **emails from a Skillwill domain** (Resend), **admin = the owner's Skillwill account**. These rules replace any v1 rule they contradict.

**Generated identities.** On first sign-in every profile gets a random avatar (one of the owner's 20 icons in `public/avatars`) and a unique generated name `"{adjective} {avatar noun}"` from `AVATARS` / `ALIAS_ADJECTIVES` (e.g. "იდუმალი ირემი"); when all 400 combinations are used, append " 2", " 3", …. People can pick another icon (the noun follows the icon) or re-roll the adjective. Everywhere a non-admin sees another person (member lists, recipient card, event list) they see **only** generated name + icon — never real name, email or Google photo. Real name is collected at sign-up, is private, and is shown only to that person (profile) and to admins.

**Directory removed.** No people search, no `/people` pages. A wishlist is visible only to: its owner, the owner's Santa in a drawn event (through `getMyAssignment`), and admins.

**Admin.** Admin rights come from the `admins` table (`user_id`), granted manually by user id — never by email match (email verification is off, so an email alone proves nothing). Admins create, edit, draw and manage all events; the creating admin is the host but is **not** auto-joined (admins can join through the QR/link like anyone). Admins see real names, emails and the giver→recipient pairing on the admin dashboard — this is the deliberate exception to assignment secrecy, needed so the admin can label and hand over gifts. Non-admins still see only their own assignment.

**Gift flow.**
1. After the draw, the Santa sees their recipient (generated name + icon + wishlist) and a button **"საჩუქარი მზადაა"** — meaning the gift is prepared and handed to the organiser. They can undo it until it is approved.
2. The admin dashboard (`/admin`) lists, per drawn event, every giver with status (not ready / ready / approved), real names of giver and recipient, and an **Approve** button for ready gifts.
3. Approving records `approved_at`/`approved_by` and queues one email to the **recipient** (real email): "your gift is ready", the event name, and the event's pickup note. Sending is idempotent (one email per approved gift); failures are visible on the dashboard with a retry button.
4. The recipient's event page shows "შენი საჩუქარი მზადაა" once approved (never before), and never who the Santa is.

**Email.** Outbox table (to, subject, html/text, status, attempts, provider id, error) + Resend transport via `RESEND_API_KEY` and `EMAIL_FROM` (e.g. `Skillwill Santa <santa@skillwill.edu.ge>`, after the skillwill.edu.ge DNS records Resend issues are added). Without a key the email is recorded with status `skipped_no_provider`. Email copy is Georgian (C1), plain and short; no tracking pixels.

**Events (changes).** New optional field `pickup_note` (≤ 300 chars): where approved gifts are collected. Event pages show it to members. Only admins see create/edit/draw/remove controls.

**Look and feel.** Background: optimised, subtle Christmas animation (falling snow in 2–3 layers + softly twinkling lights), compositor-only (`transform`/`opacity`), no layout work per frame, paused when the tab is hidden, disabled under `prefers-reduced-motion`, content stays readable (contrast unchanged).

**Georgian.** All UI and email copy is reviewed to native, C1-level Georgian: correct case government, natural word order, consistent terminology (საიდუმლო სანტა, ღონისძიება, წილისყრა, მიმღები, სურვილების სია, ორგანიზატორი), Georgian typographic quotes „…“, no calques from English.

---

# v2.1 — big events (2,500+ people), 2026-12-02

- **Event page:** the member list carries only the first 24 members (alphabetical by generated name) and the real total; "კიდევ N მონაწილის ჩვენება" loads 50 more at a time through `loadMoreMembersAction` (members and admins only). Member names stay generated name + icon only.
- **Admin overview (`/admin`):** per event counts only (givers, ready, approved, not ready). The Santas of an event are listed on `/admin/events/{id}`, 25 per page, with search (real name, generated name, email of giver or recipient) and a filter (all / ready / approved / not ready / email not yet sent). Real names and pairs are still admin-only.
- **Approve all ready:** one transaction approves every ready gift of the event and queues one email each (set-based, idempotent per gift). Sending is separate and rate-limited: `drainEmailQueue` sends in the background (`after()`, up to 4 minutes, about 2 per second, stops after 5 refusals in a row). "Send unsent emails" runs it again for whatever is waiting, failed or skipped.
