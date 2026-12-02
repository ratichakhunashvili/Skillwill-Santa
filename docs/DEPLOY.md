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
