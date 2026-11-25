import { expect, test } from '@playwright/test';
import { E2E, loginAs, resetE2E } from './helpers';

test.beforeEach(async () => {
  await resetE2E();
});

test('signed-out visit to / redirects to /login', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Email me a sign-in link' })).toBeVisible();
});

test('officer sees their club on My clubs', async ({ page }) => {
  await loginAs(page, E2E.officer);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: /E2E Club/ })).toBeVisible();
});

test('stranger sees the not-on-a-list message', async ({ page }) => {
  await loginAs(page, E2E.stranger);
  await expect(
    page.getByText(`You're not on any club's officer list yet. Ask your club advisor to add ${E2E.stranger}.`),
  ).toBeVisible();
});

test("officer of E2E Club gets 404 on another club's page", async ({ page }) => {
  await loginAs(page, E2E.officer);
  await page.goto('/c/code-club');
  await expect(page.getByText(/could not be found|404/i).first()).toBeVisible();
});
