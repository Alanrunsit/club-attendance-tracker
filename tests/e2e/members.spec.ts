import { expect, test, type Page } from '@playwright/test';
import { adminClient, must } from '../../scripts/admin';
import { E2E, loginAs, resetE2E } from './helpers';

// Four closed weekly meetings and one event at the end. Maya came to all four
// meetings; Jordan only the first (missed 3 in a row); Sam came to every
// meeting but skipped the event.
async function seedHistory() {
  const { clubId } = await resetE2E();
  const db = adminClient();
  const sam = must<{ id: string }>(
    await db.from('students').insert({ id_code: 'E2E0003', first_name: 'Sam', last_name: 'Patel', grade: 9 }).select('id').single(),
    'sam',
  );
  must(await db.from('memberships').insert({ club_id: clubId, student_id: sam.id }), 'sam member');
  must(await db.from('memberships').update({ joined_at: '2026-09-01T00:00:00Z' }).eq('club_id', clubId), 'joined');

  const days = ['2026-10-01', '2026-10-08', '2026-10-15', '2026-10-22'];
  const meetings = must<{ id: string }[]>(
    await db
      .from('meetings')
      .insert([
        ...days.map((d, i) => ({ club_id: clubId, title: `Week ${i + 1}`, kind: 'meeting', opened_at: `${d}T19:00:00Z`, closed_at: `${d}T20:00:00Z` })),
        { club_id: clubId, title: 'Halloween social', kind: 'event', opened_at: '2026-10-30T19:00:00Z', closed_at: '2026-10-30T21:00:00Z' },
      ])
      .select('id, title, opened_at')
      .order('opened_at'),
    'meetings',
  );
  const students = must<{ id: string; id_code: string }[]>(
    await db.from('students').select('id, id_code').in('id_code', [E2E.maya.code, E2E.jordan.code]),
    'students',
  );
  const maya = students.find((s) => s.id_code === E2E.maya.code)!.id;
  const jordan = students.find((s) => s.id_code === E2E.jordan.code)!.id;
  const weekly = meetings.slice(0, 4);
  const event = meetings[4];
  must(
    await db.from('checkins').insert([
      ...weekly.map((m) => ({ meeting_id: m.id, student_id: maya, method: 'scan' })),
      ...weekly.map((m) => ({ meeting_id: m.id, student_id: sam.id, method: 'scan' })),
      { meeting_id: weekly[0].id, student_id: jordan, method: 'scan' },
      { meeting_id: event.id, student_id: maya, method: 'scan' },
    ]),
    'checkins',
  );
}

const memberRow = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name });

test('slipping flag: 3 missed meetings yes, a skipped event no', async ({ page }) => {
  await seedHistory();
  await loginAs(page, E2E.officer);
  await page.goto(`/c/${E2E.slug}/members`);

  await expect(memberRow(page, 'Jordan Rivera')).toContainText('Slipping');
  await expect(memberRow(page, 'Jordan Rivera')).toContainText('25%');
  await expect(memberRow(page, 'Sam Patel')).not.toContainText('Slipping');
  await expect(memberRow(page, 'Sam Patel')).toContainText('100%');
  // Default sort: most missed in a row first.
  await expect(page.getByRole('row').nth(1)).toContainText('Jordan Rivera');
});

test('club home shows tiles and the turnout chart', async ({ page }) => {
  await seedHistory();
  await loginAs(page, E2E.officer);
  await page.goto(`/c/${E2E.slug}`);
  await expect(page.getByTestId('tile-members')).toContainText('3');
  await expect(page.getByTestId('tile-meetings')).toContainText('4');
  await expect(page.getByTestId('tile-turnout')).toContainText('2.3'); // (3+2+2+2)/4
  await expect(page.getByRole('img', { name: /Turnout/ })).toBeVisible();
});

test('members export has the table columns', async ({ page }) => {
  await seedHistory();
  await loginAs(page, E2E.officer);
  const res = await page.request.get(`/c/${E2E.slug}/members/export`);
  expect(res.status()).toBe(200);
  const text = await res.text();
  expect(text.split('\r\n')[0]).toBe('Name,Grade,Attended,Attendance %,Last seen,Missed in a row');
  expect(text).toContain('Jordan Rivera,11,1,25,2026-10-01,3');
});

test('roster upload imports good rows, flags the bad one, and the kiosk knows them', async ({ page }) => {
  await resetE2E();
  await loginAs(page, E2E.advisor);
  await page.goto(`/c/${E2E.slug}/members`);

  const csv = '﻿First Name,Last Name,Student ID,Grade\r\nAva,Nguyen,E2E0101,10\r\nLeo,,E2E0102,11\r\nNoah,Kim,E2E0103,12\r\n';
  await page.getByLabel('Upload roster CSV').setInputFiles({ name: 'roster.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.getByText('Missing last name')).toBeVisible();
  await page.getByRole('button', { name: 'Import 2 students' }).click();
  await expect(page.getByText('Added 2, updated 0')).toBeVisible();
  await expect(memberRow(page, 'Ava Nguyen')).toBeVisible();

  // First scan at the door already knows her name.
  await page.goto(`/c/${E2E.slug}`);
  await page.getByRole('button', { name: 'Start meeting' }).click();
  await expect(page.getByLabel('Scan your ID')).toBeFocused();
  await page.keyboard.type('E2E0101\n');
  await expect(page.getByText('Welcome back, Ava Nguyen.')).toBeVisible();
});

test('advisor adds an officer, who can then sign in and see the club', async ({ page, browser }) => {
  await resetE2E();
  await loginAs(page, E2E.advisor);
  await page.goto(`/c/${E2E.slug}/settings`);
  await page.getByLabel('Email').fill('E2E-New-Officer@example.com');
  await page.getByLabel('Role').selectOption('officer');
  await page.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'e2e-new-officer@example.com' })).toBeVisible();

  const other = await browser.newPage();
  await loginAs(other, 'e2e-new-officer@example.com');
  await expect(other.getByRole('link', { name: /E2E Club/ })).toBeVisible();
  await other.close();
});

test('the last advisor cannot be removed', async ({ page }) => {
  await resetE2E();
  await loginAs(page, E2E.advisor);
  await page.goto(`/c/${E2E.slug}/settings`);
  const advisorRow = page.getByRole('row').filter({ hasText: E2E.advisor });
  await expect(advisorRow.getByRole('button', { name: 'Remove' })).toHaveCount(0);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('row').filter({ hasText: E2E.officer }).getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('row').filter({ hasText: E2E.officer })).toHaveCount(0);
});
