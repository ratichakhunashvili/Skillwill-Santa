# Skillwill Santa: one draw for everyone

Status: **approved by the owner on 2026-12-16, including "redo the draw"**. This replaces the product rules in `docs/design.md`.

## Intent

Every participant must know who they are buying a gift for, and the site must be as small as it can be. Today a Santa sees only a generated name, so they cannot tell who the person is.

## Decided by the owner

- A Santa learns their recipient's real identity.
- There is one draw for everyone.
- Nobody has joined the live site, so there is no participant data to preserve.
- Simplify as far as possible.

The exchange date is unknown, so this is built to ship within days.

## Approaches

| Approach | Trade-off |
|---|---|
| Keep the event tables, with one hidden event | Least new SQL, but required columns for removed features (alias, draw time, capacity) stay behind |
| **Same project and stack, new small schema, delete unused code (recommended)** | A new migration and a few rewritten pages; what remains is all in use |
| New project, or no accounts and private links sent by hand | A rebuild, and handing out links does not scale |

## The site

Two pages.

### `/` for participants

| State | What the person sees |
|---|---|
| Signed out | Logo, one line of explanation, "Sign in with Google" |
| Signed in, not joined, no draw yet | First name and last name (required, prefilled from Google), group (optional), "Join" |
| Joined, no draw yet | How many have joined, their own wish (editable), "waiting for the draw" |
| Joined, after the draw | "You are buying for **First Last**", that person's group and wish, and their own wish (editable) |
| Not joined, after the draw | "The draw has happened. Contact the organiser." They are not added |
| Removed by the organiser | A message to contact the organiser. They cannot rejoin |

Budget, exchange date and where to hand over gifts are shown as text on the page. The owner supplies the three values; a line with no value is not shown.

### `/admin` for the organiser

- List of participants: full name, group, email, whether a wish is written.
- "Remove" (only before the draw), with a confirmation.
- "Draw", with a confirmation that states the number of participants. Disabled below 3.
- After the draw: the draw time and participant count, and "Redo the draw". No pairs are shown anywhere.
- Admins get a link to `/admin` on `/`. Signed-out visitors to `/admin` are sent to `/`; other people get "not found".

The organiser takes part by joining on `/` like anyone else. Because no page shows pairs, they do not see who their own Santa is.

## Rules

1. Joining, removing and drawing take **one shared row lock** and re-read the state after it. Nobody can join during or after the draw, and two presses of "Draw" produce one result.
2. The draw reuses `derange` (`src/server/draw/derange.ts`): everyone gives once, receives once, never to themselves. The database enforces all three.
3. A participant can read only their own recipient. No endpoint, action or log exposes another pair.
4. Every server action and page re-checks the session. Admin rights come from the `admins` table by user id, and are re-checked inside the transaction. Since 2026-12-16 every verified `@skillwill.ge` account is added to that table when it signs in, and admins cannot join the draw.
5. First and last name are required, 1 to 40 characters each. Name and group are locked by the draw. The wish stays editable.
6. The wish is **one text box**, up to 1,000 characters. `http` and `https` links in it are clickable and open with `rel="noopener noreferrer nofollow"`.
7. Nobody leaves on their own. They ask the organiser.
8. "Redo the draw" clears every pair and reopens joining, under the same lock. Its confirmation says that everyone's recipient will change and that it is only for before gifts are bought.

## Data

New migration files only. Applied ones are never edited.

```
participants  user_id (pk), first_name, last_name, group_name?, email, wish?,
              receiver_id? (unique, references participants, never equals user_id), joined_at
removed       user_id (pk), removed_at
draw_state    exactly one row: drawn_at?     <- the row that joins, removals and the draw lock
admins        kept; its link to the old profiles table is dropped
```

The same release drops the old tables, types and the `join_event` function. On a fresh database the old migrations still run first, then these.

## Sign-in: Google only

The sign-up, password and forgot-password screens go. Two costs:

- Everyone needs a Google account.
- Google's consent screen shows Neon until Skillwill's own Google credentials are set up.

Removing the screens does not close the email and password route, which stays reachable through `/api/auth`. The owner turns it off in the Neon Console for the production branch.

## What is removed

- Generated names, icons, the profile page and avatar images
- Events, join codes, QR generation, capacity, and the `/events`, `/j`, `/join`, `/wishlist` and `/profile` pages
- "Gift ready", approval, the email outbox, Resend and `send-test-email.ts`
- The automatic draw: the `schedules` entry in `vercel.json`, the draw-due route, the runtime cache code and `@vercel/schedules` (which also clears the `npm audit` findings)
- Wishlist items with prices and ordering
- The `qrcode` and `jsqr` packages, and the load, stress and k6 scripts
- Environment variables `CRON_SECRET`, `APP_URL`, `RESEND_API_KEY`, `EMAIL_FROM`

Before the QR code is removed, one static QR image of the site's public address is generated for printing. The owner confirms the address.

The logo, colours, Georgian language, snow background and Google rate-limit retry stay.

## Tests

- Delete the tests for removed features, including the browser journeys (Google sign-in cannot be automated).
- Keep the `derange` and rate-limit retry tests.
- Add tests for: no join during or after the draw, one result from two draws, the draw constraints, a participant reading only their own recipient, admin-only actions, removed people not rejoining, fewer than 3 refused, redo reopening joining.
- The database tests use the Neon `dev` branch. Approving this design covers applying the new migration there, which **drops the old `dev` tables**, and writing test data to it.
- Manual check before launch with three Google accounts: sign in, join, draw, each sees the right recipient.

## Release

The owner runs, or approves, each production step:

1. Migrate the production database. This drops the old tables, so the current live version stops working until step 2.
2. Deploy.
3. Turn off email and password sign-in in the Neon Console.
4. Sign in with Google. If `/admin` is not available, grant admin rights again with `scripts/grant-admin.ts`.
5. Test with three accounts, then **clear the test participants and the draw** before sharing the link. A small script does this and refuses to run without an explicit confirmation.

## Not included

- Emails or notifications
- More than one draw

## Left to the builder

- Layout and Georgian wording, following `docs/design.md`'s language rules.
- File structure. Read the Next.js guides in `node_modules/next/dist/docs/` first (see `AGENTS.md`).
- Check that Google sign-in returns a session when it lands on the public page `/`.
- Budget, date and hand-over text live in one config file.
- README, `docs/DEPLOY.md` and `docs/design.md` are updated to match.
