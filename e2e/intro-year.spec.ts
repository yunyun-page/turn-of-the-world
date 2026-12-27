import { test, expect } from '@playwright/test';
import { INTRO_DIALOG, expectStageHeadline, markOnboardingSeen } from './helpers';

test.beforeEach(async ({ page }) => {
  await markOnboardingSeen(page);
});

test('year intro modal shows narrative, theme clusters and credits, and jumps to a month', async ({ page }) => {
  await page.goto('/2026/12/01');
  await expectStageHeadline(page, 'United States Federal Aviation Administration');

  await page.getByRole('button', { name: '연도 소개' }).click();
  const dialog = page.locator(INTRO_DIALOG);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('2026년, 한 해의 기록')).toBeVisible();
  await expect(dialog.getByRole('heading', { name: '월별 테마' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: '크레딧' })).toBeVisible();
  await expect(dialog.getByText(/Wikipedia Current events/)).toBeVisible();

  const march = dialog.locator('button[title^="3월 ·"]');
  await expect(march).toContainText('3월');
  await expect(march).toContainText('18건');
  await march.click();

  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/2026\/03\/01$/);
  await expectStageHeadline(page, 'Maersk');
});

test('2027 empty year is reachable via the year selector and returns to 2026', async ({ page }) => {
  await page.goto('/2027');
  await expect(page.getByRole('heading', { name: '2027년 등록된 사건이 없습니다' })).toBeVisible();
  await expect(page).toHaveURL(/\/2027$/);
  await expect(page.getByLabel('연도 선택')).toHaveValue('2027');

  await page.getByLabel('연도 선택').selectOption('2026');
  await expect(page).toHaveURL(/\/2026\/\d{2}\/\d{2}$/);
  await expect(page.locator('section[aria-label="포커스 이슈"] h1')).toBeVisible();
});
