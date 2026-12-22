import type { MonthMeta, WeekEntry, YearIndex } from '../types/chronicle';
import yearsRaw from './years.json';

export const YEARS = yearsRaw as YearIndex[];

export interface YearData {
  weeks: WeekEntry[];
  months: MonthMeta[];
}

/**
 * `src/data/{year}/` 아래 weeks.json / months.json 을 연도별 청크로 지연 로드한다.
 * 새 연도는 폴더와 JSON을 추가하고 `years.json`에 등록하면 자동으로 반영된다.
 */
const weeksLoaders = import.meta.glob<WeekEntry[]>('./*/weeks.json', {
  import: 'default',
});
const monthsLoaders = import.meta.glob<MonthMeta[]>('./*/months.json', {
  import: 'default',
});

const CACHE = new Map<number, YearData>();

export async function loadYearData(year: number): Promise<YearData> {
  const safeYear = YEARS.some((y) => y.year === year) ? year : YEARS[0].year;
  const cached = CACHE.get(safeYear);
  if (cached) return cached;

  const loadWeeks = weeksLoaders[`./${safeYear}/weeks.json`];
  const loadMonths = monthsLoaders[`./${safeYear}/months.json`];
  if (!loadWeeks || !loadMonths) {
    throw new Error(`Missing data loaders for year ${safeYear}`);
  }

  const [weeks, months] = await Promise.all([loadWeeks(), loadMonths()]);
  const data: YearData = { weeks, months };
  CACHE.set(safeYear, data);
  return data;
}
