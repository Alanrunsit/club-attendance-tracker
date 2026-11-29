# Club Check-In

Attendance for school clubs. An officer's laptop and a USB barcode scanner sit at the door. Students scan their school ID and they're checked in in about a second. Forgot your ID? Type your name. Students never make an account or remember a password.

After the meeting, the advisor gets a clean list they can export to Google Sheets in one click, and officers can see who's showing up and who's started slipping.

Built for Code Club's attendance hackathon. Works for any number of clubs at one school.

## Try it live

**https://club-attendance-tracker.vercel.app** has nothing to install or set up.

1. Get added as an officer first. Signing in only shows the clubs your email is on, so ask the club's advisor (for Code Club, that's Alan) to add you under **Settings → Officers**.
2. Sign in with Google, or have a sign-in link emailed to you.
3. Open the club and click **Start meeting**. No scanner? Type an ID number and press Enter, which is all a scanner does. Code Club's made-up demo students use IDs 90001 to 90030.
4. Ending the meeting or leaving the check-in screen takes the club's 4-digit PIN, so get it from whoever added you.

Want your own copy instead? See [Running it locally](#running-it-locally) and [Handover](#handover).

## Screenshots

All names below are made up.

| Check-in screen at the door | Right after a scan |
|---|---|
| ![Kiosk waiting for a scan, with the live count and the last six check-ins](screenshots/kiosk-ready.png) | ![Green full-screen card saying Welcome back, Theo Rasmussen](screenshots/kiosk-welcome.png) |

| Club home | Club home during a meeting |
|---|---|
| ![Club home with the Start meeting panel, last meeting, and recent meetings](screenshots/club-home.png) | ![Club home with a live meeting panel showing 7 checked in](screenshots/club-home-live.png) |

**One meeting's list.** This is what the advisor exports to Google Sheets.

![Meeting page with who came, how they checked in, Export CSV, and a not-checked-in list](screenshots/meeting.png)

**Members.** Attendance for each member, plus who's slipping.

![Members table with last 8 meetings, attendance percent, and Slipping badges](screenshots/members.png)

## How check-in works

1. An officer signs in, opens their club, and clicks **Start meeting**. The laptop switches to kiosk mode: one big scan box, the club name, and a live count.
2. A student scans their ID. The scanner types the card's code and presses Enter.
   - Known student: green card, "Welcome back, Maya Chen."
   - Already checked in: yellow card. No duplicate.
   - New code: "New here? Enter your name." They type their name and grade once. If there's already a name-only record for them, the app asks "Is this you?" and links the ID to it instead of making a duplicate.
3. No ID? They tap **No ID? Type your name.** and pick themselves from the matches. These check-ins are tagged `name` so they're easy to spot later.
4. If the wifi drops, scans wait in a queue on the laptop ("Not saved, retrying") and go through when it's back. Nothing is lost on a page reload.
5. The officer clicks **End meeting** and types the club's 4-digit PIN.

Advisors can upload a roster CSV (First Name, Last Name, ID Number, Grade) so students are recognized on their very first scan.

Afterwards:

- **Meeting page:** who came, when, and how (scan, name, or manual). Officers can add or remove someone. **Export CSV** downloads the list; ID numbers are left out unless you tick the box.
- **Members page:** attendance %, last seen, and how many meetings in a row each member has missed. Three or more gets a **Slipping** badge. Sortable and exportable. Events (socials, field trips) are tracked but don't count against anyone.
- **Club home:** members, meetings held, average turnout, and a turnout chart.
- **Other clubs:** an app admin creates a club, sets a PIN, and adds officers by email. A student who's checked in anywhere is recognized everywhere.

## Security model

- **No student accounts.** Students can't log in, so there are no student passwords to leak or reset.
- **Check-in only happens on a signed-in officer's laptop, while a meeting is open.** There's no link to share, so nobody can check in from home.
- **Only officers sign in** (Google, or an emailed sign-in link). Signing in only gets you something if an advisor has put your email on a club's officer list.
- **Rules live in the database.** Every table has Postgres row-level security. Officers can only read their own clubs' data. Attendance can only be written through a few SQL functions that check the caller is an officer of that meeting's club and that the meeting is open. The browser can't insert check-ins directly.
- **Kiosk lock.** While a meeting is running, the officer's browser is locked to the kiosk. Leaving it (Exit kiosk or End meeting) takes the PIN. The lock is a database row, not a cookie, so clearing the browser doesn't undo it, and the Back button is blocked.
- **Name check-ins are the weak spot,** since anyone can type a name. They're tagged `name` on every list so officers can see them.
- **What the kiosk lock doesn't stop:** someone with browser developer tools on an unattended officer laptop. The officer's session can still read that club's data. Don't leave the kiosk alone.
- **Student ID numbers** are only visible to that club's officers and are left out of exports unless someone asks for them.
- **CSV exports are safe to open in Sheets/Excel:** a name like `=HYPERLINK(...)` is exported as plain text, not a formula.

## Running it locally

You need Node 20+ and a free [Supabase](https://supabase.com) project.

```bash
npm install
cp .env.example .env.local   # fill in the four values, see below
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push --remote # creates the tables, rules, and functions
npm run seed                 # creates Code Club and makes SEED_ADMIN_EMAIL its advisor
npm run dev
```

`.env.local`:

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → Data API. Just `https://<ref>.supabase.co`, no `/rest/v1/` on the end. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API Keys → publishable (anon) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page, secret (service role) key. Only used by `npm run seed`. Never put it in the app or on Vercel. |
| `SEED_ADMIN_EMAIL` | The email you'll sign in with. Becomes an app admin and Code Club's advisor. |

In Supabase → Authentication → URL Configuration, set the Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` as a redirect URL.

Want fake data to click around in? `npm run seed -- --demo` adds 30 made-up students and 8 weeks of meetings to Code Club. Re-running it replaces only the demo rows.

## Handover

Everything is rebuildable from this repo, so a new owner can stand up their own copy without Alan. About 30 minutes.

1. **Supabase:** create a free project. Copy the project URL, publishable key, and secret key (table above).
2. **Code:** clone this repo, `npm install`, `cp .env.example .env.local`, fill it in. Put the advisor's school email in `SEED_ADMIN_EMAIL`.
3. **Database:** `npx supabase login`, `npx supabase link --project-ref <ref>`, `npx supabase db push --remote`, then `npm run seed`.
4. **Google sign-in:** in Google Cloud Console, create an OAuth client (type: Web application). Add `https://<ref>.supabase.co/auth/v1/callback` as an authorized redirect URI. Paste the client ID and secret into Supabase → Authentication → Providers → Google. If the school blocks outside apps for student Google accounts, the emailed sign-in link still works.
5. **Email links:** Supabase's built-in email only sends a few messages an hour. For more, add your own SMTP server under Authentication → Emails, or just use Google.
6. **Vercel:** import the GitHub repo. Add two environment variables: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. (Not the secret key.) Deploy.
7. **Redirects:** in Supabase → Authentication → URL Configuration, set the Site URL to your Vercel URL and add `https://<your-app>.vercel.app/auth/callback`.
8. **First run:** the advisor signs in, opens the club, goes to Settings, sets the kiosk PIN, and adds officer emails. To add another club, sign in as an app admin and click **Create club**.
9. **Before the first real meeting:** scan a few real IDs on the real scanner. Whatever text the card types is that student's ID, as-is.

To add another app admin (someone who can create clubs), add their email to the `app_admins` table in the Supabase table editor.

## Tests

```bash
npm test   # unit + database tests (runs Postgres in-process with PGlite, no setup)
```

## Stack

Next.js 16 (App Router), TypeScript, Tailwind, Supabase (Postgres, Auth, row-level security), Vitest + PGlite.
