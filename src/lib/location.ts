import type { CategoryId, YearIndex, YearNavManifest } from '../types/chronicle';
import { isCategoryId } from './category';

export const SITE_ORIGIN = 'https://turn-of-the-world.pages.dev';

export interface InitialLocation {
  year: number;
  month: number | null;
  seqInMonth: number | null;
  legacyWeek: number | null;
}

/** URL 쿼리(`?cat=world`)에서 카테고리 필터를 읽는다. */
export function parseCategoryFilter(): CategoryId | null {
  try {
    const raw = new URLSearchParams(window.location.search).get('cat');
    return isCategoryId(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** 경로 + 선택적 카테고리 쿼리 문자열 */
export function buildRouteUrl(path: string, category: CategoryId | null): string {
  return category ? `${path}?cat=${category}` : path;
}

/**
 * URL 경로 파싱:
 * - 신규: `/{year}/{MM}/{NN}` (예: `/2026/11/05` = 11월 5번째 사건)
 * - 레거시 호환: `/{year}/w{01..53}` 또는 `?y=&w=`
 */
export function parseLocation(years: YearIndex[]): InitialLocation {
  const fallbackYear = years[0]?.year ?? 2026;
  try {
    const pathname = window.location.pathname;
    // 빈 연도(데이터 준비 중) 라우트: `/{year}`
    const yearOnlyMatch = pathname.match(/^\/(\d{4})\/?$/);
    if (yearOnlyMatch) {
      const yearNum = Number(yearOnlyMatch[1]);
      const year = years.some((y) => y.year === yearNum) ? yearNum : fallbackYear;
      return { year, month: null, seqInMonth: null, legacyWeek: null };
    }

    const monthMatch = pathname.match(/^\/(\d{4})\/(\d{1,2})(?:\/(\d{1,3}))?\/?$/);
    if (monthMatch) {
      const yearNum = Number(monthMatch[1]);
      const year = years.some((y) => y.year === yearNum) ? yearNum : fallbackYear;
      const monthNum = Number(monthMatch[2]);
      const month = Number.isInteger(monthNum) && monthNum >= 1 && monthNum <= 12 ? monthNum : null;
      const seqRaw = monthMatch[3] ? Number(monthMatch[3]) : null;
      const seqInMonth = seqRaw && Number.isInteger(seqRaw) && seqRaw >= 1 ? seqRaw : null;
      return { year, month, seqInMonth, legacyWeek: null };
    }

    const legacyMatch = pathname.match(/^\/(\d{4})\/w(\d{1,2})/i);
    const params = new URLSearchParams(window.location.search);
    const yearRaw = legacyMatch?.[1] ?? params.get('y');
    const weekRaw = legacyMatch?.[2] ?? params.get('w');
    const yearNum = Number(yearRaw);
    const year = years.some((y) => y.year === yearNum) ? yearNum : fallbackYear;
    const weekNum = Number(weekRaw);
    const legacyWeek = Number.isInteger(weekNum) && weekNum >= 1 ? weekNum : null;
    return { year, month: null, seqInMonth: null, legacyWeek };
  } catch {
    return { year: fallbackYear, month: null, seqInMonth: null, legacyWeek: null };
  }
}

/**
 * 부트스트랩 단계에서 nav 매니페스트와 병렬로 즉시 프리페치할 목표 월을 계산한다.
 * 레거시 주차 링크(`/{year}/w{NN}`)는 nav 매니페스트의 weekToMonth를 확인한 뒤 가져온다.
 */
export function resolvePrefetchMonth(loc: InitialLocation): number | null {
  if (loc.legacyWeek !== null) return null;
  if (loc.month !== null) return loc.month;
  return new Date().getMonth() + 1;
}

/**
 * 전체 월 청크를 로드하지 않고 nav 매니페스트만으로 초기 진입 인덱스와 월을 계산한다.
 */
export function resolveInitialIndexFromNav(
  nav: YearNavManifest,
  loc: InitialLocation,
  now: Date = new Date(),
): { index: number; month: number } {
  if (nav.totalCount <= 0) return { index: 0, month: 1 };

  if (loc.legacyWeek !== null) {
    const key = String(loc.legacyWeek);
    const weekIndex = nav.weekToIndex[key];
    const weekMonth = nav.weekToMonth[key];
    if (weekIndex !== undefined && weekMonth !== undefined) {
      return { index: weekIndex, month: weekMonth };
    }
  }

  if (loc.month !== null) {
    const startIdx = nav.monthStartIndices[loc.month - 1] ?? -1;
    const count = nav.monthCounts[loc.month - 1] ?? 0;
    if (startIdx >= 0 && count > 0) {
      const pos = Math.min(count - 1, Math.max(0, (loc.seqInMonth ?? 1) - 1));
      return { index: startIdx + pos, month: loc.month };
    }
  }

  // 기본 진입: 현재 월 첫 사건(또는 마지막 사건)
  const currentMonth = now.getMonth() + 1;
  const currentStart = nav.monthStartIndices[currentMonth - 1] ?? -1;
  if (currentStart >= 0) {
    return { index: currentStart, month: currentMonth };
  }

  for (let m = 12; m >= 1; m -= 1) {
    if ((nav.monthStartIndices[m - 1] ?? -1) >= 0) {
      return { index: nav.totalCount - 1, month: m };
    }
  }

  return { index: nav.totalCount - 1, month: 1 };
}
