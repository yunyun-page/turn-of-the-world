import { test, expect } from '@playwright/test';
import {
  INDEX_DIALOG,
  LIGHTBOX_DIALOG,
  expectStageHeadline,
  markOnboardingSeen,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await markOnboardingSeen(page);
});

test('F opens the lightbox and Escape closes it', async ({ page }) => {
  await page.goto('/2026/12/01');
  await expectStageHeadline(page, 'United States Federal Aviation Administration');

  const lightbox = page.locator(LIGHTBOX_DIALOG);
  await page.keyboard.press('f');
  await expect(lightbox).toBeVisible();
  await expect(lightbox.locator('img')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(lightbox).toBeHidden();

  // 이미지가 없는 마지막 사건에서는 F가 라이트박스를 열지 않는다.
  await page.goto('/2026/12/17');
  await expectStageHeadline(page, 'Libya reopens Tripoli International Airport');
  await page.keyboard.press('f');
  await expect(lightbox).toBeHidden();
});

test('G opens the index overlay with search and selecting a card navigates', async ({ page }) => {
  await page.goto('/2026/12/01');
  await expectStageHeadline(page, 'United States Federal Aviation Administration');

  const overlay = page.locator(INDEX_DIALOG);
  const lightbox = page.locator(LIGHTBOX_DIALOG);

  await page.keyboard.press('g');
  await expect(overlay).toBeVisible();

  // 인덱스 오버레이가 열려 있으면 F 라이트박스 단축키는 차단된다.
  await page.keyboard.press('f');
  await expect(lightbox).toBeHidden();

  const search = overlay.getByPlaceholder('헤드라인·날짜·카테고리 검색');
  await search.fill('Kinshasa');
  await expect(overlay.getByText('검색 결과 1건')).toBeVisible();

  const card = overlay.getByRole('button', { name: /Floods across Kinshasa kill at least 115 people/ });
  await expect(card).toBeVisible();
  await card.click();

  await expect(overlay).toBeHidden();
  await expect(page).toHaveURL(/\/2026\/12\/16$/);
  await expectStageHeadline(page, 'Floods across Kinshasa kill at least 115 people');

  await page.keyboard.press('g');
  await expect(overlay).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(overlay).toBeHidden();

  // 오버레이를 닫으면 검색어가 초기화된다.
  await page.keyboard.press('g');
  await expect(overlay.getByPlaceholder('헤드라인·날짜·카테고리 검색')).toHaveValue('');
});

test('single-key shortcuts can be disabled from the top bar', async ({ page }) => {
  await page.goto('/2026/12/01');
  await expectStageHeadline(page, 'United States Federal Aviation Administration');

  const toggle = page.getByRole('button', { name: '키보드 단축키 (G, F)' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');

  await page.keyboard.press('g');
  await expect(page.locator(INDEX_DIALOG)).toBeHidden();
  await page.keyboard.press('f');
  await expect(page.locator(LIGHTBOX_DIALOG)).toBeHidden();

  // 방향키 등 기본 탐색은 단축키 토글과 무관하게 동작한다.
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/2026\/12\/02$/);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('g');
  await expect(page.locator(INDEX_DIALOG)).toBeVisible();
});
