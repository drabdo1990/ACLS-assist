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
