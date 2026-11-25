import { expect, test, type Page } from '@playwright/test';
import { E2E, loginAs, resetE2E } from './helpers';

// The USB scanner is a keyboard: it types the code, then Enter.
async function scan(page: Page, code: string) {
  await page.keyboard.type(code + '\n');
}

const scanInput = (page: Page) => page.getByLabel('Scan your ID');
const count = (page: Page) => page.getByTestId('checkin-count');

test.beforeEach(async ({ page }) => {
  await resetE2E();
  await loginAs(page, E2E.officer);
  await page.goto(`/c/${E2E.slug}`);
  await page.getByRole('button', { name: 'Start meeting' }).click();
  await expect(page).toHaveURL(/\/kiosk\//);
  await expect(scanInput(page)).toBeFocused();
});

test('known code welcomes the student back', async ({ page }) => {
  await scan(page, E2E.maya.code);
  await expect(page.getByText('Welcome back, Maya Chen.')).toBeVisible();
  await expect(count(page)).toHaveText('1');
});

test('same code twice says already checked in', async ({ page }) => {
  await scan(page, E2E.maya.code);
  await expect(page.getByText('Welcome back, Maya Chen.')).toBeVisible();
  await scan(page, E2E.maya.code);
  await expect(page.getByText("Maya, you're already checked in.")).toBeVisible();
  await expect(count(page)).toHaveText('1');
});

test('scanner noise around the code is ignored', async ({ page }) => {
  await scan(page, `  ${E2E.maya.code}\t`);
  await expect(page.getByText('Welcome back, Maya Chen.')).toBeVisible();
});

test('unknown code registers a new student', async ({ page }) => {
  await scan(page, 'E2E0999');
  await expect(page.getByText('New here? Enter your name.')).toBeVisible();
  await page.getByLabel('First name').fill('Priya');
  await page.getByLabel('Last name').fill('Okafor');
  await page.getByLabel('Grade').selectOption('9');
  await page.getByRole('button', { name: 'Check in' }).click();
  await expect(page.getByText('Welcome, Priya Okafor.')).toBeVisible();
  await expect(count(page)).toHaveText('1');

  // Recognized on the next scan.
  await expect(scanInput(page)).toBeFocused({ timeout: 5000 });
  await scan(page, 'E2E0999');
  await expect(page.getByText("Priya, you're already checked in.")).toBeVisible();
});

test('two quick scans are both recorded', async ({ page }) => {
  await scan(page, E2E.maya.code);
  await scan(page, E2E.jordan.code);
  await expect(count(page)).toHaveText('2');
});

test('No ID path finds a member by a messy name', async ({ page }) => {
  await page.getByRole('button', { name: 'No ID? Type your name.' }).click();
  await page.getByLabel('First name').fill('  maya ');
  await page.getByLabel('Last name').fill(' chen ');
  await page.getByRole('button', { name: 'Find me' }).click();
  await expect(page.getByText('Is this you?')).toBeVisible();
  await page.getByRole('button', { name: /Maya Chen/ }).click();
  await expect(page.getByText('Welcome back, Maya Chen.')).toBeVisible();
  await expect(count(page)).toHaveText('1');
});

test('input is focused again after a card clears', async ({ page }) => {
  await scan(page, E2E.maya.code);
  await expect(page.getByText('Welcome back, Maya Chen.')).toBeVisible();
  await page.getByRole('banner').click(); // someone clicks elsewhere
  await expect(page.getByText('Welcome back, Maya Chen.')).toBeHidden({ timeout: 4000 });
  await expect(scanInput(page)).toBeFocused();
});
