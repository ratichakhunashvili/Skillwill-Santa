# Skillwill Santa — rules

The reasoning behind these rules is in [superpowers/specs/2026-12-16-one-draw-design.md](superpowers/specs/2026-12-16-one-draw-design.md). Shared types and limits live in `src/contracts.ts`.

## Language

Georgian everywhere (`<html lang="ka">`). Every string is in `src/i18n/ka.ts`. Times are shown in Asia/Tbilisi.

## Pages

| Who | `/` shows |
|---|---|
| Signed out | Logo, one line, "Sign in with Google" |
| Signed in, not joined | First name, last name (prefilled from Google), group (optional), "Join" |
| Joined | How many have joined, own wish (editable), name (editable) |
| After the draw | Who to buy for, that person's group and wish; own wish (editable) |
| After the draw, never joined | Contact the organiser |
| Removed | Contact the organiser |

`/admin` (rows in the `admins` table only): participants with name, group, email and whether a wish is written; "Remove" and "Draw" before the draw; "Redo" after it. Signed-out visitors are sent to `/`, others get "not found".

## Draw and privacy

- One draw for everyone, at least 3 people. A uniformly random derangement: everyone gives once, receives once, never to themselves. The database enforces all three.
- Joining, removing, drawing and redoing lock the single `draw_state` row, so nobody can join during or after a draw and pressing "Draw" twice gives one result.
- A person can read only their own recipient. No page, action or log exposes another pair, and the organiser's list never reads pairs.
- Every server action and page re-checks the session; admin rights are re-checked inside the transaction. Verified `@skillwill.ge` accounts are added to `admins` when they sign in.
- Names and group are locked by the draw; the wish stays editable.
- A removed person cannot rejoin. Nobody leaves on their own; they ask the organiser.
- "Redo" clears every pair and reopens joining. It is only for before gifts are bought.

## Data

`participants`, `removed`, `draw_state` (exactly one row), `admins`. Accounts belong to Neon Auth (`neon_auth."user"`). Applied migration files are never edited.

## Brand

Skillwill Santa logo and palette from the brandbook (`public/brand/`, `src/app/globals.css`), Georgian copy, the snow background that pauses when hidden and respects reduced motion.
