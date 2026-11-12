# Club Check-In: design and build plan

_Working name, rename anytime. Drafted 2026-10-22._

## Context

Code Club is running a hackathon: build an attendance app. The best submission wins a prize and gets adopted by Code Club, and maybe other clubs. Submission is a demo video plus GitHub code. Alan is building solo, due in roughly 1-2 weeks, alongside Rally (soft launch 12/13), so scope has to stay tight.

Slide suggestions we're designing to hit:
- Persistent storage in a database
- Statistics, and exporting a day's attendance as a list
- Easy login, bonus points for an ID scanner
- Secure: only people who actually came can record attendance
- No forcing every student to make an account with a password

The core tension is "secure" vs "no passwords." A shared Google Form fails it, since anyone can fill it out from home. A scanner at the door fixes it, because you need to physically be there with your ID.

## Goals

1. Check-in at the door takes about a second per student with a USB barcode scanner and a school ID.
2. Students never make an account or remember a password.
3. Students without an ID can check in by typing their first and last name. Slower, but always available.
4. The advisor gets a clean list of who came to any meeting, exportable in one click.
5. Officers see who's active and who's slipping.
6. Built for Code Club first, but adding another club is a setup step, not a rewrite. One student record works across every club.

## Non-goals (v1)

- Student-facing app or student logins of any kind
- Phone self check-in (QR codes, geofencing)
- Full offline mode (see "Wifi" below for the small safety net we do build)
- Notifications, emails, reminders
- Integration with the school's official attendance system

## Anti-goals (fails even if it technically works)

- Anyone can check in from somewhere other than the room
- A line forms at the door because check-in is slow
- Next year's officers can't run it without Alan

## Decisions

Alan decided:
- Hardware: officer's laptop at the door + USB barcode scanner reading school IDs
- Students without IDs enter first and last name
- Real database is fine, doesn't have to be Sheets
- Multi-club capable, Code Club first
- After a meeting, the users are the advisor (needs the list) and officers (tracking members)
- Demo video shows the full working flow AND how it improves the workflow for clubs and advisors
- Students never sign in or make accounts. Only officers and advisors sign in, with Google, so the kiosk can't be opened from home and student data stays private
- Advisors can upload a roster CSV (first name, last name, ID number, grade) so students are recognized on their very first scan. Door signup still works for anyone not on the roster

My calls (Alan can override):
- Stack: Next.js (App Router, TypeScript) + Supabase (Postgres, Auth) + Vercel. Same family as Counseling Assistant and Rally, free tiers, fast to build solo.
- Email magic link as a backup to Google sign-in, in case the school blocks student Google accounts from outside apps (Day 1 tests this). Sign-in only works for emails an advisor has added to a club.
- Roster upload matches on ID number: an existing student with the same ID gets updated, not duplicated. Rows with problems (missing name, duplicate ID in the file) are shown in a preview before anything is saved.
- Creating a new club is limited to an app-admin list (Alan + the Code Club advisor) in v1, so random people on the internet can't make clubs.
- **Kiosk lock**: kiosk mode hides everything except check-in. Leaving it (End meeting, or exiting full screen) asks for a 4-digit officer PIN, so a student at an unattended laptop can't open the members page.
- One school per deployment. "Other clubs" means other clubs at the same school. Another school would run its own copy, so `id_code` stays unique across the database.
- Only **Meetings** count toward attendance % and the "missed 3 in a row" flag. **Events** are tracked and exportable but don't affect member stats, so skipping an optional social doesn't flag anyone.
- Attendance % counts only meetings since the student joined that club.
- "Invite officer" means adding their email to the club's approved list. No emails get sent.
- Judges get the video, the GitHub repo, and a README with setup steps. No public guest/demo mode.
- Export: CSV download is the v1 must-have (opens straight in Google Sheets via File > Import). Direct "push to Google Sheets" is a stretch goal.
- The scanned value is stored as an opaque code. Whatever the barcode types, it works as long as each card is unique.
- Student ID codes are stored plainly but locked behind database access rules (only that club's officers can see their members). Left out of exports unless an officer ticks a box.

## How it works

### Roles
- **Officer**: signs in with Google, belongs to one or more clubs. Runs meetings, sees data, exports.
- **Advisor**: same permissions as an officer, labeled "advisor." Can add or remove officers.
- **Student**: never logs in. Exists as a record created the first time they check in.

### The check-in flow (the heart of the app)
1. Officer signs in, opens Code Club, clicks **Start meeting** (title defaults to "Meeting, Wed Oct 29"; type is Meeting or Event).
2. The laptop switches to **kiosk mode**: full screen, one big always-focused input, club name and live count at the top.
3. Student scans ID. Scanner types the code and hits Enter.
   - **Known student, first scan today** → big green card: "Welcome back, Maya Chen." Count goes up.
   - **Already checked in** → yellow card: "Maya, you're already checked in." No duplicate.
   - **Unknown code** → blue card: "New here? Enter your name." First name, last name, grade (grade optional for guests). Before creating a record, it checks for a name-only record with the same name and asks "Is this you?" so the ID gets linked instead of making a duplicate.
4. **No ID** → student taps "No ID? Type your name." Types first and last name. If it matches a club member, tap to confirm. If not, register as new. These check-ins are tagged "name" so they're visible later.
5. Card clears after ~2 seconds, ready for the next scan. Focus always returns to the input, even if someone clicks elsewhere.
6. Officer clicks **End meeting** (exits kiosk behind the officer's session). Once closed, no more check-ins.

Security story for the pitch: check-in only happens on a signed-in officer's laptop, only while a meeting is open, only in the room. There's no link to share. Name entry is the weaker path, so it's tagged and visible.

### After the meeting
- **Meeting page**: who came, with name, grade, time, and method (scan / name / manual). **Export CSV** button. Officer can manually add or remove someone (tagged "manual").
- **Roster upload** (on the Members page): advisor uploads a CSV, sees a preview with any problem rows flagged, then confirms. Those students become club members right away, so their first scan shows "Welcome, Maya Chen" with no signup.
- **Members page**: every member with meetings attended, attendance %, last seen, and how many meetings in a row they've missed. 3+ misses in a row gets a "slipping" flag. Sortable, exportable.
- **Club overview**: turnout per meeting as a simple bar chart, plus total members and average turnout.

### Multi-club
- A **club** has its own officers, meetings, and members.
- A **student** is global. Maya registers once at Code Club; if she scans in at Math Club later, she's recognized and automatically becomes a Math Club member.
- Officers only see students who are members of their clubs.
- **New club setup**: a signed-in user creates a club, becomes its advisor/officer, and invites other officers by email. At launch, only Code Club exists (seeded).

### Wifi safety net
If a check-in request fails, the kiosk shows a red "Not saved, retrying" card and holds the scan in a small local queue that retries automatically. Officers never silently lose a scan. Full offline mode is out of scope.

## Data model (Supabase Postgres)

| Table | Key fields |
|---|---|
| `clubs` | id, name, slug, created_at |
| `club_officers` | club_id, user_id (Supabase auth user), role (`advisor` / `officer`) |
| `students` | id, id_code (unique, nullable for name-only), first_name, last_name, grade (nullable), created_at |
| `memberships` | club_id, student_id, joined_at (created on first check-in) |
| `meetings` | id, club_id, title, kind (`meeting` / `event`), opened_at, closed_at, opened_by |
| `checkins` | id, meeting_id, student_id, method (`scan` / `name` / `manual`), checked_in_at, recorded_by; unique (meeting_id, student_id) |

- Row-level security on everything: officers read and write only their own clubs' rows.
- Check-in goes through one database function, `check_in(meeting_id, code_or_student)`, which verifies the caller is an officer of that meeting's club and the meeting is open. One place for the rules, easy to test.
- Stats (attendance %, miss streak) are computed in a database view or a pure TypeScript module with unit tests.

## Screens

1. Sign-in (Google)
2. My clubs (list, "Create club")
3. Club home: overview stats, turnout chart, "Start meeting," recent meetings
4. Kiosk (full screen check-in)
5. Meeting detail (list, export, manual add/remove)
6. Members (table, slipping flag, export, roster upload)
7. Club settings (officers, invite by email)

Design direction: clean and fast to read from a few feet away in kiosk mode (big type, color-coded result cards). Use the existing `impeccable` / `ui-ux-pro-max` skills for polish at the end.

## Demo video (target ~3 min)

1. **The problem (20s)**: how attendance works today (paper sheet or Google Form, retyping names, anyone can fill the form from home, no idea who's drifting away).
2. **Start a meeting (15s)**: officer signs in, clicks Start meeting, kiosk opens.
3. **The door (60s)**: real scanner, real IDs. Returning student (green), brand-new student registers once (blue), double scan (yellow), forgot-ID name entry.
4. **Advisor's view (30s)**: quick roster upload (first scan of a rostered student shows their name instantly), end meeting, open the list, Export CSV, open it in Google Sheets.
5. **Officer's view (30s)**: members table with attendance % and a slipping flag, turnout chart over 8 weeks.
6. **Other clubs (20s)**: create "Math Club," same student scans in and is recognized instantly.
7. **Why it's secure + wrap (15s)**.

Seed script creates realistic fake history (about 30 students, 8 weekly meetings) so the stats and chart look real on camera. No real student data in the demo.

## Build plan (~10 working days, solo)

| Day | Work |
|---|---|
| 1 | Test a real school ID with the scanner (confirm what it types). Test whether a school Google account can sign into an outside app. Create repo, scaffold Next.js + Supabase, write schema + RLS migration, seed Code Club and Alan as advisor. |
| 2 | Google sign-in + magic-link fallback, officer email allowlist, app-admin list, "My clubs" and club home shell. |
| 3-4 | Start/end meeting, kiosk mode with PIN lock, `check_in` function: scan, duplicate, new registration, name entry, ID-to-name-record linking, retry queue. |
| 5 | Meeting detail page, manual add/remove, CSV export. |
| 6 | Members page with stats and slipping flag, roster CSV upload with preview, turnout chart. |
| 7 | Create club, invite officers, cross-club student recognition. |
| 8 | Deploy to Vercel, end-to-end test with the real scanner, demo seed data, UI polish. |
| 9 | README (setup, screenshots, how to add a club, handover guide) + handover dry run, record and edit the demo video. |
| 10 | Buffer. Stretch: push to Google Sheets. |

Rule of thumb if time runs short: cut in this order: Sheets push, turnout chart, invite-by-email (seed officers by hand instead). Never cut: kiosk flow, name entry, CSV export, members stats.

## Where things go

- New repo: `~/Club-Check-In` (public on GitHub for the submission). This design doc gets copied to `docs/superpowers/specs/2026-10-22-club-check-in-design.md` in that repo.
- Lei Project updates after approval: add the project to the CLAUDE.md table and `areas/projects.md`, add it to `current-priorities.md`, log the stack/scope decision in `decisions/log.md`.

## Verification

- Unit tests: stats math (attendance %, miss streak, events excluded) and check-in rules (duplicate, closed meeting, unknown code, name match, ID linking), roster parsing (bad rows, duplicate IDs, updating an existing student).
- Database: test that an officer of Club A can't read Club B's students or check anyone into Club B's meeting.
- End-to-end (Playwright): simulate the scanner by typing a code + Enter into the kiosk; run the full meeting flow and download the CSV.
- Real hardware: one full run with the actual USB scanner and real school IDs before recording the demo.

## Handover (Alan decided)

Built on Alan's Supabase and Vercel accounts. If Code Club adopts it, it moves to accounts the club or advisor controls. To make that possible:
- All config comes from env vars, listed in `.env.example`. Nothing is hard-coded to Alan's projects.
- The database is fully rebuildable from migrations + seed (`supabase db push`), so a new owner can stand up a fresh copy.
- The README has a **Handover** section: create Supabase + Vercel accounts, set env vars, run migrations, add the advisor to the app-admin list, set up Google sign-in. Written so a non-Alan officer can follow it.
- Day 9 includes a dry run: follow the handover section from scratch on a clean Supabase project and fix anything that's unclear.
