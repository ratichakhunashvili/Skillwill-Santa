# Deploying Skillwill Santa

## Environment variables (Vercel → Project → Settings → Environment Variables, Production)

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon **pooled** connection string of the `main` branch (`…-pooler…`, `sslmode=verify-full`) |
| `NEON_AUTH_BASE_URL` | Neon Auth URL of the `main` branch |
| `NEON_AUTH_COOKIE_SECRET` | random string, 32+ characters |

The older variables `CRON_SECRET`, `APP_URL`, `RESEND_API_KEY` and `EMAIL_FROM` are no longer read and can be deleted.

## Releasing the one-draw version

Do the steps in this order.

1. **Migrate the production database.** This drops the old event tables, so the version that is live now stops working until step 2 is done.

   ```powershell
   $env:DATABASE_URL = "<pooled connection string of the Neon main branch>"
   ```

   ```powershell
   npm run migrate
   ```

   ```powershell
   Remove-Item Env:DATABASE_URL
   ```

2. **Deploy.**

   ```powershell
   vercel deploy --prod
   ```

3. **Turn off email and password sign-in**: Neon Console → project → `main` branch → Auth. The site no longer has those screens, but the service behind them stays open until you turn it off.

4. **Sign in with Google** on the live site. A `@skillwill.ge` account gets the "მართვა" (admin) link by itself. For any other address, grant admin rights by hand. Find your user id in Neon Console → `main` branch → Auth → Users, then, with `DATABASE_URL` set as in step 1:

   ```powershell
   npx tsx scripts/grant-admin.ts <user-id>
   ```

   If Google sign-in fails for an address that used a password before, delete that user in the same Users list and sign in again.

5. **Test with three Google accounts**: join, draw, and check that each sees the right person. Then clear the test data before sharing the link (again with `DATABASE_URL` set to production). Without `--yes` it only shows what it would delete, and which database it is connected to:

   ```powershell
   npx tsx scripts/reset-draw.ts
   ```

   ```powershell
   npx tsx scripts/reset-draw.ts --yes
   ```

## Notes

- `vercel.json` pins the server code to Frankfurt (`fra1`), next to the database. Keep it there.
- A new domain or Vercel project must be added to Neon Auth's trusted domains, or sign-in fails.
- Google's consent screen shows Neon until Skillwill's own Google OAuth client is set in Neon Auth. No code change is needed.
