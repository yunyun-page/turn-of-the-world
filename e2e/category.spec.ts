import { test, expect } from '@playwright/test';
import { INDEX_DIALOG, expectStageHeadline, markOnboardingSeen } from './helpers';

test.beforeEach(async ({ page }) => {
  await markOnboardingSeen(page);
});

test('category filter narrows the stream, persists in URL and drives index counts', async ({ page }) => {
  await page.goto('/2026/12/01');
  await expectStageHeadline(page, 'United States Federal Aviation Administration');
  await expect(page.getByTestId('step-counter')).toHaveText('194/210');

  const categorySelect = page.getByLabel('카테고리 필터');
  await categorySelect.selectOption('tech');

  await expect(page).toHaveURL(/\/2026\/12\/01\?cat=tech$/);
  await expect(categorySelect).toHaveValue('tech');
  await expect(page.getByTestId('step-counter')).toHaveText('38/39');

  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/2026\/12\/13\?cat=tech$/);
  await expectStageHeadline(page, "SpaceX's Starship completes first fully recovered superheavy mission");
  await expect(page.getByTestId('step-counter')).toHaveText('39/39');

  // 인덱스 오버레이도 동일한 카테고리 필터를 공유한다.
  await page.keyboard.press('g');
  const overlay = page.locator(INDEX_DIALOG);
  await expect(overlay).toBeVisible();
  await expect(overlay.getByText('전체 39건')).toBeVisible();
  await expect(
    overlay.getByRole('button', { name: '과학·기술', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(overlay).toBeHidden();

  // 필터를 지우면 전체 스트림과 URL 쿼리가 복원된다.
  await categorySelect.selectOption('');
  await expect(page).toHaveURL(/\/2026\/12\/13$/);
  await expect(page.getByTestId('step-counter')).toHaveText('206/210');
});

test('deep link with ?cat= applies the filter on load and moves to the nearest match', async ({ page }) => {
  await page.goto('/2026/01/01?cat=tech');
  await expect(page).toHaveURL(/\/2026\/01\/05\?cat=tech$/);
  await expectStageHeadline(page, 'Coimisiún na Meán');
  await expect(page.getByLabel('카테고리 필터')).toHaveValue('tech');
  await expect(page.getByTestId('step-counter')).toHaveText('1/39');

  // 필터 상태에서 새로고침해도 유지된다.
  await page.reload();
  await expect(page).toHaveURL(/\/2026\/01\/05\?cat=tech$/);
  await expectStageHeadline(page, 'Coimisiún na Meán');
  await expect(page.getByTestId('step-counter')).toHaveText('1/39');

  // 필터를 지우면 전체 스트림으로 돌아가고, 뒤로가기로 필터 상태를 복원할 수 있다.
  await page.getByLabel('카테고리 필터').selectOption('');
  await expect(page).toHaveURL(/\/2026\/01\/05$/);
  await expect(page.getByLabel('카테고리 필터')).toHaveValue('');
  await expect(page.getByTestId('step-counter')).toHaveText('5/210');

  await page.goBack();
  await expect(page).toHaveURL(/\/2026\/01\/05\?cat=tech$/);
  await expect(page.getByLabel('카테고리 필터')).toHaveValue('tech');
  await expect(page.getByTestId('step-counter')).toHaveText('1/39');
});
