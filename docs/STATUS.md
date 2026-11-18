# Club Check-In: build status

_Updated: 2026-11-18. Due: **Mon 11/30/2026** (Code Club hackathon: demo video + GitHub repo)._

## Where things are

| | |
|---|---|
| Design (what and why) | `docs/superpowers/specs/2026-10-22-club-check-in-design.md` |
| Build plan (how, task by task) | `docs/superpowers/plans/2026-10-24-club-check-in.md` |
| Branch | `build/v1` (main only has the docs) |
| Tests | `npm test` → 57 passing (unit + database) |

## Done (Tasks 1-5)

- **Task 1:** Next.js 16 + TypeScript + Tailwind scaffold, Vitest. `normalizeScan` (trims scanner noise, keeps leading zeros) and `normalizeName`.
- **Task 2:** Full schema and row-level security (`supabase/migrations/0001_schema.sql`, `0002_rls.sql`). Database tests run in PGlite (Postgres in WASM, no Docker needed) through `tests/db/harness.ts`.
- **Task 3:** Check-in functions (`0003_checkin.sql`): `check_in_by_code`, `check_in_student`, `register_student`, `find_name_matches`, `start_meeting`, `end_meeting`. Shared result type in `src/lib/types.ts`.
- **Task 4:** Roster CSV parser (`src/lib/roster.ts`) and `import_roster` (`0004_roster.sql`).
- **Task 5:** `src/lib/stats.ts` (attendance %, miss streak, slipping, turnout), `src/lib/csv.ts` (export with formula-injection protection), `src/lib/pin.ts` (scrypt-hashed kiosk PIN).

## Next: Task 6 (sign-in, app shell, seed)

Blocked on Alan creating the Supabase project (below). Tasks 6-11 all need it, because their tests are end-to-end against a real Supabase.

## Alan's setup (about 10 minutes)

1. Create a free project at supabase.com named `club-check-in-dev`.
2. Settings → API: copy the Project URL, anon key, and service_role key.
3. Copy `.env.example` to `.env.local` and fill in all four values (`SEED_ADMIN_EMAIL` = the email you'll sign in with).
4. Authentication → URL Configuration: Site URL `http://localhost:3000`, redirect URL `http://localhost:3000/auth/callback`.
5. Later (by Task 11): Google sign-in. Create an OAuth client in Google Cloud Console, paste the ID/secret into Supabase → Auth → Providers → Google. Test with your school account. If the school blocks it, email sign-in links still work.
6. Before recording the demo: one full run with the real USB scanner and real school IDs. Each card types a string; the app uses that string as the student's key as-is.

## Decisions made during the build

Each is also folded into the plan's "Changes since this plan was written" section.

- Built on branch `build/v1`, not a separate worktree (new repo, nobody else in it).
- One open meeting per club, enforced by the database.
- Manual adds work after a meeting ends. Name check-ins at the kiosk need an open meeting.
- Internal SQL helpers are in a `private` schema the API never exposes.
- Ending a meeting releases the kiosk lock.
- Name search never reveals another club's students who have an ID.
- CSV is parsed as raw rows so error line numbers stay exact.
- Turnout rows carry the meeting type so events can be drawn differently.
- Next.js 16 uses `src/proxy.ts`. The kiosk-lock check lives in server code (`requireOfficer()`), not the proxy.
- **Security honesty:** the kiosk lock stops anyone leaving the kiosk through the app. It doesn't stop someone with developer tools on an unattended officer laptop. The README has to say that, and officers shouldn't leave the kiosk unattended.

## Still open

- **Check the hackathon's rules on AI help** before submitting. The code is public on GitHub for judging.
- After Task 11: UI polish pass, a handover dry run on a fresh Supabase project, record the demo video, make the repo public, submit.
- Stretch only if time remains: push straight to Google Sheets.
