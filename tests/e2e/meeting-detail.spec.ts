import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { adminClient, must } from '../../scripts/admin';
import { E2E, loginAs, resetE2E } from './helpers';

// A closed meeting with Maya (scanned) and Jordan (typed her name), plus a
// third member, Sam, who didn't come.
async function seedMeeting() {
  const { clubId } = await resetE2E();
  const db = adminClient();
  const meeting = must<{ id: string }>(
    await db
      .from('meetings')
      .insert({ club_id: clubId, title: 'Meeting, Thu Oct 29', opened_at: '2026-10-29T19:00:00Z', closed_at: '2026-10-29T20:00:00Z' })
      .select('id')
      .single(),
    'meeting',
  );
  const students = must<{ id: string; id_code: string }[]>(
    await db.from('students').select('id, id_code').in('id_code', [E2E.maya.code, E2E.jordan.code]),
    'students',
  );
  const id = (code: string) => students.find((s) => s.id_code === code)!.id;
  must(
    await db.from('checkins').insert([
      { meeting_id: meeting.id, student_id: id(E2E.maya.code), method: 'scan', checked_in_at: '2026-10-29T19:05:00Z' },
      { meeting_id: meeting.id, student_id: id(E2E.jordan.code), method: 'name', checked_in_at: '2026-10-29T19:07:00Z' },
    ]),
    'checkins',
  );
  const sam = must<{ id: string }>(
    await db.from('students').insert({ id_code: 'E2E0003', first_name: 'Sam', last_name: 'Patel', grade: 9 }).select('id').single(),
    'sam',
  );
  must(await db.from('memberships').insert({ club_id: clubId, student_id: sam.id }), 'sam member');
  return { meetingId: meeting.id, url: `/c/${E2E.slug}/meetings/${meeting.id}` };
}

const row = (page: import('@playwright/test').Page, name: string) => page.getByRole('row').filter({ hasText: name });

test('lists check-ins with method badges', async ({ page }) => {
  const { url } = await seedMeeting();
  await loginAs(page, E2E.officer);
  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'Meeting, Thu Oct 29' })).toBeVisible();
  await expect(row(page, 'Maya Chen')).toContainText('scan');
  await expect(row(page, 'Jordan Rivera')).toContainText('name');
  await expect(row(page, 'Maya Chen')).toContainText('3:05 PM');
});

test('club home links to the meeting', async ({ page }) => {
  const { url } = await seedMeeting();
  await loginAs(page, E2E.officer);
  await page.goto(`/c/${E2E.slug}`);
  await page.getByRole('region', { name: 'Recent meetings' }).getByRole('link', { name: /Meeting, Thu Oct 29/ }).click();
  await expect(page).toHaveURL(new RegExp(`${url}$`));
});

test('manual add shows a manual badge; remove takes them off', async ({ page }) => {
  const { url } = await seedMeeting();
  await loginAs(page, E2E.officer);
  await page.goto(url);

  await page.getByLabel('Add someone who was there').fill('sam');
  await page.getByRole('button', { name: 'Add Sam Patel' }).click();
  await expect(row(page, 'Sam Patel')).toContainText('manual');

  page.once('dialog', (d) => d.accept());
  await row(page, 'Jordan Rivera').getByRole('button', { name: 'Remove' }).click();
  await expect(row(page, 'Jordan Rivera')).toHaveCount(0);
});

test('export downloads the CSV, with ID numbers only when ticked', async ({ page }) => {
  const { url } = await seedMeeting();
  await loginAs(page, E2E.officer);
  await page.goto(url);

  const [plain] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()]);
  expect(plain.suggestedFilename()).toBe('e2e-club-2026-10-29-meeting-thu-oct-29.csv');
  const plainText = readFileSync(await plain.path(), 'utf8');
  expect(plainText.split('\r\n')[0]).toBe('First Name,Last Name,Grade,Checked In At,Method');
  expect(plainText).toContain('Maya,Chen,10,2026-10-29 15:05,scan');

  await page.getByLabel('Include ID numbers').check();
  const [withIds] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()]);
  const idText = readFileSync(await withIds.path(), 'utf8');
  expect(idText.split('\r\n')[0]).toBe('First Name,Last Name,Grade,Checked In At,Method,ID Number');
  expect(idText).toContain(`,${E2E.maya.code}`);
});

test("another club's officer gets 404 on the export URL", async ({ page }) => {
  const { meetingId } = await seedMeeting();
  const db = adminClient();
  const other = must<{ id: string }>(await db.from('clubs').insert({ name: 'Math Club', slug: 'math-club' }).select('id').single(), 'math');
  must(await db.from('club_officers').insert({ club_id: other.id, email: 'e2e-new-officer@example.com', role: 'advisor' }), 'math officer');

  await loginAs(page, 'e2e-new-officer@example.com');
  const direct = await page.request.get(`/c/${E2E.slug}/meetings/${meetingId}/export`, { maxRedirects: 0 });
  expect(direct.status()).toBe(404);
  // Their own club's slug with someone else's meeting id: still 404.
  const swapped = await page.request.get(`/c/math-club/meetings/${meetingId}/export?ids=1`, { maxRedirects: 0 });
  expect(swapped.status()).toBe(404);
});
