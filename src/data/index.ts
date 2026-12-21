import type { MonthMeta, WeekEntry, YearIndex } from '../types/chronicle';
import yearsRaw from './years.json';

export const YEARS = yearsRaw as YearIndex[];

export interface YearData {
  weeks: WeekEntry[];
  months: MonthMeta[];
}

/**
 * `src/data/{year}/` 아래 weeks.json / months.json 을 자동으로 등록한다.
 * 새 연도는 폴더와 JSON만 추가하면 연도 전환 UI에 자동 반영된다.
 */
const weeksModules = import.meta.glob<WeekEntry[]>('./*/weeks.json', {
  eager: true,
  import: 'default',
});
const monthsModules = import.meta.glob<MonthMeta[]>('./*/months.json', {
  eager: true,
  import: 'default',
});

function yearOf(path: string): number {
  const match = path.match(/\.\/(\d{4})\//);
  return match ? Number(match[1]) : NaN;
}

const REGISTRY: Record<number, YearData> = {};
for (const [path, weeks] of Object.entries(weeksModules)) {
  const year = yearOf(path);
  const months = monthsModules[`./${year}/months.json`] ?? [];
  if (Number.isFinite(year)) REGISTRY[year] = { weeks, months };
}

export function getYearData(year: number): YearData {
  return REGISTRY[year] ?? REGISTRY[YEARS[0].year];
}
