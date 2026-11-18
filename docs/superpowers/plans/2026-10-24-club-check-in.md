# Club Check-In Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A club attendance web app where officers run a kiosk at the door, students check in by scanning their school ID (or typing their name), and advisors/officers get per-meeting lists, CSV export, and member stats.

**Architecture:** Next.js App Router app on Vercel, Supabase Postgres + Auth. All check-in rules live in a few `security definer` SQL functions guarded by row-level security, so the browser can never write attendance directly. Pure TypeScript modules hold everything testable without a server (scan/name normalization, stats, CSV, roster parsing, PIN hashing, retry queue). SQL is tested locally in PGlite (Postgres in WASM) with a stub `auth` schema, since this machine has no Docker.

**Tech Stack:** Next.js (latest, App Router, TypeScript, Tailwind), `@supabase/supabase-js` + `@supabase/ssr`, `papaparse`, Vitest, `@electric-sql/pglite`, Playwright, `npx supabase` CLI (link + `db push` only, no local stack).

**Spec:** `docs/superpowers/specs/2026-10-22-club-check-in-design.md`

**Status (2026-11-18):** Tasks 1-5 complete on branch `build/v1` (57 tests passing). Resume at Task 6. Current state, rulings, and next steps: `docs/STATUS.md`. Read it before starting.

## Changes since this plan was written

These override the task text below where they conflict.

- **Next.js 16 renamed Middleware to Proxy.** Use `src/proxy.ts`, not `src/middleware.ts`. Read `node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md` and `.../02-guides/authentication.md` before Task 6.
- **The kiosk-lock check does not go in the proxy.** Next 16's docs say Proxy is only for quick optimistic checks, not database lookups. The proxy only refreshes the Supabase session and redirects signed-out users to `/login`. The `kiosk_locks` lookup and redirect happen server-side in `requireOfficer()` (used by every club page and layout) and in `src/app/page.tsx`. Applies to Tasks 6 and 7.
- **`check_in_student(..., 'manual')` works on closed meetings.** `'name'` still requires an open meeting. Task 9's manual add relies on this.
- **`find_name_matches` never returns another club's students who have an ID.** It returns this club's members plus name-only records from anywhere.
- **`end_meeting` also deletes every kiosk lock on that meeting.** Task 7's `endMeeting` action only needs to verify the PIN and call it.
- **Internal SQL helpers live in a `private` schema** (`private.meeting_for_officer`, `private.open_meeting_for_officer`, `private.record_checkin`) so the Supabase API never exposes them.
- **A club can only have one open meeting** (unique partial index `meetings_one_open_per_club`).
- **`turnoutByMeeting` rows include `kind`** so Task 10's chart can draw events in a lighter color. `csv.ts` also exports `schoolDate()` and `slugify()`.
- **Security honesty (Task 11 README).** The kiosk lock stops anyone leaving the kiosk through the app. It does not stop someone with developer tools on an unattended officer laptop, since the officer's session can still read club data. The README's Security section must say this plainly, and the advice to officers is: don't leave the kiosk unattended.

## Global Constraints

- Students never sign in or have accounts. Only officers/advisors authenticate (Google, plus email magic link backup).
- All config comes from env vars listed in `.env.example`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (scripts and e2e only, never imported by app code), `SEED_ADMIN_EMAIL`.
- The database is fully rebuildable from `supabase/migrations/*.sql` + `npm run seed`. No dashboard-only changes.
- One school per deployment: `students.id_code` is unique across the whole database.
- The scanned value is an opaque code: trimmed, never otherwise altered (leading zeros and letters kept).
- Only `kind = 'meeting'` counts toward attendance % and miss streak. Events never do.
- "Slipping" = 3 or more meetings missed in a row.
- Student ID codes are excluded from exports unless the officer ticks "Include ID numbers".
- Kiosk copy (exact): `Welcome back, {First} {Last}.` / `{First}, you're already checked in.` / `New here? Enter your name.` / `No ID? Type your name.` / `Is this you?` / `Not saved, retrying`.
- Result card clears after 2 seconds; the scan input is always refocused.
- Kiosk PIN is exactly 4 digits.
- No public demo/guest mode. No emails sent by the app (officer "invite" = adding an email to the club's list).

## Review Focus

1. **Scanner input quirks**: the scanner may send trailing `\r`, `\t`, or spaces, and IDs may have leading zeros (`00123`). Expect the code trimmed and leading zeros kept. Pinned in Task 1 (`normalizeScan`).
2. **Back-to-back scans**: a second student scans before the first request returns. Expect both recorded, none lost, input cleared on Enter. Pinned in Task 8 (queue test + e2e `two quick scans`).
3. **Name typing variations**: `maya  chen`, ` Maya Chen ` must match `Maya Chen`. Pinned in Task 1 (`normalizeName`) and Task 3 (`find_name_matches`).
4. **Roster CSVs from Excel/Sheets**: BOM, CRLF, quoted fields, headers like `First Name` / `Student ID`. Expect clean parse. Pinned in Task 4.
5. **Officer forgets to end a meeting**: the next day's check-ins would land in last week's meeting. Expect `start_meeting` to close any open meeting for that club first. Pinned in Task 3.

---

## Before Task 1 (Alan does these, about 30 min total)

1. Plug in the USB scanner, open any text editor, scan a school ID. Write down exactly what appears. If it's the ID number, done. If not, tell Claude what it is.
2. Create a free Supabase project named `club-check-in-dev`. Copy the project URL, anon key, and service role key into `~/Club-Check-In/.env.local` (Task 1 creates `.env.example` to copy from).
3. In Supabase → Authentication → URL Configuration: Site URL `http://localhost:3000`, add redirect `http://localhost:3000/auth/callback`.
4. Google sign-in (can wait until Task 6): create an OAuth client in Google Cloud Console, paste the client ID/secret into Supabase → Auth → Providers → Google. Then try signing in with your **school** Google account. If the school blocks it, magic link is the fallback and nothing else changes.

---

### Task 1: Scaffold + input normalization (DONE)

**Files:**
- Create: Next.js app at repo root (`npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --use-npm`), `vitest.config.ts`, `.env.example`, `.gitignore` (must include `.env*.local`), `src/lib/normalize.ts`
- Test: `src/lib/normalize.test.ts`

**Interfaces:**
- Produces: `normalizeScan(raw: string): string | null`, `normalizeName(s: string): string` (lowercase, trimmed, internal whitespace collapsed to one space). `normalizeName` must match the SQL `name_key` expression in Task 2 exactly.

- [x] **Step 1: Scaffold.** Run create-next-app, add `vitest`, add scripts `"test": "vitest run"`, `"test:e2e": "playwright test"`. Write `.env.example` with the four vars from Global Constraints.
- [x] **Step 2: Write failing tests**

```ts
test('normalizeScan trims scanner noise', () => {
  expect(normalizeScan('  12345\r')).toBe('12345');
  expect(normalizeScan('12345\t\n')).toBe('12345');
});
test('normalizeScan keeps leading zeros and letters', () => {
  expect(normalizeScan('00123')).toBe('00123');
  expect(normalizeScan('S00123A')).toBe('S00123A');
});
test('normalizeScan returns null for empty input', () => {
  expect(normalizeScan('   ')).toBeNull();
});
test('normalizeName', () => {
  expect(normalizeName(' Maya   Chen ')).toBe('maya chen');
  expect(normalizeName('MAYA CHEN')).toBe('maya chen');
});
```

- [x] **Step 3: Run `npm test`.** Expected: FAIL, module not found.
- [x] **Step 4: Implement** both functions in `src/lib/normalize.ts`.
- [x] **Step 5: Run `npm test` and `npm run build`.** Expected: tests PASS, build succeeds.
- [x] **Step 6: Commit** `chore: scaffold Next.js app with scan and name normalization`

---

### Task 2: Schema, RLS, and the PGlite test harness (DONE)

**Files:**
- Create: `supabase/migrations/0001_schema.sql`, `supabase/migrations/0002_rls.sql`, `tests/db/auth-stub.sql`, `tests/db/harness.ts`
- Test: `tests/db/rls.test.ts`

**Interfaces:**
- Produces tables (spec "Data model", plus):
  - `clubs(id uuid pk default gen_random_uuid(), name text not null, slug text unique not null, kiosk_pin_hash text, created_at timestamptz default now())`
  - `app_admins(email text pk)` (stored lowercase)
  - `club_officers(club_id uuid fk, email text, role text check in ('advisor','officer'), pk(club_id, email))`. Officers are identified by **email** from the JWT, so "invite" is just inserting a row.
  - `students(id uuid pk, id_code text unique null, first_name text not null, last_name text not null, grade int null check (grade between 9 and 12), name_key text generated always as (lower(regexp_replace(trim(first_name || ' ' || last_name), '\s+', ' ', 'g'))) stored, created_at)`
  - `memberships(club_id, student_id, joined_at timestamptz default now(), pk(club_id, student_id))`
  - `meetings(id uuid pk, club_id, title text not null, kind text check in ('meeting','event'), opened_at timestamptz default now(), closed_at timestamptz null, opened_by text)`
  - `checkins(id uuid pk, meeting_id, student_id, method text check in ('scan','name','manual'), checked_in_at timestamptz default now(), recorded_by text, unique(meeting_id, student_id))`
  - `kiosk_locks(email text pk, meeting_id uuid fk)`
- Produces SQL helpers: `current_email() returns text` (lower of `auth.jwt() ->> 'email'`), `is_app_admin() returns boolean`, `is_club_officer(p_club_id uuid) returns boolean`, `is_club_advisor(p_club_id uuid) returns boolean`. All `stable security definer set search_path = public`.
- Produces test harness: `createDb(): Promise<PGlite>` (loads `auth-stub.sql`, then every migration in order, then grants all on public tables/functions to role `authenticated`, mimicking Supabase defaults), `as(db, email | null, fn)` which runs `fn` inside a transaction with `set local role authenticated` and `set_config('request.jwt.claims', json, true)`.
- `auth-stub.sql` creates roles `authenticated`/`anon`, schema `auth`, and `auth.jwt()` returning `coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb` (this is how Supabase defines it).

RLS rules (`0002_rls.sql`, enable on every table):
- `clubs`: select if `is_club_officer(id) or is_app_admin()`; insert if `is_app_admin()`; update if `is_club_advisor(id)`.
- `club_officers`: select if `is_club_officer(club_id)`; insert/delete if `is_club_advisor(club_id) or is_app_admin()`.
- `students`: select if a membership exists in a club where `is_club_officer`. No direct insert/update (functions only).
- `memberships`, `meetings`: select if `is_club_officer(club_id)`. No direct insert (functions only).
- `checkins`: select and delete if officer of the meeting's club. No direct insert.
- `kiosk_locks`: select/insert/delete where `email = current_email()`.
- `app_admins`: select own row only.

- [x] **Step 1: Spike check.** In a scratch test, confirm PGlite supports `create role`, `set local role`, and RLS. If it doesn't, stop and switch the harness to the hosted dev project via `SUPABASE_SERVICE_ROLE_KEY` + `postgres` connection string; tell Alan.
- [x] **Step 2: Write failing tests** in `tests/db/rls.test.ts`. Fixture: clubs A and B, officer `a@x.org` on A, `b@x.org` on B, student S member of B only.

```ts
test('officer of A cannot see B students or meetings', async () => {
  const rows = await as(db, 'a@x.org', tx => tx.query('select * from students'));
  expect(rows.rows).toHaveLength(0);
});
test('non-officer sees no clubs', ...);           // as 'stranger@x.org' → clubs empty
test('non-admin cannot create a club', ...);      // insert → throws
test('app admin can create a club', ...);
test('officer cannot insert checkins directly', ...); // insert → throws
test('officer cannot delete B checkins', ...);    // delete affects 0 rows
```

- [x] **Step 3: Run `npm test`.** Expected: FAIL (no migrations).
- [x] **Step 4: Write the two migrations.**
- [x] **Step 5: Run `npm test`.** Expected: PASS.
- [x] **Step 6: Commit** `feat(db): schema, row-level security, and PGlite test harness`

---

### Task 3: Check-in and meeting functions (DONE)

**Files:**
- Create: `supabase/migrations/0003_checkin.sql`, `src/lib/types.ts`
- Test: `tests/db/checkin.test.ts`

**Interfaces:**
- Consumes: Task 2 tables, helpers, harness.
- Produces (all `security definer`, `set search_path = public`, raise exception `'not_officer'` if caller isn't an officer of the meeting's club, `'meeting_closed'` if `closed_at is not null`):
  - `start_meeting(p_club_id uuid, p_title text, p_kind text) returns uuid`: sets `closed_at = now()` on any open meeting of that club, then inserts.
  - `end_meeting(p_meeting_id uuid) returns void`
  - `check_in_by_code(p_meeting_id uuid, p_code text) returns jsonb`
  - `check_in_student(p_meeting_id uuid, p_student_id uuid, p_method text) returns jsonb` (`p_method` in `'name','manual'`)
  - `register_student(p_meeting_id uuid, p_code text, p_first text, p_last text, p_grade int, p_link_student_id uuid) returns jsonb`. If `p_link_student_id` is given and that student has `id_code is null`, set its `id_code = p_code` instead of inserting. If `p_code` already exists, check in that student instead of failing. Check-in method is `'scan'` when `p_code` is not null, else `'name'`.
  - `find_name_matches(p_meeting_id uuid, p_first text, p_last text) returns table(student_id uuid, first_name text, last_name text, grade int, has_id boolean, is_member boolean)`: exact `name_key` match among (members of the meeting's club) ∪ (any student with `id_code is null`).
  - Every successful check-in also upserts a `memberships` row for the meeting's club (this is cross-club recognition) and sets `recorded_by = current_email()`.
- Produces `src/lib/types.ts`:

```ts
export type CheckInStatus = 'checked_in' | 'already_checked_in' | 'unknown_code';
export type CheckInResult = {
  status: CheckInStatus;
  student: { id: string; first_name: string; last_name: string } | null;
};
```
The jsonb returned by all three check-in functions has exactly this shape.

- [x] **Step 1: Write failing tests**

```ts
test('known code → checked_in, then already_checked_in', ...);
test('unknown code → unknown_code with null student', ...);
test('closed meeting → throws meeting_closed', ...);
test('officer of other club → throws not_officer', ...);
test('student of club B scanning at club A becomes A member', ...);
test('register_student with link fills id_code on the name-only record (no new row)', ...);
test('register_student with an existing code checks in that student, no duplicate', ...);
test('register_student with null code → method name', ...);
test('find_name_matches matches "  maya   CHEN "', ...);
test('start_meeting closes the open meeting for the same club only', ...);
```

- [x] **Step 2: Run `npm test`.** Expected: FAIL.
- [x] **Step 3: Implement** `0003_checkin.sql` and `types.ts`.
- [x] **Step 4: Run `npm test`.** Expected: PASS.
- [x] **Step 5: Commit** `feat(db): check-in, registration, and meeting functions`

---

### Task 4: Roster parsing and import (DONE)

**Files:**
- Create: `src/lib/roster.ts`, `supabase/migrations/0004_roster.sql`
- Test: `src/lib/roster.test.ts`, `tests/db/roster.test.ts`

**Interfaces:**
- Produces:
```ts
export type RosterRow = { line: number; first_name: string; last_name: string; id_code: string; grade: number | null };
export type RosterError = { line: number; message: string };
export function parseRoster(text: string): { rows: RosterRow[]; errors: RosterError[] };
```
  - Uses `papaparse` with `header: true`, `skipEmptyLines: true`; strips a leading BOM.
  - Header matching ignores case, spaces, and underscores. First name: `firstname`. Last name: `lastname`. ID: `id`, `idnumber`, `studentid`, `idcode`. Grade (optional): `grade`.
  - Missing required column → one error `{ line: 1, message: 'Missing column: First Name' }` (or `Last Name`, `ID Number`) and no rows.
  - `id_code` goes through `normalizeScan`. Line numbers count the header as line 1.
  - Row errors (row excluded): `'Missing first name'`, `'Missing last name'`, `'Missing ID number'`, `'Grade must be 9-12'`, `'Duplicate ID {code} (also on line {n})'` (every line sharing the ID gets an error).
- Produces SQL `import_roster(p_club_id uuid, p_rows jsonb) returns jsonb` → `{"created": n, "updated": n}`. Officer-only. Upserts students on `id_code` (updates names/grade), upserts memberships.

- [x] **Step 1: Write failing tests**

```ts
test('parses Sheets export with BOM, CRLF, quotes, "Student ID" header', () => {
  const csv = '﻿First Name,Last Name,Student ID,Grade\r\n"Chen, Jr.",Maya,00123,10\r\n';
  expect(parseRoster(csv).rows[0]).toEqual({ line: 2, first_name: 'Chen, Jr.', last_name: 'Maya', id_code: '00123', grade: 10 });
});
test('missing ID column → single error, no rows', ...);
test('blank grade → null; grade 7 → error', ...);
test('duplicate ID flags both lines', ...);
// tests/db/roster.test.ts
test('import_roster updates an existing student by id_code instead of duplicating', ...);
test('import_roster makes students members of the club', ...);
test('import_roster by non-officer throws not_officer', ...);
```

- [x] **Step 2: Run `npm test`.** Expected: FAIL.
- [x] **Step 3: Implement** `roster.ts` and `0004_roster.sql`.
- [x] **Step 4: Run `npm test`.** Expected: PASS.
- [x] **Step 5: Commit** `feat: roster CSV parsing and import`

---

### Task 5: Stats, CSV export, PIN hashing (pure modules) (DONE)

**Files:**
- Create: `src/lib/stats.ts`, `src/lib/csv.ts`, `src/lib/pin.ts`
- Test: `src/lib/stats.test.ts`, `src/lib/csv.test.ts`, `src/lib/pin.test.ts`

**Interfaces:**
```ts
// stats.ts
export type MeetingRow = { id: string; title: string; kind: 'meeting' | 'event'; opened_at: string; closed_at: string | null };
export type CheckinRow = { meeting_id: string; student_id: string };
export type MemberRow = { student_id: string; joined_at: string };
export type MemberStats = { attended: number; eligible: number; pct: number | null; missStreak: number; slipping: boolean; lastSeen: string | null };
export function computeMemberStats(members: MemberRow[], meetings: MeetingRow[], checkins: CheckinRow[]): Map<string, MemberStats>;
export function turnoutByMeeting(meetings: MeetingRow[], checkins: CheckinRow[]): { meetingId: string; title: string; date: string; count: number }[]; // closed meetings + events, oldest first
// csv.ts
export function toCsv(headers: string[], rows: (string | number | null)[][]): string;
export function meetingCsvFilename(clubSlug: string, openedAt: string, title: string): string; // e.g. "code-club-2026-10-29-weekly-meeting.csv"
// pin.ts
export function isValidPin(pin: string): boolean;          // /^\d{4}$/
export function hashPin(pin: string): Promise<string>;     // "scrypt$<salt hex>$<hash hex>", node:crypto scrypt
export function verifyPin(pin: string, stored: string): Promise<boolean>; // timingSafeEqual
```

Stats rules (the part a reader can't guess):
- Only meetings with `closed_at !== null` count (a meeting in progress isn't a miss yet).
- Eligible meetings for a member = closed, `kind === 'meeting'`, and (`opened_at >= joined_at` OR the member attended it).
- `pct = Math.round(100 * attended / eligible)`, `null` when `eligible === 0`.
- `missStreak` = number of most recent eligible meetings (by `opened_at` desc) not attended, stopping at the first attended one.
- `slipping = missStreak >= 3`.
- `lastSeen` = latest `opened_at` among any attended meeting or event.

CSV rules: RFC 4180 quoting, `\r\n` line endings, and any cell starting with `=`, `+`, `-`, or `@` is prefixed with `'` (blocks spreadsheet formula injection from a student typing `=HYPERLINK(...)` as their name).

- [x] **Step 1: Write failing tests** covering: events excluded from pct and streak; meetings before join excluded unless attended; open meeting ignored; streak of exactly 3 → slipping, 2 → not; `pct` null for brand-new member; CSV quoting of commas/quotes/newlines; formula prefix on `=SUM(A1)`; filename slugging; PIN `'123'`/`'12a4'` invalid; hash round-trips; wrong PIN fails.
- [x] **Step 2: Run `npm test`.** Expected: FAIL.
- [x] **Step 3: Implement** the three modules.
- [x] **Step 4: Run `npm test`.** Expected: PASS.
- [x] **Step 5: Commit** `feat: member stats, CSV export, and PIN hashing`

---

### Task 6: Auth, app shell, bootstrap seed

**Files:**
- Create: `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts`, `src/proxy.ts` (session refresh + signed-out redirect only), `src/app/login/page.tsx`, `src/app/auth/callback/route.ts`, `src/app/page.tsx` (My clubs), `src/app/c/[slug]/layout.tsx`, `src/app/c/[slug]/page.tsx` (club home shell), `scripts/seed.ts`, `tests/e2e/helpers.ts`, `playwright.config.ts`
- Test: `tests/e2e/auth.spec.ts`

**Interfaces:**
- Produces: `createServerClient(): SupabaseClient` (cookie-based, `@supabase/ssr`), `createBrowserClient()`, `requireOfficer(slug: string): Promise<{ club, role: 'advisor' | 'officer', email }>` (redirects to `/login` if signed out, 404 if not an officer of that club).
- Produces: `npm run seed` → `tsx scripts/seed.ts`: idempotently creates club `Code Club` (slug `code-club`), adds `SEED_ADMIN_EMAIL` to `app_admins` and as `advisor` of Code Club. Uses the service role key. (Task 11 adds `--demo`.)
- Produces e2e helpers: `loginAs(page, email)` (service role `auth.admin.generateLink({ type: 'magiclink', email })`, then visit the link), `resetE2E()` (deletes and recreates club `E2E Club` slug `e2e-club` with officer `e2e-officer@example.com`, PIN `1234`).
- Login page: "Sign in with Google" button + "Email me a sign-in link" form. Signed-in user with no clubs sees: "You're not on any club's officer list yet. Ask your club advisor to add {email}."

- [ ] **Step 1: Write failing e2e tests:** signed-out visit to `/` redirects to `/login`; `loginAs` officer → `/` lists "E2E Club"; stranger email → sees the not-on-a-list message; officer of E2E Club visiting `/c/code-club` gets 404.
- [ ] **Step 2: Run `npx supabase link` and `npx supabase db push`** against the dev project, then `npm run test:e2e`. Expected: FAIL.
- [ ] **Step 3: Implement** clients, `src/proxy.ts` (session refresh + signed-out redirect), pages, callback, seed.
- [ ] **Step 4: Run `npm run seed && npm run test:e2e`.** Expected: PASS. Then Alan signs in once with Google manually.
- [ ] **Step 5: Commit** `feat: officer sign-in, club shell, and bootstrap seed`

---

### Task 7: Meetings and the kiosk lock

**Files:**
- Create: `src/app/c/[slug]/actions.ts` (start meeting, set PIN), `src/app/kiosk/[meetingId]/page.tsx` (shell only), `src/app/kiosk/[meetingId]/actions.ts` (end meeting, unlock), `src/app/c/[slug]/settings/page.tsx` (PIN form only, officers list comes in Task 10)
- Modify: `requireOfficer()` and `src/app/page.tsx` from Task 6 (kiosk-lock redirect)
- Test: `tests/e2e/kiosk-lock.spec.ts`

**Interfaces:**
- Consumes: `start_meeting`, `end_meeting`, `kiosk_locks`, `hashPin`/`verifyPin`/`isValidPin`, `requireOfficer`.
- Produces server actions: `startMeeting(slug, { title, kind })` (requires PIN set, else redirects to settings with "Set a kiosk PIN first"; calls `start_meeting`; inserts `kiosk_locks` row; redirects to `/kiosk/{id}`), `setKioskPin(slug, pin)` (advisor only), `endMeeting(meetingId, pin)`, `unlockKiosk(meetingId, pin)` (removes lock, meeting stays open).
- Kiosk-lock rule (enforced in `requireOfficer()` and the My clubs page, not the proxy): if the signed-in user has a `kiosk_locks` row, every page except `/kiosk/{that meetingId}` (and its server actions) redirects there. The lock lives in the database, not a cookie, so clearing browser storage can't bypass it; signing out removes all data access anyway.
- Start-meeting title default: `Meeting, {Ddd Mmm D}` (e.g. `Meeting, Wed Oct 29`).
- Kiosk shows a "Return to full screen" button when not in full screen (Fullscreen API); leaving full screen does not unlock anything.

- [ ] **Step 1: Write failing e2e tests:** start meeting lands on `/kiosk/{id}`; while locked, visiting `/c/e2e-club/members` redirects to the kiosk; wrong PIN on End meeting shows "Wrong PIN" and stays locked; right PIN ends the meeting (`closed_at` set) and returns to club home; starting with no PIN set redirects to settings.
- [ ] **Step 2: Run `npm run test:e2e`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test:e2e`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: meetings and PIN-locked kiosk mode`

---

### Task 8: Kiosk check-in experience

**Files:**
- Create: `src/app/kiosk/[meetingId]/Kiosk.tsx` (client component), `src/app/kiosk/[meetingId]/RegisterForm.tsx`, `src/app/kiosk/[meetingId]/NameEntry.tsx`, `src/lib/kiosk/queue.ts`
- Test: `src/lib/kiosk/queue.test.ts`, `tests/e2e/kiosk.spec.ts`

**Interfaces:**
- Consumes: `check_in_by_code`, `check_in_student`, `register_student`, `find_name_matches` (called via the browser Supabase client as RPCs; RLS + function checks enforce security), `CheckInResult`, `normalizeScan`.
- Produces:
```ts
export type PendingScan = { meetingId: string; code: string; at: number };
export function createScanQueue(opts: {
  send: (s: PendingScan) => Promise<CheckInResult>;
  storage: Pick<Storage, 'getItem' | 'setItem'>;   // key 'kiosk-queue'
  onResult: (s: PendingScan, r: CheckInResult) => void;
  onError: (s: PendingScan, e: unknown) => void;
  retryMs?: number;                                   // default 3000
}): { add(code: string, meetingId: string): void; pending(): PendingScan[] };
```
  Scans are sent one at a time in order. Network errors keep the scan queued and retry after `retryMs`. Errors whose message is `not_officer` or `meeting_closed` drop the scan and call `onError`. The queue persists to storage so a page reload doesn't lose scans.
- UI states: big input (autofocus, refocus on blur and after every card), header with club name, meeting title, live count. Cards: green `checked_in`, yellow `already_checked_in`, blue `unknown_code` → `RegisterForm` (first, last, grade 9-12 or "Guest"; on submit calls `find_name_matches`, shows `Is this you?` for name-only matches with `has_id = false`, else `register_student`), red `Not saved, retrying` while a scan is queued after a failure. `No ID? Type your name.` button opens `NameEntry` (matches → tap to confirm → `check_in_student(..., 'name')`; none → `RegisterForm` with null code).
- Cards auto-clear after 2000 ms (forms don't auto-clear; they have a Cancel button and time out after 60 s of no typing).

- [ ] **Step 1: Write failing unit tests** for the queue: sends in order; network failure keeps item and retries; `meeting_closed` drops it and calls `onError`; queue restored from storage on create.
- [ ] **Step 2: Write failing e2e tests** (simulate the scanner with `page.keyboard.type(code + '\n')`): known code shows `Welcome back, Maya Chen.`; same code again shows `Maya, you're already checked in.`; unknown code → register → count goes up; **two quick scans** typed back to back both appear in the count; No-ID path finds a member by `  maya chen `; input is focused again after a card clears.
- [ ] **Step 3: Run tests.** Expected: FAIL.
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run `npm test && npm run test:e2e`.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: kiosk check-in with registration, name entry, and retry queue`

---

### Task 9: Meeting detail and export

**Files:**
- Create: `src/app/c/[slug]/meetings/[id]/page.tsx`, `src/app/c/[slug]/meetings/[id]/actions.ts`, `src/app/c/[slug]/meetings/[id]/export/route.ts`
- Modify: `src/app/c/[slug]/page.tsx` (recent meetings list links here)
- Test: `tests/e2e/meeting-detail.spec.ts`

**Interfaces:**
- Consumes: `toCsv`, `meetingCsvFilename`, `check_in_student(..., 'manual')`, `find_name_matches`, `requireOfficer`.
- Produces: table of check-ins (name, grade, time, method badge). Manual add (search by name → `check_in_student` with `'manual'`), remove (delete check-in, confirm dialog). Export route `GET .../export?ids=1` returns `text/csv` with `Content-Disposition: attachment; filename=...`. Columns in order: `First Name, Last Name, Grade, Checked In At, Method`, plus `ID Number` last only when `ids=1`. Times in the school's local time zone, `America/New_York`.

- [ ] **Step 1: Write failing e2e tests:** list shows scan and name check-ins with method badges; manual add shows `manual`; export downloads a file whose header row is exactly `First Name,Last Name,Grade,Checked In At,Method`; with "Include ID numbers" ticked the header ends with `,ID Number`; officer of another club gets 404 on the export URL.
- [ ] **Step 2: Run `npm run test:e2e`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test:e2e`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: meeting detail, manual edits, and CSV export`

---

### Task 10: Members, roster upload, club overview, officers

**Files:**
- Create: `src/app/c/[slug]/members/page.tsx`, `src/app/c/[slug]/members/RosterUpload.tsx`, `src/app/c/[slug]/members/export/route.ts`, `src/app/c/[slug]/TurnoutChart.tsx`
- Modify: `src/app/c/[slug]/page.tsx` (stats tiles + chart), `src/app/c/[slug]/settings/page.tsx` (officers list)
- Test: `tests/e2e/members.spec.ts`

**Interfaces:**
- Consumes: `computeMemberStats`, `turnoutByMeeting`, `parseRoster`, `import_roster`, `toCsv`.
- Produces:
  - Members table columns: Name, Grade, Attended, Attendance %, Last seen, Missed in a row. Rows with `slipping` get a `Slipping` badge. Sortable by any column; default sort is Missed in a row, highest first. Export CSV uses the same columns.
  - Roster upload: pick a file → `parseRoster` in the browser → preview table with error rows highlighted and the message shown → "Import {n} students" (disabled if 0 valid rows) → `import_roster` → toast `Added {created}, updated {updated}`.
  - Club home: tiles for Members, Meetings held, Average turnout (closed `meeting` kind only); `TurnoutChart` is plain SVG bars of `turnoutByMeeting` (no chart library), events in a lighter color.
  - Settings officers list: advisor can add an email (role picker) and remove officers; cannot remove themselves if they're the last advisor.

- [ ] **Step 1: Write failing e2e tests:** a member who missed the last 3 closed meetings shows `Slipping`; an event-only absence doesn't; roster upload of a file with one bad row shows the error and imports only the good rows; after roster import, scanning that student's code in the kiosk shows `Welcome back, {name}.` on the very first scan; advisor adds an officer email and that email can then sign in and see the club.
- [ ] **Step 2: Run `npm run test:e2e`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test:e2e`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: member stats, roster upload, turnout chart, officer management`

---

### Task 11: Create club, demo seed, deploy, README

**Files:**
- Create: `src/app/clubs/new/page.tsx`, `README.md`
- Modify: `src/app/page.tsx` ("Create club" visible to app admins only), `scripts/seed.ts` (`--demo` flag)
- Test: `tests/e2e/create-club.spec.ts`

**Interfaces:**
- Produces: create-club form (name → slug auto-generated, creator becomes `advisor`, then asked to set a PIN). Non-admins visiting `/clubs/new` get 404.
- `npm run seed -- --demo`: adds to Code Club 30 fake students (made-up names, codes `90001`-`90030`, grades 9-12) and 8 closed weekly meetings ending last week, with attendance patterns that produce: a few at 100%, most 60-90%, 3 students slipping, 1 Halloween `event`. Idempotent (wipes and recreates only demo rows, identified by code prefix `900`). Never uses real student data.
- README sections: What it is (with screenshots), How check-in works, Security model (no student accounts, officer sign-in, DB-level rules, kiosk PIN lock, name check-ins flagged), Setup (local dev), **Handover** (spec "Handover" section: new Supabase + Vercel accounts, env vars, `npx supabase db push`, `npm run seed`, add advisor email, Google provider setup), Running tests.

- [ ] **Step 1: Write failing e2e tests:** app admin creates "Math Club" and lands on its settings with a PIN prompt; a student who checked in at E2E Club is recognized by name on first scan at the new club; non-admin gets 404 on `/clubs/new`.
- [ ] **Step 2: Run `npm run test:e2e`.** Expected: FAIL.
- [ ] **Step 3: Implement** create-club, `--demo` seed, README.
- [ ] **Step 4: Run `npm test && npm run test:e2e && npm run build`.** Expected: all PASS.
- [ ] **Step 5: Deploy.** Alan connects the GitHub repo to Vercel, sets env vars, adds the Vercel URL + `/auth/callback` to Supabase redirect URLs. Verify: sign in on the deployed URL, run one meeting with the **real USB scanner and a real ID**, export the CSV, open it in Google Sheets.
- [ ] **Step 6: Commit** `feat: create club, demo seed, README with handover guide`

---

## After the build (not agent tasks)

- UI polish pass with the `impeccable` skill, kiosk legibility from 6 feet away.
- Handover dry run: follow the README Handover section on a fresh Supabase project.
- Record the demo video (script in the spec), push repo public, submit.
- Stretch only if days remain: push-to-Google-Sheets export.
