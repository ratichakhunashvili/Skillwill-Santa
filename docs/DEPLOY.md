# Deploying Skillwill Santa

## Before every deploy: migrate the production database

New migrations must reach the production database **before** the code that uses them goes live.

```powershell
$env:DATABASE_URL = "<production pooled connection string from Neon, main branch>"
npx tsx scripts/migrate.ts
Remove-Item Env:DATABASE_URL
```

Pending for the next deploy: `db/migrations/0202_join_event_function.sql`. It only adds the `join_event()` function, so it is safe to run while the current version is live.

## Deploy

```powershell
vercel deploy --prod
```

`vercel.json` already pins the server code to **Frankfurt (`fra1`)**, next to the Neon database and Neon Auth (aws-eu-central-1). Keep it there; any other region adds a long round trip to every database query.

## Environment variables (Vercel → Project → Settings → Environment Variables, Production)

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon **pooled** connection string of the `main` branch (`…-pooler…`, `sslmode=verify-full`) |
| `NEON_AUTH_BASE_URL` | Neon Auth URL of the `main` branch |
| `NEON_AUTH_COOKIE_SECRET` | random string, 32+ characters |
| `CRON_SECRET` | random string, 16+ characters (the scheduled draw sends it) |
| `APP_URL` | the public address, e.g. `https://skillwill-secret-santa.vercel.app` (used in email links) |
| `RESEND_API_KEY` | from the Resend integration (until set, gift emails are held as "no email service") |
| `EMAIL_FROM` | e.g. `Skillwill Santa <santa@skillwill.edu.ge>` once the domain is verified in Resend |

If you deploy under a **new domain or another Vercel project**, add that origin to Neon Auth's trusted domains (Neon Console → project → `main` branch → Settings → Auth), or sign-in redirects will fail.

## Password reset

`/forgot-password` sends a 6-digit code (Neon Auth email OTP) and lets the person set a new password. Until a custom
SMTP sender is configured in Neon Auth (Neon Console → `main` branch → Settings → Auth → Email provider, e.g. Resend's
SMTP once your domain is verified), the code email comes from Neon's shared sender (`auth@mail.myneon.app`).

## After deploying

- Admin rights: `npx tsx scripts/grant-admin.ts <user-id>` with `DATABASE_URL` set to production (the person must have signed in once).
- Test email: `npx tsx --conditions=react-server scripts/send-test-email.ts <address> --env .env.production.local` after `vercel env pull .env.production.local --environment=production`.

## Capacity notes (load test, 2026-12-02)

`LOAD_TEST_CONFIRM_DEV=1 npx tsx --env-file=.env.local --conditions=react-server scripts/load-test.ts 500 100` (test branch only).
Measured from Tbilisi (57 ms to the database; ~1–2 ms from Vercel `fra1`), one connection pool of 10:

| Scenario | Result |
|---|---|
| 500 people join one event at once (QR rush) | all 500 seated exactly once, 153 joins/s, p95 0.8 s |
| Draw for 500 people | 0.6 s |
| 500 people open their recipient at once | all succeeded; bound by the 57 ms test distance (≈30× faster from `fra1`) |
| 500 "gift ready" + 200 admin approvals | all succeeded, exactly 200 emails queued |

Database compute autoscales 0.25–2 CU (Free plan maximum). The 15-minute draw check skips the database while no draw is due (Vercel runtime cache), so the free compute allowance goes to real traffic. For a very large launch, Neon's Launch plan removes the monthly compute ceiling.

## Stress test on Vercel (2026-12-02)

Run against a throwaway copy of the site on its own Vercel project (production target, Frankfurt, connected to the Neon
test branch; deleted afterwards), driven from Tbilisi. Reproduce with a copy of the code deployed as its own project:
`STRESS_CONFIRM_DEV=1 STRESS_BASE_URL=https://<copy> npx tsx --env-file=.env.local --conditions=react-server scripts/stress-http.ts 60 440 5`.
The script refuses the real site and the production database.

| Scenario | Result |
|---|---|
| Public pages, 25 / 100 / 250 concurrent | 0 errors in 7,200 requests; p50 130–1,100 ms (the client's own link was the limit above ~100 concurrent) |
| 60 real people sign up at once | all 60 in 2 s, none rate limited |
| 200 simultaneous sign-ups / 100 simultaneous returning sign-ins | 94% / 84% accepted at once; the rest got HTTP 429 and are retried automatically by the forms (4–12 s random wait) |
| 500-member event: draw | 0.5 s |
| 60 people open the drawn event, list, wishlist and QR together, 5 rounds | 1,200 requests, 0 errors, **0 wrong recipients**; event page p50 0.95 s / p95 1.6 s, others 120–170 ms |
| Draw time passes offline, then 60 people open the event together | one draw, 60 assignments for 60 members, 0 wrong pages |

### 2,500-member event (2026-12-02, after the big-event pages)

Same method, 60 real people plus 2,440 filler members in one event; the event and admin pages were reworked first
(event page lists 24 names + "show more"; admin overview shows counts, the Santas are listed 25 per page with search).

| Scenario | Before | After |
|---|---|---|
| Event page (60 at once, 5 rounds) | 3,007 KB, p50 3.8 s / p95 4.9 s | **54 KB, p50 1.1 s / p95 1.7 s** |
| Admin overview | 17,054 KB, p50 1.7 s (2.7 s with 10 admins) | **0.4 MB, p50 0.2 s (10 admins: 0.25 s)** |
| Admin event page, 25 givers | (did not exist) | 198 KB, p50 0.26 s; 10 admins at once p50 0.6 s |
| Draw of 2,500 | 1.2 s | 2.2 s |
| Wrong or missing recipients | 0 | 0 |

"Approve all ready" approves every ready gift in one transaction and queues the emails; sending is rate-limited and runs
in the background (about 2 per second, up to 4 minutes per run, "send unsent emails" continues). Resend's free plan allows
only 100 emails a day, so a 2,500-person event needs a paid Resend plan.

Login limits (Neon Auth, measured): from one IP address about **9 sign-ups and 9 sign-ins per 10 s**, separately. The site's
auth proxy does not forward the visitor's IP, so the login service sees Vercel's server addresses; through Vercel the effective
capacity was much higher (above), but a very large simultaneous rush can still see 429s. The sign-in and sign-up forms wait and retry
automatically (`src/lib/rate-limit-retry.ts`). Ask people to sign up before the event day where possible.

Per page, the server makes 1–6 database round trips (`scripts/count-queries.ts` counts them on the test branch).
