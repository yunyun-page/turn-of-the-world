import type { MonthMeta, WeekEntry, YearIndex } from '../types/chronicle';
import yearsRaw from './years.json';
import weeks2026 from './2026/weeks.json';
import months2026 from './2026/months.json';

export const YEARS = yearsRaw as YearIndex[];

export interface YearData {
  weeks: WeekEntry[];
  months: MonthMeta[];
}

/** 연도별 정적 데이터 레지스트리. 새 연도는 `src/data/{year}/` 추가 후 여기에 등록한다. */
const REGISTRY: Record<number, YearData> = {
  2026: {
    weeks: weeks2026 as WeekEntry[],
    months: months2026 as MonthMeta[],
  },
};

export function getYearData(year: number): YearData {
  return REGISTRY[year] ?? REGISTRY[YEARS[0].year];
}
