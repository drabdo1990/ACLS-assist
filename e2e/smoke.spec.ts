import { expect, test } from '@playwright/test';

test('idle screen loads without console errors or horizontal scroll', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text()}`);
  });

  await page.goto('/');

  await expect(page).toHaveTitle(/ResusCode/);
  await expect(page.getByRole('button', { name: /START CODE/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Skills lab/i })).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(problems).toEqual([]);
});
