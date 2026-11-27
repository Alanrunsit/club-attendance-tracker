# Club Check-In: build status

_Updated: 2026-11-26. Due: **Mon 11/30/2026** (Code Club hackathon: demo video + GitHub repo)._

## Where things are

| | |
|---|---|
| Design (what and why) | `docs/superpowers/specs/2026-10-22-club-check-in-design.md` |
| Build plan (how, task by task) | `docs/superpowers/plans/2026-10-24-club-check-in.md` |
| Branch | `build/v1` (main only has the docs) |
| Tests | `npm test` → 106 passing, `npm run test:e2e` → 31 passing, lint and build clean |

## Done (Tasks 1-5)

- **Task 1:** Next.js 16 + TypeScript + Tailwind scaffold, Vitest. `normalizeScan` (trims scanner noise, keeps leading zeros) and `normalizeName`.
- **Task 2:** Full schema and row-level security (`supabase/migrations/0001_schema.sql`, `0002_rls.sql`). Database tests run in PGlite (Postgres in WASM, no Docker needed) through `tests/db/harness.ts`.
- **Task 3:** Check-in functions (`0003_checkin.sql`): `check_in_by_code`, `check_in_student`, `register_student`, `find_name_matches`, `start_meeting`, `end_meeting`. Shared result type in `src/lib/types.ts`.
- **Task 4:** Roster CSV parser (`src/lib/roster.ts`) and `import_roster` (`0004_roster.sql`).
- **Task 5:** `src/lib/stats.ts` (attendance %, miss streak, slipping, turnout), `src/lib/csv.ts` (export with formula-injection protection), `src/lib/pin.ts` (scrypt-hashed kiosk PIN).

## Done (Tasks 6-11)

- **Task 6:** Supabase clients, `src/proxy.ts`, login (Google + email link), My clubs, club shell, `npm run seed`.
- **Task 7:** start meeting, kiosk lock (DB row, checked in `requireOfficer()`, Back button trapped), PIN settings, end/exit kiosk with PIN.
- **Task 8:** kiosk scanning, register form with "Is this you?", No-ID name entry, retry queue.
- **Task 9:** meeting detail, manual add/remove, CSV export (ID numbers opt-in).
- **Task 10:** members table with stats and Slipping badge, members CSV, roster upload with preview, club tiles + turnout chart, officer list.
- **Task 11:** `create_club` SQL function (`0005_create_club.sql`), Create club page (app admins only), `npm run seed -- --demo`.
- Tests: `npm test` → 103 passing. `npm run test:e2e` → 31 passing against `club-check-in-dev`.
- Dev Supabase project: `club-check-in-dev`. Migrations 0001-0005 are applied and recorded as versions 0001-0005, so `npx supabase db push` works once you `npx supabase login`.

## Done (design and UX pass, 11/26)

- **Look:** OKLCH tokens in `src/app/globals.css` (warm paper, ink, ultramarine accent, state colors for go / wait / stop / event). Shared pieces in `src/components/ui.tsx`. Header tabs show the current club page.
- **Kiosk:** full-screen color flood per result (green welcome back, amber already in, blue first check-in, red not saved), huge names, count ticks up, "Just in" strip of the last 6, optional chimes. Results never block input or take focus. Reduced motion gets fades. Copy changed: "Welcome back, Maya Chen" (no period), "You're already in, Maya".
- **Club home:** setup checklist (PIN → officers → roster, optional → first meeting) that hides when done, live-meeting banner, Start meeting panel, "Check in on" slipping list, turnout chart with hover, average line, and click-through.
- **Meeting / Members / Settings:** N of M members meter and a searchable "Not checked in" list; Slipping filter, last-8-meetings dots, attendance bars, roster drop zone with a template; PIN status, officer list, scanner setup steps.
- **Sign-in:** says who it's for, previews the kiosk, explains the email link.

## Done (check-in focus pass, 11/26)

- **Overview is about hosting now.** Big blue "Start meeting" panel at the top with the form inline and a "Last time" card. While a meeting is open it turns into a green live panel: the count ticks up, "Just in" chips slide in (polls every 4s), plus "Open kiosk on this device" and "See the list". For 10 minutes after a meeting ends it shows a wrap-up card with the final count and a CSV link.
- **Setup checklist shrank** to one slim row (progress ring, step chips, only the next step explained).
- **New Meetings tab** (`/c/[slug]/meetings`): every meeting, grouped by month, with faces of who came. Header tab gets a live dot while a meeting is open.
- **Meeting page while live** refreshes itself, newest first, and new rows slide in green. Manual adds show a toast with the kiosk's drawn check.
- **Motion everywhere:** sections rise in, chart columns grow, meters fill, numbers tick in, buttons lift and press, spinners on pending buttons, wrong PIN shakes. All of it drops to fades under reduced motion.
- **Phones and short laptops:** tabs get their own row on phones, tables drop columns instead of scrolling, kiosk type scales with screen height so the officer bar stays on screen at 1024x640.
- My clubs shows "Live: Week 9, 15 checked in" on a club with an open meeting.

## What's left

1. **README:** committed. Add screenshots after the polish pass.
2. **Deploy:** live at https://club-attendance-tracker.vercel.app (Vercel project `club-attendance-tracker`, connected to the GitHub repo, so every push to `main` deploys; other branches get preview URLs). `vercel.json` pins the framework to Next.js; without it the project was created as "Other" and served a 404. Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Supabase redirect URLs allow this domain. A second project, `club-check-in` (https://club-check-in.vercel.app), also deploys from the repo.
3. **Google sign-in:** works on the live site (Supabase sends it back to the Vercel domain). Still worth trying with a school account.
4. **Real hardware run:** one meeting with the USB scanner and real IDs, export, open in Sheets.
5. ~~UI polish pass~~ done 11/26. Add README screenshots, and check the kiosk from 6 feet on the real laptop during the hardware run.
6. **Handover dry run** on a fresh Supabase project, following the README.
7. **Demo video**, make the repo public, submit.
8. Small security follow-up: revoke `anon` EXECUTE on the SQL functions and pin `current_email()`'s search_path (Supabase advisor warnings; functions already reject non-officers). Optional: enforce "keep one advisor" in the DB too.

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
- After Task 11: a handover dry run on a fresh Supabase project, record the demo video, make the repo public, submit.
- Stretch only if time remains: push straight to Google Sheets.
