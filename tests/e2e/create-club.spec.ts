import { expect, test, type Page } from '@playwright/test';
import { E2E, loginAs, resetE2E } from './helpers';

async function createMathClub(page: Page) {
  await loginAs(page, E2E.admin);
  await page.getByRole('link', { name: 'Create club' }).click();
  await page.getByLabel('Club name').fill('Math Club');
  await page.getByRole('button', { name: 'Create club' }).click();
  await expect(page).toHaveURL(/\/c\/math-club\/settings\?needPin=1$/);
}

test.beforeEach(async () => {
  await resetE2E();
});

test('app admin creates a club and is asked for a PIN', async ({ page }) => {
  await createMathClub(page);
  await expect(page.getByText('Set a kiosk PIN first')).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: E2E.admin })).toContainText('advisor');
});

test('a student from another club is recognized on their first scan', async ({ page }) => {
  await createMathClub(page);
  await page.getByLabel('New 4-digit PIN').fill('2468');
  await page.getByRole('button', { name: 'Save PIN' }).click();
  await expect(page.getByText('PIN saved')).toBeVisible();

  await page.goto('/c/math-club');
  await page.getByRole('button', { name: 'Start meeting' }).click();
  await expect(page.getByLabel('Scan your ID')).toBeFocused();
  await page.keyboard.type(`${E2E.maya.code}\n`);
  await expect(page.getByText('Welcome back, Maya Chen.')).toBeVisible();
});

test('non-admins get 404 on /clubs/new and see no Create club button', async ({ page }) => {
  await loginAs(page, E2E.advisor);
  await expect(page.getByRole('link', { name: /E2E Club/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Create club' })).toHaveCount(0);
  await page.goto('/clubs/new');
  await expect(page.getByText(/could not be found|404/i).first()).toBeVisible();
  await expect(page.getByLabel('Club name')).toHaveCount(0);
});
