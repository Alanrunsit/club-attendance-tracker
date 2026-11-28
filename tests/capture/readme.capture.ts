import { mkdirSync, renameSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { adminClient, must } from '../../scripts/admin';
import { buildDemoData } from '../../scripts/demo-data';
import { hashPin } from '../../src/lib/pin';
import { loginAs } from '../e2e/helpers';

// Builds a throwaway "Code Club" full of made-up students (scripts/demo-data.ts),
// takes the README screenshots and a walkthrough video, then deletes all of it.
// It never touches the real Code Club or its data.

const OUT = 'screenshots';
const SLUG = 'readme-demo';
const PIN = '2468';
const ADVISOR = 'advisor@example.com';
const OFFICER = 'officer@example.com';
const CODE = (n: number) => `RD${90001 + n}`; // demo student n (0-based)
const NEW_CODE = 'RD99999';

async function cleanup() {
  const db = adminClient();
  must(await db.from('kiosk_locks').delete().in('email', [ADVISOR, OFFICER]), 'clear locks');
  must(await db.from('club_officers').delete().in('email', [ADVISOR, OFFICER]), 'clear officers');
  must(await db.from('clubs').delete().eq('slug', SLUG), 'delete club'); // cascades meetings, check-ins
  must(await db.from('students').delete().like('id_code', 'RD%'), 'delete students');
}

async function buildClub() {
  await cleanup();
  const db = adminClient();
  const demo = buildDemoData(new Date());
  const club = must<{ id: string }>(
    await db.from('clubs').insert({ name: 'Code Club', slug: SLUG, kiosk_pin_hash: await hashPin(PIN) }).select('id').single(),
    'club',
  );
  must(
    await db.from('club_officers').insert([
      { club_id: club.id, email: ADVISOR, role: 'advisor' },
      { club_id: club.id, email: OFFICER, role: 'officer' },
    ]),
    'officers',
  );
  const students = must<{ id: string; id_code: string }[]>(
    await db
      .from('students')
      .insert(demo.students.map((s, i) => ({ id_code: CODE(i), first_name: s.first_name, last_name: s.last_name, grade: s.grade })))
      .select('id, id_code'),
    'students',
  );
  const sid = new Map(demo.students.map((s, i) => [s.key, students.find((r) => r.id_code === CODE(i))!.id]));
  must(
    await db.from('memberships').insert(demo.students.map((s) => ({ club_id: club.id, student_id: sid.get(s.key)!, joined_at: s.joined_at }))),
    'memberships',
  );
  const mid = new Map<string, string>();
  for (const m of demo.meetings) {
    const row = must<{ id: string }>(
      await db
        .from('meetings')
        .insert({ club_id: club.id, title: m.title, kind: m.kind, opened_at: m.opened_at, closed_at: m.closed_at, opened_by: 'readme-capture' })
        .select('id')
        .single(),
      m.title,
    );
    mid.set(m.id, row.id);
  }
  must(
    await db.from('checkins').insert(
      demo.checkins.map((c) => ({
        meeting_id: mid.get(c.meeting_key)!,
        student_id: sid.get(c.student_key)!,
        method: c.method,
        checked_in_at: c.checked_in_at,
        recorded_by: 'readme-capture',
      })),
    ),
    'check-ins',
  );
  return demo;
}

// Hides the Next.js dev-mode badge so it doesn't show up in the pictures.
async function hideDevBadge(page: Page) {
  await page.addInitScript(() => {
    const style = () => {
      const s = document.createElement('style');
      s.textContent = 'nextjs-portal{display:none!important}';
      document.head.append(s);
    };
    if (document.head) style();
    else document.addEventListener('DOMContentLoaded', style);
  });
}

async function signedIn(browser: Browser, email: string, opts: Parameters<Browser['newContext']>[0] = {}) {
  const context = await browser.newContext({ baseURL: 'http://localhost:3000', viewport: { width: 1280, height: 800 }, ...opts });
  const page = await context.newPage();
  await hideDevBadge(page);
  await loginAs(page, email);
  return { context, page };
}

const scan = (page: Page, code: string) => page.keyboard.type(code + '\n');
const pause = (page: Page, ms: number) => page.waitForTimeout(ms);
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });

async function startMeeting(page: Page, title: string) {
  await page.goto(`/c/${SLUG}`);
  await page.getByLabel(/title/i).first().fill(title);
  await page.getByRole('button', { name: 'Start meeting' }).click();
  await expect(page).toHaveURL(/\/kiosk\//);
  await expect(page.getByLabel('Scan your ID')).toBeFocused();
}

async function endMeeting(page: Page) {
  await page.getByRole('button', { name: 'End meeting', exact: true }).click();
  await page.getByLabel('Officer PIN').fill(PIN);
  await page.getByRole('button', { name: 'Confirm end meeting' }).click();
  await expect(page).toHaveURL(new RegExp(`/c/${SLUG}$`));
}

test.beforeAll(() => mkdirSync(OUT, { recursive: true }));
test.afterAll(cleanup);

test('screenshots', async ({ browser }) => {
  const demo = await buildClub();
  const name = (i: number) => `${demo.students[i].first_name} ${demo.students[i].last_name}`;
  const { context, page } = await signedIn(browser, ADVISOR, { deviceScaleFactor: 2 });

  await page.goto(`/c/${SLUG}`);
  await expect(page.getByRole('heading', { name: 'Code Club' })).toBeVisible();
  await pause(page, 2500); // let the chart and counters finish animating
  await shot(page, 'club-home');

  await page.goto(`/c/${SLUG}/members`);
  await expect(page.getByRole('heading', { name: 'Members' })).toBeVisible();
  await pause(page, 2000);
  await shot(page, 'members');

  await page.goto(`/c/${SLUG}/meetings`);
  await page.getByRole('link', { name: /Week 8/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Week 8' })).toBeVisible();
  await pause(page, 2000);
  await shot(page, 'meeting');

  // Live meeting: the advisor's laptop becomes the kiosk.
  await startMeeting(page, 'Week 9');
  for (const i of [0, 1, 2, 3, 9, 10]) {
    await scan(page, CODE(i));
    await expect(page.getByText(`Welcome back, ${name(i)}`)).toBeVisible();
    await pause(page, 300);
  }
  await pause(page, 3500); // let the last card clear
  await shot(page, 'kiosk-ready');
  await scan(page, CODE(11));
  await expect(page.getByText(`Welcome back, ${name(11)}`)).toBeVisible();
  await pause(page, 500);
  await shot(page, 'kiosk-welcome');

  // Another officer's view of the same meeting while it's running.
  const other = await signedIn(browser, OFFICER, { deviceScaleFactor: 2 });
  await other.page.goto(`/c/${SLUG}`);
  await expect(other.page.getByTestId('live-count')).toBeVisible();
  await pause(other.page, 2500);
  await shot(other.page, 'club-home-live');
  await other.context.close();

  await endMeeting(page);
  await context.close();
});

test('walkthrough video', async ({ browser }) => {
  const demo = await buildClub();
  const name = (i: number) => `${demo.students[i].first_name} ${demo.students[i].last_name}`;
  const { context, page } = await signedIn(browser, ADVISOR, {
    recordVideo: { dir: 'test-results/capture/video', size: { width: 1280, height: 800 } },
  });

  // Club home: turnout so far.
  await page.goto(`/c/${SLUG}`);
  await expect(page.getByRole('heading', { name: 'Code Club' })).toBeVisible();
  await pause(page, 3000);

  // Start the meeting; the laptop becomes the kiosk.
  await page.getByLabel(/title/i).first().fill('Week 9');
  await pause(page, 600);
  await page.getByRole('button', { name: 'Start meeting' }).click();
  await expect(page.getByLabel('Scan your ID')).toBeFocused();
  await pause(page, 1500);

  // Three ID scans, then someone scans twice.
  for (const i of [0, 1, 2]) {
    await scan(page, CODE(i));
    await expect(page.getByText(`Welcome back, ${name(i)}`)).toBeVisible();
    await pause(page, 1800);
  }
  await scan(page, CODE(1));
  await expect(page.getByText(`You're already in, ${demo.students[1].first_name}`)).toBeVisible();
  await pause(page, 2200);

  // A new student's first scan.
  await scan(page, NEW_CODE);
  await expect(page.getByText('New here? Enter your name.')).toBeVisible();
  await pause(page, 800);
  await page.getByLabel('First name').pressSequentially('Rowan', { delay: 70 });
  await page.getByLabel('Last name').pressSequentially('Pellegrino', { delay: 70 });
  await page.getByLabel('Grade').selectOption('9');
  await pause(page, 500);
  await page.getByRole('button', { name: 'Check in' }).click();
  await expect(page.getByText('Welcome, Rowan Pellegrino')).toBeVisible();
  await pause(page, 2500);

  // Forgot the ID: type your name.
  await page.getByRole('button', { name: 'No ID? Type your name.' }).click();
  await pause(page, 800); // let the kiosk's refocus timer settle first (see the No ID focus bug)
  await page.getByLabel('First name').pressSequentially(demo.students[9].first_name, { delay: 70 });
  await page.getByLabel('Last name').pressSequentially(demo.students[9].last_name, { delay: 70 });
  await page.getByRole('button', { name: 'Find me' }).click();
  await expect(page.getByText('Is this you?')).toBeVisible();
  await pause(page, 1200);
  await page.getByRole('button', { name: new RegExp(name(9)) }).click();
  await expect(page.getByText(`Welcome back, ${name(9)}`)).toBeVisible();
  await pause(page, 2500);

  // End with the PIN, then the list the advisor exports to Sheets.
  await page.getByRole('button', { name: 'End meeting', exact: true }).click();
  await pause(page, 600);
  await page.getByLabel('Officer PIN').pressSequentially(PIN, { delay: 150 });
  await page.getByRole('button', { name: 'Confirm end meeting' }).click();
  await expect(page).toHaveURL(new RegExp(`/c/${SLUG}$`));
  await pause(page, 3000);
  await page.goto(`/c/${SLUG}/meetings`);
  await page.getByRole('link', { name: /Week 9/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Week 9' })).toBeVisible();
  await pause(page, 2000);
  await page.getByRole('button', { name: 'Export CSV' }).hover();
  await pause(page, 2000);

  // Members: attendance and who's slipping.
  await page.goto(`/c/${SLUG}/members`);
  await expect(page.getByRole('heading', { name: 'Members' })).toBeVisible();
  await pause(page, 3500);

  const video = page.video()!;
  await context.close();
  renameSync(await video.path(), `${OUT}/walkthrough.webm`);
});
