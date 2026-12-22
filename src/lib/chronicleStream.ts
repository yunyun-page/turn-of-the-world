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

/** "2026-11-15" -> "2026.11.15" */
export function formatDisplayDate(isoDate: string): string {
  return isoDate.replace(/-/g, '.');
}

/** "2026-11-15" -> "11.15" */
export function formatShortDate(isoDate: string): string {
  return isoDate.slice(5).replace(/-/g, '.');
}
