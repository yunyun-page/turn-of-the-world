import type { IssueItem, MonthMeta, WeekEntry } from '../types/chronicle';

export interface StreamItem {
  issue: IssueItem;
  index: number;
  month: number; // 1..12 (issue.date 기준 실제 월)
  week: number; // 레거시 /2026/w46 딥링크 호환용 ISO 주차
  monthTheme?: string;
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

/** "2026-11-15" -> "11.15" */
export function formatShortDate(isoDate: string): string {
  return isoDate.slice(5).replace(/-/g, '.');
}
