import { test, expect } from '@playwright/test';
import { expectStageHeadline } from './helpers';

test('first visit shows the onboarding tour and remembers dismissal', async ({ page }) => {
  await page.goto('/2026/12/01');
  await expectStageHeadline(page, 'United States Federal Aviation Administration');

  const tour = page.locator('[role="dialog"][aria-label="TOTW 사용 안내"]');
  await expect(tour).toBeVisible();
  await expect(tour.getByText('한 화면에 한 사건씩')).toBeVisible();

  await tour.getByRole('button', { name: '다음' }).click();
  await expect(tour.getByText('월별·전체 연대기 탐색')).toBeVisible();

  await tour.getByRole('button', { name: '다음' }).click();
  await expect(tour.getByText('사진 확대와 자동 재생')).toBeVisible();

  await tour.getByRole('button', { name: '시작하기' }).click();
  await expect(tour).toBeHidden();

  await page.reload();
  await expectStageHeadline(page, 'United States Federal Aviation Administration');
  await expect(tour).toHaveCount(0);
});
