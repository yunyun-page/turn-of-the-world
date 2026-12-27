import { expect, type Page } from '@playwright/test';

export const STAGE = 'section[aria-label="포커스 이슈"]';
export const INDEX_DIALOG = 'dialog[aria-label="전체 연대기 인덱스"]';
export const LIGHTBOX_DIALOG = 'dialog[aria-label="사진 크게 보기"]';
export const INTRO_DIALOG = 'dialog[aria-label="연도 소개"]';

/** 첫 방문 온보딩 투어를 건너뛰도록 localStorage 플래그를 미리 설정한다. */
export async function markOnboardingSeen(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem('totw-pref:onboarding-seen', 'true');
    } catch {
      // localStorage 제한 환경 무시
    }
  });
}

export async function expectStageHeadline(page: Page, text: string | RegExp): Promise<void> {
  await expect(page.locator(`${STAGE} h1`)).toContainText(text);
}
