# Skillwill Santa — ვისი სანტა ხარ?

A Georgian-language Secret Santa site for the Skillwill community. People join an event by link or QR code, keep one wishlist, and are drawn a recipient automatically at the event's draw time. Everyone appears under a generated name and one of 20 masked holiday icons; only the organiser sees real names.

## Features

- **Join by QR code or link** — each event has its own QR invite with the Skillwill Santa parcel in the centre. Signing up or in from an invite returns you to that event.
- **Anonymous identities** — every person gets a generated Georgian name ("{adjective} {icon}") and an icon; real names, emails and photos are never shown to other participants.
- **One wishlist per person** — items with an optional note, product link and price. Only your own Secret Santa (and the organiser) can see it.
- **Automatic, race-safe draw** — runs at the scheduled time even with nobody on the site (Vercel Schedules), when the organiser presses "draw now", or on the first visit after the cutoff. Everyone gives once and receives once; concurrent triggers keep one result.
- **Gift flow** — the Santa marks the gift ready and hands it in, the organiser approves it on the admin dashboard, and the recipient gets one "your gift is ready" email with the pickup location.
- **Admin dashboard** — events, giver → recipient pairs with real names, gift status, email status and retries.
- **Forgot password** with a one-time email code; Google sign-in.
- **Skillwill Santa brand** — light "gift wrap" theme, Georgian copy throughout, a lightweight snow-and-lights background that pauses when hidden and respects reduced motion.

## Stack

Next.js 16 (App Router, TypeScript, Tailwind 4) · Neon Postgres + Neon Auth (managed Better Auth) · Vercel (Fluid compute in `fra1`, Schedules, Runtime Cache) · Resend (email) · Vitest + Playwright.

## Getting started

```bash
npm install
# .env.local: DATABASE_URL, NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET, CRON_SECRET (see docs/DEPLOY.md)
npm run migrate      # applies db/migrations/*.sql
npm run dev
```

## Tests

```bash
npm run typecheck
npm test                                   # Vitest integration tests (use a Neon test branch)
npx playwright test                        # end-to-end journeys at 375x812 (needs the dev server)
```

## Docs

- [docs/design.md](docs/design.md) — product rules (v1 and v2), draw and secrecy guarantees
- [docs/plan.md](docs/plan.md) — implementation plan
- [docs/DEPLOY.md](docs/DEPLOY.md) — environment variables, migrations, deploying, capacity notes
