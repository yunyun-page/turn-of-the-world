import type {
  IndexManifestItem,
  IssueItem,
  MonthMeta,
  WeekEntry,
  YearNavManifest,
} from '../types/chronicle';

export interface StreamItem {
  issue: IssueItem;
  index: number;
  month: number; // 1..12 (issue.date 기준 실제 월)
  week: number; // 레거시 /2026/w46 딥링크 호환용 ISO 주차
  monthTheme?: string;
}

export interface YearChronicleAssets {
  nav: YearNavManifest;
  monthlyChunks: Record<number, StreamItem[]>;
  indexItems: IndexManifestItem[];
}

function parseMonth(isoDate: string, fallback: number): number {
  const m = Number(isoDate.slice(5, 7));
  if (Number.isInteger(m) && m >= 1 && m <= 12) return m;
  return fallback;
}

/**
 * 주차 배열을 날짜순 단일 연속 스트림으로 평탄화한다.
 * 실제 뉴스가 있는 경우 placeholder(`-slot-`) 항목은 제외한다.
 */
export function buildChronicleStream(weeks: WeekEntry[], months: MonthMeta[]): StreamItem[] {
  const themeByMonth = new Map(months.map((m) => [m.month, m.themeLine]));
  const raw: Omit<StreamItem, 'index'>[] = [];
  const hasReal = weeks.some((w) => w.issues.some((i) => !i.id.includes('-slot-')));

  for (const w of weeks) {
    for (const issue of w.issues) {
      if (hasReal && issue.id.includes('-slot-')) continue;
      const month = parseMonth(issue.date, w.month);
      raw.push({
        issue,
        month,
        week: w.week,
        monthTheme: themeByMonth.get(month),
      });
    }
  }

  raw.sort((a, b) => {
    const byDate = a.issue.date.localeCompare(b.issue.date);
    if (byDate !== 0) return byDate;
    // 같은 날짜면 기간 이벤트(더 긴 span) 우선, 그다음 id 안정 정렬
    const spanDiff = eventSpanDays(b.issue.date, b.issue.endDate) - eventSpanDays(a.issue.date, a.issue.endDate);
    if (spanDiff !== 0) return spanDiff;
    return a.issue.id.localeCompare(b.issue.id);
  });

  return raw.map((item, index) => ({ ...item, index }));
}

export interface InitialLocation {
  year: number;
  month: number | null;
  seqInMonth: number | null;
  legacyWeek: number | null;
}

export function resolveInitialIndex(
  items: StreamItem[],
  loc: InitialLocation,
  now: Date = new Date(),
): number {
  if (items.length === 0) return 0;
  if (loc.legacyWeek !== null) {
    const idx = items.findIndex((it) => it.week === loc.legacyWeek);
    if (idx >= 0) return idx;
  }
  if (loc.month !== null) {
    const monthItems = items.filter((it) => it.month === loc.month);
    if (monthItems.length > 0) {
      const pos = Math.min(monthItems.length - 1, Math.max(0, (loc.seqInMonth ?? 1) - 1));
      return monthItems[pos].index;
    }
  }
  // 기본 진입: 현재 월 첫 사건(또는 마지막 사건)
  const currentMonth = now.getMonth() + 1;
  const monthIdx = items.findIndex((it) => it.month === currentMonth);
  return monthIdx >= 0 ? monthIdx : items.length - 1;
}

/** "2026-11-15" -> "2026.11.15" */
export function formatDisplayDate(isoDate: string): string {
  return isoDate.replace(/-/g, '.');
}

/**
 * 시작일~종료일 기간 라벨: 같은 해면 "2026.03.01 – 03.14", 아니면 양끝 연도 표기.
 * endDate가 없거나 date보다 앞서면 date만 표시한다.
 */
export function formatDateRange(date: string, endDate?: string): string {
  if (!endDate || endDate <= date) return formatDisplayDate(date);
  if (endDate.slice(0, 4) === date.slice(0, 4)) {
    return `${formatDisplayDate(date)} – ${endDate.slice(5).replace(/-/g, '.')}`;
  }
  return `${formatDisplayDate(date)} – ${formatDisplayDate(endDate)}`;
}

/** 이벤트가 속한 기간의 일수(단일 사건=1, 기간 이벤트=포함 일수) */
export function eventSpanDays(date: string, endDate?: string): number {
  if (!endDate || endDate <= date) return 1;
  const start = Date.parse(`${date}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 1;
  return Math.max(1, Math.round((end - start) / 86_400_000) + 1);
}

/** "2026-11-15" -> "11.15" */
export function formatShortDate(isoDate: string): string {
  return isoDate.slice(5).replace(/-/g, '.');
}

/**
 * 연도별 weeks/months 원천 데이터를 기반으로 빌드 타임 파생 에셋을 생성한다.
 * - nav: TopBar / useWeekNavigation / 레거시 주차 해석용 경량 매니페스트
 * - monthlyChunks: 1..12월별 사전 정렬된 StreamItem 배열 (중복 monthTheme 생략)
 * - indexItems: IndexOverlay 렌더링에 필요한 최소 필드만 포함한 전체 인덱스
 */
export function buildYearChronicleAssets(
  weeks: WeekEntry[],
  months: MonthMeta[],
): YearChronicleAssets {
  const stream = buildChronicleStream(weeks, months);
  const monthStartIndices = new Array<number>(12).fill(-1);
  const monthCounts = new Array<number>(12).fill(0);
  const weekToMonth: Record<string, number> = {};
  const weekToIndex: Record<string, number> = {};
  const monthlyChunks: Record<number, StreamItem[]> = {};
  for (let m = 1; m <= 12; m += 1) {
    monthlyChunks[m] = [];
  }

  const indexItems: IndexManifestItem[] = [];

  for (const item of stream) {
    const mIdx = item.month - 1;
    if (mIdx >= 0 && mIdx < 12) {
      if (monthStartIndices[mIdx] === -1) monthStartIndices[mIdx] = item.index;
      monthCounts[mIdx] += 1;
    }

    const weekKey = String(item.week);
    if (weekToMonth[weekKey] === undefined) {
      weekToMonth[weekKey] = item.month;
      weekToIndex[weekKey] = item.index;
    }

    monthlyChunks[item.month].push({
      issue: item.issue,
      index: item.index,
      month: item.month,
      week: item.week,
    });

    indexItems.push({
      index: item.index,
      id: item.issue.id,
      month: item.month,
      date: item.issue.date,
      ...(item.issue.endDate ? { endDate: item.issue.endDate } : {}),
      category: item.issue.category,
      ...(item.issue.lang ? { lang: item.issue.lang } : {}),
      ...(item.issue.sensitive ? { sensitive: true } : {}),
      headline: item.issue.headline,
      ...(item.issue.image
        ? {
            image: {
              src: item.issue.image.src,
              alt: item.issue.image.alt,
              ...(item.issue.image.lang ? { lang: item.issue.image.lang } : {}),
            },
          }
        : {}),
    });
  }

  return {
    nav: {
      months,
      totalCount: stream.length,
      monthStartIndices,
      monthCounts,
      weekToMonth,
      weekToIndex,
    },
    monthlyChunks,
    indexItems,
  };
}

/** 전역 스트림 인덱스가 속한 월(1..12)을 반환한다. */
export function findMonthForIndex(nav: YearNavManifest, index: number): number {
  for (let m = 1; m <= 12; m += 1) {
    const start = nav.monthStartIndices[m - 1] ?? -1;
    const count = nav.monthCounts[m - 1] ?? 0;
    if (start >= 0 && index >= start && index < start + count) {
      return m;
    }
  }
  return 1;
}

/** 주어진 월 기준으로 이전(-1) 또는 다음(+1) 비어있지 않은 월을 순환 탐색한다. */
export function findAdjacentMonth(
  nav: YearNavManifest,
  month: number,
  delta: -1 | 1,
): number | null {
  for (let step = 1; step <= 12; step += 1) {
    const candidate = ((month - 1 + delta * step) % 12 + 12) % 12 + 1;
    if ((nav.monthCounts[candidate - 1] ?? 0) > 0) {
      return candidate;
    }
  }
  return null;
}
