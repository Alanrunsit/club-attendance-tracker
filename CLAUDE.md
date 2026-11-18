@AGENTS.md

# Club Check-In

Attendance app for Alan Lei's Code Club hackathon entry. **Due Mon 11/30/2026.** Submission is a demo video plus this GitHub repo. The best entry gets adopted by Code Club, and maybe other clubs at the school.

Officers run a laptop and USB barcode scanner at the door. Students scan their school ID, or type their name if they forgot it. Students never sign in or make accounts. Advisors get a per-meeting list with CSV export, officers get attendance stats.

## Start here

1. `docs/STATUS.md`: what's done, what's next, what Alan still has to set up.
2. `docs/superpowers/plans/2026-10-24-club-check-in.md`: the build plan. Read its "Changes since this plan was written" section first; it overrides the task text.
3. `docs/superpowers/specs/2026-10-22-club-check-in-design.md`: the approved design. It's the authority when the plan and spec disagree.

Work happens on branch `build/v1`. Execute the plan with superpowers:executing-plans and test-first (superpowers:test-driven-development). The plan workspace and ledger live in `.superpowers/sdd/2026-10-24-club-check-in/progress.md` (git-ignored). Tasks marked complete there are done; trust it and `git log` over memory.

## Commands

- `npm test`: unit tests + database tests (PGlite, no Docker or Supabase needed)
- `npm run test:e2e`: Playwright against the dev Supabase project (from Task 6)
- `npm run dev` / `npm run build`
- `npx supabase link` then `npx supabase db push`: apply migrations to the hosted project. There's no local Supabase stack on this machine (no Docker).

## Rules

- **Next.js 16.** Middleware is now `src/proxy.ts`. Read `node_modules/next/dist/docs/` before writing routing, auth, or server action code.
- **Attendance writes only go through the SQL functions** in `supabase/migrations/`. Never add an insert policy on `checkins`, `students`, `memberships`, or `meetings`.
- **New SQL needs a PGlite test** in `tests/db/` first. Use `as(db, email, fn)` to act as an officer and `seedTwoClubs` for fixtures.
- **`SUPABASE_SERVICE_ROLE_KEY` is for `scripts/` and e2e tests only.** Never import it in `src/`.
- **Schema changes are new migration files.** Never edit a migration that's already been pushed, and never make dashboard-only changes.
- `normalizeName()` in `src/lib/normalize.ts` must stay in sync with `students.name_key` in `0001_schema.sql`.
- Use only made-up names in demo data and tests, never real students.
- Never commit `.env.local`.

## Talking to Alan

Short, direct, casual. Lead with the answer. Bullets over paragraphs. No em dashes, no hype words. Show him a draft before writing anything public in his voice (README intro, demo script, submission text).
