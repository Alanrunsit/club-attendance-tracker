import { expect, test, type Page } from '@playwright/test';
import { adminClient } from '../../scripts/admin';
import { E2E, loginAs, resetE2E } from './helpers';

async function startMeeting(page: Page) {
  await page.goto(`/c/${E2E.slug}`);
  await page.getByRole('button', { name: 'Start meeting' }).click();
  await expect(page).toHaveURL(/\/kiosk\/[0-9a-f-]{36}$/);
  return page.url().split('/kiosk/')[1];
}

test('start meeting lands on the kiosk', async ({ page }) => {
  await resetE2E();
  await loginAs(page, E2E.officer);
  await startMeeting(page);
  await expect(page.getByRole('heading', { name: E2E.name })).toBeVisible();
  await expect(page.getByLabel('Scan your ID')).toBeFocused();
});

test('while locked, other pages redirect to the kiosk', async ({ page }) => {
  await resetE2E();
  await loginAs(page, E2E.officer);
  const meetingId = await startMeeting(page);
  await page.goto(`/c/${E2E.slug}/settings`);
  await expect(page).toHaveURL(new RegExp(`/kiosk/${meetingId}$`));
  await page.goto('/');
  await expect(page).toHaveURL(new RegExp(`/kiosk/${meetingId}$`));
});

test('browser Back does not leave the kiosk', async ({ page }) => {
  await resetE2E();
  await loginAs(page, E2E.officer);
  const meetingId = await startMeeting(page);
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/kiosk/${meetingId}$`));
  await expect(page.getByRole('heading', { name: E2E.name })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start meeting' })).toBeHidden();
});

test('wrong PIN keeps it locked; right PIN ends the meeting', async ({ page }) => {
  await resetE2E();
  await loginAs(page, E2E.officer);
  const meetingId = await startMeeting(page);

  await page.getByRole('button', { name: 'End meeting', exact: true }).click();
  await page.getByLabel('Officer PIN').fill('9999');
  await page.getByRole('button', { name: 'Confirm end meeting' }).click();
  await expect(page.getByText('Wrong PIN')).toBeVisible();
  await page.goto(`/c/${E2E.slug}/settings`);
  await expect(page).toHaveURL(new RegExp(`/kiosk/${meetingId}$`));

  await page.getByRole('button', { name: 'End meeting', exact: true }).click();
  await page.getByLabel('Officer PIN').fill(E2E.pin);
  await page.getByRole('button', { name: 'Confirm end meeting' }).click();
  await expect(page).toHaveURL(new RegExp(`/c/${E2E.slug}$`));

  const { data } = await adminClient().from('meetings').select('closed_at').eq('id', meetingId).single();
  expect(data?.closed_at).not.toBeNull();
});

test('unlock leaves the meeting open and frees the laptop', async ({ page }) => {
  await resetE2E();
  await loginAs(page, E2E.officer);
  const meetingId = await startMeeting(page);

  await page.getByRole('button', { name: 'Exit kiosk', exact: true }).click();
  await page.getByLabel('Officer PIN').fill(E2E.pin);
  await page.getByRole('button', { name: 'Confirm exit kiosk' }).click();
  await expect(page).toHaveURL(new RegExp(`/c/${E2E.slug}$`));

  const { data } = await adminClient().from('meetings').select('closed_at').eq('id', meetingId).single();
  expect(data?.closed_at).toBeNull();
  await page.goto(`/c/${E2E.slug}/settings`);
  await expect(page).toHaveURL(new RegExp(`/c/${E2E.slug}/settings$`));
});

test('starting with no PIN set redirects to settings', async ({ page }) => {
  await resetE2E({ pin: false });
  await loginAs(page, E2E.advisor);
  await page.goto(`/c/${E2E.slug}`);
  await page.getByRole('button', { name: 'Start meeting' }).click();
  await expect(page).toHaveURL(new RegExp(`/c/${E2E.slug}/settings`));
  await expect(page.getByText('Set a kiosk PIN first')).toBeVisible();

  await page.getByLabel('New 4-digit PIN').fill('4321');
  await page.getByRole('button', { name: 'Save PIN' }).click();
  await expect(page.getByText('PIN saved')).toBeVisible();
});
