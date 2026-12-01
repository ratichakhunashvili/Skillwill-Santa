# Implementation plan — Skillwill Secret Santa

> For agentic workers: read `docs/design.md` (rules) and `src/contracts.ts` (types + signatures) first. Next.js here is v16 — read the relevant page in `node_modules/next/dist/docs/` before writing Next.js code (see AGENTS.md).

**Goal:** Georgian Secret Santa site: accounts, one wishlist per person, people search, host-created events with a race-safe, secret, automatically scheduled draw.

**Architecture:** Next.js App Router server components call plain server modules in `src/server/**`; client components call server actions in `src/app/actions/**`. All business rules that involve concurrency live in single Postgres transactions with row locks. Assignments are only readable through `getMyAssignment`.

**Spec:** `docs/design.md`

## Global constraints
- Node 24, Next 16.4, React 19.3, TypeScript strict, Tailwind 4. Packages are already installed — **do not add dependencies**; ask the lead if you truly need one.
- DB access only through `pool` / `withTx` from `src/server/db.ts`. Parameterised SQL only.
- Schema changes: new migration file only (`db/migrations/01xx_*.sql` Worker 1, `02xx_*.sql` Worker 2), then `npm run migrate`. Never edit `0001_init.sql`.
- Every user-facing string is Georgian. Times shown in Asia/Tbilisi.
- Every server action and route handler re-checks the session and authorization itself (do not rely on `proxy.ts`).
- Never log, return, or render another giver's assignment. Only `src/server/draw/**` may mention the `assignments` table.
- Do not edit files you do not own. Do not run `git commit`, `next build`, or `next dev` (Worker 3 may run `next dev -p 3003`). Typecheck with `npm run typecheck`, test with `npx vitest run tests/<yours>`.
- Tests run against the real Neon `dev` branch (`.env.local`). Use `tests/helpers/fixtures.ts` to create throwaway users.

## Review focus (most likely to bite real users)
1. Opening an invite while signed out on a phone, signing up, and not landing back in the event (lost `next`, open-redirect via `next`). → Worker 2 test `safeNextPath`.
2. Draw time entered as Tbilisi wall-clock but stored/compared in UTC wrongly (off by 4 h). → Worker 1 test `parseTbilisiLocal`.
3. Two simultaneous joins for the last seat, or join + draw at the same instant. → Worker 1 concurrency tests.
4. Search with Georgian text, mixed case Mtavruli, extra spaces, or Latin spelling of a Georgian name. → Worker 2 search tests.
5. Event page on a 375 px phone: recipient, budget and exchange date visible without scrolling; long names/URLs don't break layout. → Worker 3 + lead e2e.

---

## Worker 1 — database, events, joining, draw, scheduling (Opus 5.5, xhigh)

**Owns:** `src/server/events/**`, `src/server/draw/**`, `src/lib/tbilisi.ts`, `src/app/actions/events.ts`, `src/app/api/internal/**` (schedule handler), `vercel.json`, `db/migrations/01xx_*.sql`, `tests/events/**`, `tests/draw/**`.
**Consumes:** `pool`, `withTx` (`src/server/db.ts`); `listWishlist` (`src/server/wishlist/read.ts`); `getCurrentUser` from `src/server/auth/session.ts` (Worker 2 — in actions only; until it exists, import it anyway; the signature is fixed in contracts).
**Produces:** every Worker 1 signature listed in `src/contracts.ts`, plus `parseTbilisiLocal(local: string): Date` and `toTbilisiLocalInput(d: Date | string): string` in `src/lib/tbilisi.ts`, and `derange(n: number, randInt?: (max: number) => number): number[]` (pure; result[i] = index of i's receiver).

Steps (TDD — test first, see it fail, implement, see it pass):
1. `tests/draw/derange.test.ts`: for n in 3..12, 2000 runs each: permutation, no fixed points. n = 3 → never mutual pairs. n = 4 → mutual pair observed at least once. n < 3 throws.
2. `tests/events/tbilisi.test.ts`: `parseTbilisiLocal("2026-12-24T20:00").toISOString() === "2026-12-24T16:00:00.000Z"`; round-trip with `toTbilisiLocalInput`; invalid strings throw.
3. `tests/events/create-join.test.ts`: create → host is member, code matches `^[A-HJ-NP-Z2-9]{6}$`; validation errors (`draw_time_in_past`, `exchange_before_draw`, capacity out of range → `validation`); join twice → one row, `alreadyMember: true` second time; full → `event_full`; **last seat race**: capacity 3, host + 1 member, two users join via `Promise.all` → exactly one ok, one `event_full`, member count 3; **late join**: set `draw_at` to the past directly in SQL (no draw run) → join returns `deadline_passed`; after a draw → `event_closed`; leave/remove only while open; host cannot leave; capacity edit below member count → `capacity_below_members`.
4. `tests/draw/run-draw.test.ts`: manual by non-host → `forbidden`; manual with 2 members → `too_few` and joining still works; scheduled with `draw_at` future → `not_due`; scheduled past cutoff with 2 members → `cancelled_too_few`, later joins rejected; **manual + scheduled together** (`Promise.all` of 5 manual + 5 scheduled after setting `draw_at` past) → exactly one `drawn`, rest `already_drawn`, assignment rows identical before/after a further `runDueDraws()`; participants with empty wishlists included; early manual draw → status drawn, later join → `event_closed`.
5. `tests/draw/assignment.test.ts`: each member's `getMyAssignment` returns a different receiver ≠ self; host calling `getMyAssignment(hostId, event)` gets only the host's own; non-member gets `null`; two events → two independent recipients for the same user; recipient with empty wishlist → `wishlist: []`; `getEventForMember` and `listMyEvents` expose only the caller's own recipient. Add a test that greps `src/` and fails if `assignments` appears outside `src/server/draw/` (excluding comments in contracts/migrations).
6. `runDueDraws()` processes due events one by one, each in its own transaction (`for update skip locked` on selection is fine), returns counts only.
7. Schedule: `src/app/api/internal/draw-due/route.ts` + `vercel.json` `schedules` entry named `draw-due`, cron `*/15 * * * *` (Hobby: omit jitter). Read the vercel-schedules notes in the lead's brief below. Prefer a private `function` target with `handleSchedule` from `@vercel/schedules` **if** Next.js builds that route as its own function you can name; otherwise use a `path` target with `requestMethod: "POST"` and require `Authorization: Bearer ${CRON_SECRET}` (constant-time compare). Either way, the handler only calls `runDueDraws()` and responds with counts.
8. Server actions in `src/app/actions/events.ts` (`"use server"`), each: `getCurrentUser()` → `unauthenticated` if null → call service → `revalidatePath` as needed. `drawNowAction` returns the outcome only (never pairs).

Vercel Schedules notes (from the lead): static schedules in `vercel.json` under `"schedules"`; `function` = build-output path without `.func`, target function must declare `"experimentalTriggers": [{ "type": "schedule/v1beta" }]` as its only trigger and must not have routes/rewrites; `path` targets are public and need a `CRON_SECRET` check; handlers must be idempotent (runs can repeat; `executionId` identifies an occurrence); Hobby = every 15 min min, jitter fixed 15.

Acceptance: `npx vitest run tests/events tests/draw` all green; `npm run typecheck` clean.

## Worker 2 — accounts, invite return, wishlists, search (Sonnet 5.5, high)

**Owns:** `src/server/auth/**`, `src/server/wishlist/service.ts`, `src/server/people/**`, `src/app/actions/wishlist.ts`, `src/app/actions/profile.ts`, `src/app/api/auth/**`, `src/proxy.ts`, `src/lib/auth-client.ts`, `src/lib/next-path.ts`, `src/components/auth/**`, pages `src/app/sign-in/**`, `src/app/sign-up/**`, `src/app/j/**`, `src/app/join/**`, `db/migrations/02xx_*.sql`, `tests/auth/**`, `tests/wishlist/**`, `tests/people/**`.
**Consumes:** `pool`, `withTx`; `listWishlist`; Worker 1's `getEventPreview(joinCode)` and `joinEventAction(joinCode)` (signatures fixed in contracts; import them even before they exist).
**Produces:** every Worker 2 signature in `src/contracts.ts`; `safeNextPath(raw: string | null | undefined): string` (only same-site paths starting with a single `/`, default `/events`); `toSearchKey(name: string): string`; `authClient` (browser, `createAuthClient()` from `@neon/auth/next`, no args); `<SignOutButton />` and `<GoogleButton next={string} />` in `src/components/auth/`.

Steps:
1. Auth plumbing per Neon guide (`createNeonAuth` from `@neon/auth/next/server` with `NEON_AUTH_BASE_URL` + `cookies.secret = NEON_AUTH_COOKIE_SECRET`; `src/app/api/auth/[...path]/route.ts` exports `auth.handler()`; `src/proxy.ts` uses `auth.middleware(...)` — **check the installed `@neon/auth` 0.8.2 types/README in node_modules for the exact API before writing**). Public routes: `/`, `/sign-in`, `/sign-up`, `/j/*`, `/brand/*`. Everything else requires a session.
2. `getCurrentUser()` reads the session and upserts `profiles` (`display_name` from session name, falling back to the email's local part; `search_key = toSearchKey(name)`); do not overwrite a name the user edited (only insert, or update image). `requireUser(nextPath)` redirects to `/sign-in?next=…`.
3. `tests/auth/next-path.test.ts`: `safeNextPath("/j/ABC234") === "/j/ABC234"`; `"//evil.com"`, `"https://evil.com"`, `"/\\evil.com"`, `"javascript:alert(1)"`, `null` → `"/events"`.
4. Sign-in / sign-up pages (Georgian, mobile-first, brand tokens from `globals.css`): email+password forms using `authClient.signIn.email` / `authClient.signUp.email({ email, password, name })`, Google button `authClient.signIn.social({ provider: "google", callbackURL: next })`; preserve `?next=` between the two pages; after success `router.replace(next)`. Show Georgian errors (wrong password, email taken, weak password ≥ 8).
5. Invite return: `/j/[code]` (server): unknown code → Georgian not-found. Show `EventPreview` (name, host, budget ₾, exchange date, draw time Tbilisi, seats left). Signed out → buttons to `/sign-up?next=/j/{code}?auto=1` and `/sign-in?next=…`. Signed in and already a member → redirect to `/events/{id}`. Signed in, not member, `auto=1` → a client component calls `joinEventAction(code)` once on mount and `router.replace('/events/{id}')`; without `auto` → one "შეუერთდი" button doing the same. Closed/full/deadline → Georgian message, no button. `/join`: form for the 6-char code (uppercase, trims spaces) → `/j/{code}`.
6. Wishlist service + actions: validation (name 1–200, note ≤ 1000, url must parse as http/https ≤ 2000, price ≥ 0 rounded to 2 decimals); owner-only update/delete/move (others → `forbidden`/`not_found`); new items go last. `tests/wishlist/service.test.ts` covers each rule and that user B cannot edit/delete user A's item.
7. Search: `toSearchKey` = NFC-normalised, lower-cased, whitespace-collapsed name + " " + transliteration (Georgian→Latin using the national romanisation, e.g. ნ→n უ→u ც→ts, plus a simple Latin→Georgian mapping so Latin-typed queries match Georgian names; also include a "c" variant for ც so "nuca" matches). `searchPeople`: normalise the query the same way, match `search_key ilike '%' || q || '%'` (trigram index) ordered by similarity, limit 20, return `PersonSummary` (never email). `tests/people/search.test.ts`: Georgian query finds Georgian name; "ნუცა" finds "ᲜᲣᲪᲐ" stored name; "nuca" and "nutsa" find "ნუცა"; "ნუც" prefix finds it; result objects have no email field; empty/whitespace query → `[]`.
8. `updateDisplayName` (1–80 chars, updates `search_key`).

Acceptance: `npx vitest run tests/auth tests/wishlist tests/people` green; `npm run typecheck` clean. Manual auth flow is verified by the lead at integration (you cannot run the dev server).

## Worker 3 — Georgian Skillwill interface (Sonnet 5.5, high)

**Owns:** `src/app/layout.tsx`, `src/app/globals.css` (keep existing token names), `src/app/page.tsx`, `src/app/events/**`, `src/app/wishlist/**`, `src/app/people/**`, `src/app/profile/**`, `src/app/not-found.tsx`, `src/app/error.tsx`, `src/components/ui/**`, `src/components/layout/**`, `src/components/events/**`, `src/components/wishlist/**`, `src/i18n/ka.ts`, `src/lib/format.ts`, `public/**` (except `public/brand` originals).
**Consumes (import by these exact paths; they may not exist yet — code against the contracts):** `getCurrentUser`, `requireUser` (`@/server/auth/session`); `listMyEvents`, `getEventForMember` (`@/server/events/service`); `getMyAssignment` (`@/server/draw/assignment`); `listWishlist` (`@/server/wishlist/read`); `searchPeople`, `getPerson` (`@/server/people/service`); actions in `@/app/actions/events`, `@/app/actions/wishlist`, `@/app/actions/profile`; `<SignOutButton />` (`@/components/auth/sign-out-button`).
**Produces:** `ka` messages incl. `errorMessage(code: ErrorCode): string` in `src/i18n/ka.ts`; `formatGel(n)`, `formatTbilisiDateTime(iso)`, `formatTbilisiDate(ymd)` (Intl, `ka-GE`, `timeZone: "Asia/Tbilisi"`) in `src/lib/format.ts`; UI primitives (`Button`, `Card`, `Input`, `Field`, `Badge`, `EmptyState`, `PixelDivider`) in `src/components/ui/`.

Pages (all Georgian, mobile-first 375 px, brand tokens, Noto Sans Georgian via `next/font/google` with `subsets: ["georgian","latin"]` exposed as `--font-georgian`, `<html lang="ka">`, metadata title "Skillwill · საიდუმლო სანტა"):
- Header: logo (`/brand/main-logo.png`, ~32 px tall on phone) → `/events`; nav: ღონისძიებები, ჩემი სია, ხალხი, პროფილი (bottom tab bar on phone).
- `/` — signed out: short hero + "რეგისტრაცია" / "შესვლა" / "კოდით შესვლა"; signed in → redirect `/events`.
- `/events` — cards for each event: name, status badge, budget, exchange date; if drawn, "შენ ყიდულობ: {recipient}"; buttons "ახალი ღონისძიება" and "კოდით შეერთება" (`/join`).
- `/events/new` and `/events/[id]/edit` — form for `EventInput` (`datetime-local` interpreted as Tbilisi time, labelled so), inline Georgian field errors from `ActionResult`.
- `/events/[id]` — **drawn:** top card "შენ საჩუქარს ყიდულობ" + recipient name, budget, exchange date; recipient wishlist with product links (`target="_blank" rel="noopener noreferrer nofollow"`), price; empty → "ჯერ არაფერი დაუმატებია". **open:** budget, exchange date, draw time (Tbilisi), seats used/capacity, member names, share link + code with copy buttons, leave button (non-host). **host extras:** "წილისყრა ახლავე" with confirm dialog, edit, remove member. **cancelled_too_few:** Georgian explanation. Must call `getEventForMember` (it performs the lazy draw) and `getMyAssignment`; `notFound()` when not a member.
- `/wishlist` — editor (add/edit/delete/move), banner "შენს სიას ხედავს ყველა დარეგისტრირებული მომხმარებელი".
- `/people` — search box (GET `?q=`), results list; `/people/[userId]` — read-only wishlist.
- `/profile` — edit display name, sign out.
- Holiday touch: small CSS pixel-square motif from the logo (red squares), no heavy images.

Acceptance: `npm run typecheck` clean (it is OK if imports from Worker 1/2 modules fail only because those files do not exist yet — list them in your handoff); pages render with stubbed data in `next dev -p 3003` if you want to check visually; layout verified at 375 px.

## Worker 4 — independent acceptance review (Opus 5.5, xhigh) — after integration
Fresh context; reads design, contracts and code; checks every rule in `docs/design.md` and the Review focus list, with emphasis on assignment secrecy, join/draw races, timezone handling, open redirects, and authorization on every action. Reports findings with file:line and a failing scenario; does not edit code.

## Lead — integration and verification
Wire everything, restyle Worker 2 pages with Worker 3 primitives, run all tests, `next build`, Playwright mobile journey, deploy to Vercel (Hobby) with the Neon `main` branch, verify an unattended scheduled draw, and report.
