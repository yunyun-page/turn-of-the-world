import { test, expect } from '@playwright/test';
import { expectStageHeadline, markOnboardingSeen } from './helpers';

test.beforeEach(async ({ page }) => {
  await markOnboardingSeen(page);
});

test('deep link syncs canonical/title and arrow keys navigate with browser history', async ({ page }) => {
  await page.goto('/2026/12/01');
  await expectStageHeadline(page, 'United States Federal Aviation Administration');
  await expect(page).toHaveURL(/\/2026\/12\/01$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://turn-of-the-world.pages.dev/2026/12/01',
  );
  await expect(page).toHaveTitle(/12월 · 2026\.12\.01/);
  await expect(page.getByTestId('step-counter')).toHaveText('194/210');

  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/2026\/12\/02$/);
  await expectStageHeadline(page, 'Kenya becomes an oil-producing country');

  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/\/2026\/12\/01$/);

  await page.keyboard.press('Home');
  await expect(page).toHaveURL(/\/2026\/01\/01$/);
  await expectStageHeadline(page, 'ATR 72-500');
  await expect(page.getByTestId('step-counter')).toHaveText('1/210');

  await page.keyboard.press('End');
  await expect(page).toHaveURL(/\/2026\/12\/17$/);
  await expectStageHeadline(page, 'Libya reopens Tripoli International Airport');
  await expect(page.getByTestId('step-counter')).toHaveText('210/210');

  await page.goBack();
  await expect(page).toHaveURL(/\/2026\/01\/01$/);
  await expectStageHeadline(page, 'ATR 72-500');
});

test('ArrowUp/ArrowDown jump to adjacent month first event and wrap around the year', async ({ page }) => {
  await page.goto('/2026/12/01');
  await expectStageHeadline(page, 'United States Federal Aviation Administration');

  await page.keyboard.press('ArrowUp');
  await expect(page).toHaveURL(/\/2026\/11\/01$/);
  await expectStageHeadline(page, 'Delhi');

  await page.keyboard.press('ArrowDown');
  await expect(page).toHaveURL(/\/2026\/12\/01$/);
  await expectStageHeadline(page, 'United States Federal Aviation Administration');

  await page.keyboard.press('ArrowDown');
  await expect(page).toHaveURL(/\/2026\/01\/01$/);
  await expectStageHeadline(page, 'ATR 72-500');
});

test('Space toggles slideshow autoplay and pauses on second press', async ({ page }) => {
  await page.clock.install();
  await page.goto('/2026/12/01');
  await expectStageHeadline(page, 'United States Federal Aviation Administration');

  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: '자동 재생 일시정지' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.clock.runFor(4_100);
  await expect(page).toHaveURL(/\/2026\/12\/02$/);
  await expectStageHeadline(page, 'Kenya becomes an oil-producing country');

  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: '자동 재생 시작' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  const pausedUrl = page.url();
  await page.clock.runFor(5_000);
  expect(page.url()).toBe(pausedUrl);
});

test('legacy week URLs redirect to canonical month/seq URLs', async ({ page }) => {
  await page.goto('/2026/w52');
  await expect(page).toHaveURL(/\/2026\/12\/12$/);
  await expectStageHeadline(page, 'Bongbong Marcos');

  await page.goto('/?y=2026&w=1');
  await expect(page).toHaveURL(/\/2026\/01\/01$/);
  await expectStageHeadline(page, 'ATR 72-500');
});

test('scrubber scale toggles between event, week and month jumps', async ({ page }) => {
  await page.goto('/2026/12/01');
  await expectStageHeadline(page, 'United States Federal Aviation Administration');

  const scrubber = page.getByLabel('연대기 사건 스크러버');
  await expect(scrubber).toBeVisible();

  await page.getByRole('button', { name: '월', exact: true }).click();
  await expect(scrubber).toHaveValue('12');
  await scrubber.focus();
  await page.keyboard.press('Home');
  await expect(page).toHaveURL(/\/2026\/01\/01$/);
  await expectStageHeadline(page, 'ATR 72-500');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/2026\/03\/01$/);
  await expectStageHeadline(page, 'Maersk');

  await page.getByRole('button', { name: '주', exact: true }).click();
  await scrubber.focus();
  await page.keyboard.press('Home');
  await expect(page).toHaveURL(/\/2026\/01\/01$/);
  await expectStageHeadline(page, 'ATR 72-500');
});
