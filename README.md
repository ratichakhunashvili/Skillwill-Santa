# Skillwill Santa — ვისი სანტა ხარ?

A small Georgian-language Secret Santa site for the Skillwill community: one draw for everyone.

1. People sign in with Google, give their name (and group, if they like) and write what they would like.
2. The organiser presses "Draw" on `/admin`.
3. Everyone opens the site and sees who they are buying a gift for, and that person's wish.

Nobody sees anyone else's pair, including the organiser.

## Before sharing the link

- Admins (granted one by one with `scripts/grant-admin.ts`) run the draw and are not in it. They fill in the budget, draw day and hand-over day on the „მართვა“ page. The same page starts a new round, which deletes every participant.
- Print [public/invite-qr.svg](public/invite-qr.svg) if you want a QR code. It points to `https://skillwill-secret-santa.vercel.app`.
- Follow [docs/DEPLOY.md](docs/DEPLOY.md).

## Stack

Next.js 16 (App Router, TypeScript, Tailwind 4) · Neon Postgres + Neon Auth · Vercel (`fra1`) · Vitest.

## Local development

```bash
npm install
# .env.local: DATABASE_URL, NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET  (use the Neon dev branch)
npm run migrate
npm run dev
```

## Checks

```bash
npm run typecheck
npm run lint
npm test          # database tests run against DATABASE_URL in .env.local: the dev branch only
npm run build
```

The database tests refuse to run while the table holds real sign-ups. After testing by hand, clear them with `npx tsx scripts/reset-draw.ts --yes`.

## Docs

- [docs/design.md](docs/design.md): rules, privacy and data
- [docs/DEPLOY.md](docs/DEPLOY.md): release steps
