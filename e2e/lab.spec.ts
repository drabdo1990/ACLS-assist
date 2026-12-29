import { expect, test } from '@playwright/test';

const CASES_KEY = 'resuscode.lab.cases.v1';
const RUN_KEY = 'resuscode.lab.run.v1';

// A v2 case with a prebrief checklist and one team action. Instructor-written (no templateId).
const labCase = {
  id: 'e2e1',
  version: 2,
  title: 'E2E megacode',
  course: 'ACLS',
  stem: '',
  weightKg: null,
  objectives: ['Lead the team'],
  prebrief: ['Assign roles', 'Check defibrillator'],
  debriefQuestions: [],
  resources: [],
  templateId: null,
  reviewedAt: null,
  stages: [
    {
      id: 's1',
      cue: 'VF on monitor',
      rhythm: 'VF',
      rhythmText: '',
      vitals: { hr: '', bp: '', spo2: '', other: '' },
      actions: [
        { id: 'a1', label: 'Shock', critical: true, targetSec: 60, kind: 'clinical' },
        { id: 'a2', label: 'Name team leader', critical: false, targetSec: null, kind: 'team' },
      ],
      debrief: [],
    },
  ],
  updatedAt: 1,
};

test.beforeEach(async ({ page }) => {
  // Seed once per test; a reload must not overwrite what the app wrote.
  await page.addInitScript(
    ([key, value]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    },
    [CASES_KEY, JSON.stringify([labCase])],
  );
});

test('prebrief shows first, nothing is stored until Begin, then team actions appear', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Skills lab/i }).click();
  await page.getByRole('button', { name: 'Run', exact: true }).click();

  await expect(page.getByText('Assign roles')).toBeVisible();
  await expect(page.getByText('Check defibrillator')).toBeVisible();

  // Ticking a prebrief item is local state only; no run exists yet.
  await page.getByRole('button', { name: /Assign roles/ }).click();
  expect(await page.evaluate((k) => localStorage.getItem(k), RUN_KEY)).toBeNull();

  await page.getByRole('button', { name: /Begin scenario/i }).click();

  await expect(page.getByText('VF on monitor')).toBeVisible();
  await expect(page.getByText('Team', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Name team leader/ })).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), RUN_KEY)).not.toBeNull();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('each course has a read-only track guide with labelled external links, and Back returns to the list', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Skills lab/i }).click();

  for (const course of ['BLS', 'ACLS', 'PALS']) {
    await page.getByRole('button', { name: new RegExp(`Track guide\\s*${course}`) }).click();
    await expect(page.getByRole('heading', { name: `${course} track guide` })).toBeVisible();
    await expect(page.getByText('Links checked 11 Dec 2026')).toBeVisible();

    // Every link opens in a new tab, safely, and says it needs internet.
    const links = page.locator('a[target="_blank"]');
    expect(await links.count()).toBeGreaterThan(3);
    for (const rel of await links.evaluateAll((els) => els.map((e) => e.getAttribute('rel')))) {
      expect(rel).toBe('noopener noreferrer');
    }
    await expect(page.getByText('Needs internet').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Run', exact: true })).toBeVisible();
  }
});

test('a starter case opens as a Not reviewed copy; the template stays untouched', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Skills lab/i }).click();
  await page.getByRole('button', { name: 'New from starter case' }).click();
  await page.getByText('VF/pVT to ROSC').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Use this case' }).first().click();

  // The editor opens on the copy; save it, and the list marks it Not reviewed.
  await page.getByRole('button', { name: 'Save case' }).click();
  await expect(page.getByText('Not reviewed', { exact: true })).toBeVisible();

  // Running it shows the prebrief with the warning.
  await page.getByRole('button', { name: 'Run', exact: true }).first().click();
  await expect(page.getByText(/Not reviewed against local protocol/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('a PALS starter case shows its weight in the prebrief and in the runner', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Skills lab/i }).click();
  await page.getByRole('button', { name: 'New from starter case' }).click();
  // Starter order: VF/pVT, PEA, bradycardia, tachycardia, post-ROSC, then Hypovolaemic shock (PALS).
  await page.getByRole('button', { name: 'Use this case' }).nth(5).click();
  await expect(page.locator('input').first()).toHaveValue('Hypovolaemic shock');
  await page.getByRole('button', { name: 'Save case' }).click();
  await page.locator('section').filter({ hasText: 'Hypovolaemic shock' }).getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.getByText('Case weight: 20 kg')).toBeVisible();

  await page.getByRole('button', { name: /Begin scenario/i }).click();
  await expect(page.getByText('Case weight: 20 kg')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
