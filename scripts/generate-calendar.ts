/**
 * 연도별 ISO 주차(월~일) 달력과 `src/data/{year}/weeks.json` 스켈레톤을 생성한다.
 *
 * - 이미 사람이 채운 이슈가 있는 주는 보존한다 (재생성 시 덮어쓰지 않음).
 * - 새로 만든 슬롯은 사진·출처가 없는 placeholder 이슈로 채운다.
 *   실제 사건/사진은 collect-events.ts / collect-images.ts (Phase 4)로 검증해 연결한다.
 *
 * Usage: npx tsx scripts/generate-calendar.ts [year]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CategoryId, IssueItem, MonthMeta, WeekEntry } from '../src/types/chronicle';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const year = Number(process.argv[2] ?? 2026);
if (!Number.isInteger(year) || year < 2000 || year > 2100) {
  console.error(`Invalid year: ${process.argv[2]}`);
  process.exit(1);
}

const MONTHS: MonthMeta[] = [
  { month: 1, season: 'winter', accentColor: '#38bdf8', title: 'January', themeLine: '새해의 시작, 결빙의 계절' },
  { month: 2, season: 'winter', accentColor: '#818cf8', title: 'February', themeLine: '가장 짧은 달, 가장 긴 준비' },
  { month: 3, season: 'spring', accentColor: '#4ade80', title: 'March', themeLine: '봄의 문턱, 흔들리는 질서' },
  { month: 4, season: 'spring', accentColor: '#a3e635', title: 'April', themeLine: '벚꽃과 총선의 계절' },
  { month: 5, season: 'spring', accentColor: '#2dd4bf', title: 'May', themeLine: '노동절과 초록의 확장' },
  { month: 6, season: 'summer', accentColor: '#fbbf24', title: 'June', themeLine: '장마 전야, 열기의 시작' },
  { month: 7, season: 'summer', accentColor: '#fb923c', title: 'July', themeLine: '한여름, 세계는 휴가 모드' },
  { month: 8, season: 'summer', accentColor: '#f87171', title: 'August', themeLine: '폭염과 휴전의 줄타기' },
  { month: 9, season: 'autumn', accentColor: '#e879f9', title: 'September', themeLine: '가을의 시작, 새 학기와 새 회기' },
  { month: 10, season: 'autumn', accentColor: '#f59e0b', title: 'October', themeLine: '단풍과 예산 심의의 달' },
  { month: 11, season: 'autumn', accentColor: '#b45309', title: 'November', themeLine: '겨울의 문, 연말 수싸움' },
  { month: 12, season: 'winter', accentColor: '#60a5fa', title: 'December', themeLine: '한 해의 마무리, 크리스마스 주간' },
];

const CATEGORY_LABEL: Record<CategoryId, string> = {
  world: '국제',
  tech: '과학·기술',
  economy: '경제',
  climate: '기후·재난',
  culture: '문화',
  sports: '스포츠',
};
const CATEGORY_CYCLE: CategoryId[] = ['world', 'climate', 'tech', 'economy', 'culture', 'sports'];
const REGION_CYCLE = ['Global', 'East Asia', 'Europe', 'Americas', 'Global', 'Asia-Pacific'];
const WEEK_IN_MONTH_LABEL = ['첫', '둘째', '셋째', '넷째', '다섯째', '여섯째'];

/** ISO 주차: 월요일 시작. 첫 주는 첫 Thursday(연초 기준)를 포함하는 주. */
function isoWeekMonday(y: number, week: number): Date {
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const dowMon0 = (jan4.getUTCDay() + 6) % 7; // 월=0
  const firstMonday = Date.UTC(y, 0, 4 - dowMon0);
  return new Date(firstMonday + (week - 1) * 7 * 86_400_000);
}

function isoWeekCount(y: number): number {
  // ISO 8601: 해당 연도에 53주가 있는 경우는 1월 1일이 Thursday이거나,
  // 윤년이라 1월 1일이 Wednesday인 경우뿐이다.
  const jan1Dow = new Date(Date.UTC(y, 0, 1)).getUTCDay(); // 0=일
  const isLeap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return jan1Dow === 4 || (isLeap && jan1Dow === 3) ? 53 : 52;
}

const fmt = (d: Date) =>
  `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`;
const fmtShort = (d: Date) => `${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`;
const isoDate = (d: Date) =>
  `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

function majorityMonth(days: Date[]): number {
  const counts = new Array<number>(12).fill(0);
  for (const d of days) counts[d.getUTCMonth()] += 1;
  return counts.indexOf(Math.max(...counts)) + 1;
}

function placeholderIssues(weekEntry: WeekEntry, monday: Date): IssueItem[] {
  const monthMeta = MONTHS[weekEntry.month - 1];
  // 대표 월(month)에 속하는 첫 요일의 날짜로 그 달의 몇째 주인지 계산
  const firstMajorityDay =
    monday.getUTCMonth() + 1 === weekEntry.month ? monday.getUTCDate() : 1;
  const weekInMonth = Math.min(
    WEEK_IN_MONTH_LABEL.length - 1,
    Math.ceil(firstMajorityDay / 7) - 1,
  );
  const label = WEEK_IN_MONTH_LABEL[weekInMonth];
  return CATEGORY_CYCLE.slice(0, 3).map((_, i) => {
    const category = CATEGORY_CYCLE[(weekEntry.week - 1 + i) % CATEGORY_CYCLE.length];
    const date = new Date(monday.getTime() + (i + 1) * 86_400_000);
    return {
      id: `${year}-w${String(weekEntry.week).padStart(2, '0')}-slot-${i + 1}`,
      priority: i === 0 ? 'lead' : 'sub',
      category,
      region: REGION_CYCLE[(weekEntry.week - 1 + i) % REGION_CYCLE.length],
      date: isoDate(date),
      headline: `${weekEntry.month}월 ${label} 주 · ${CATEGORY_LABEL[category]} 이슈 슬롯`,
      summary: `${monthMeta.themeLine} — 이 슬롯은 아직 검증 전입니다. Phase 4 수집 파이프라인(Wikipedia Current events · Wikimedia Commons)으로 실제 사건·사진·출처를 연결하면 교체됩니다.`,
      sources: [],
    } satisfies IssueItem;
  });
}

const dataDir = join(root, 'src', 'data', String(year));
mkdirSync(dataDir, { recursive: true });

const weeksPath = join(dataDir, 'weeks.json');
let existing: WeekEntry[] = [];
if (existsSync(weeksPath)) {
  try {
    existing = JSON.parse(readFileSync(weeksPath, 'utf8')) as WeekEntry[];
  } catch {
    existing = [];
  }
}
const existingByWeek = new Map(existing.map((w) => [w.week, w]));

const weekCount = isoWeekCount(year);
const weeks: WeekEntry[] = [];
for (let week = 1; week <= weekCount; week += 1) {
  const monday = isoWeekMonday(year, week);
  const days = Array.from({ length: 7 }, (_, i) => new Date(monday.getTime() + i * 86_400_000));
  const sunday = days[6];
  const code = `W${String(week).padStart(2, '0')}`;
  const entry: WeekEntry = {
    week,
    code,
    month: majorityMonth(days),
    dateRange:
      monday.getUTCFullYear() === sunday.getUTCFullYear()
        ? `${fmt(monday)} – ${fmtShort(sunday)}`
        : `${fmt(monday)} – ${fmt(sunday)}`,
    weekTheme: MONTHS[majorityMonth(days) - 1].themeLine,
    issues: [],
  };
  const prev = existingByWeek.get(week);
  entry.issues = prev && prev.issues.length > 0 ? prev.issues : placeholderIssues(entry, monday);
  weeks.push(entry);
}

writeFileSync(join(dataDir, 'months.json'), `${JSON.stringify(MONTHS, null, 2)}\n`);
writeFileSync(weeksPath, `${JSON.stringify(weeks, null, 2)}\n`);

// years.json 인덱스 갱신 (연도 전환 UI 노출용)
const yearsPath = join(root, 'src', 'data', 'years.json');
let yearsList: { year: number; weeks: number }[] = [];
if (existsSync(yearsPath)) {
  try {
    yearsList = JSON.parse(readFileSync(yearsPath, 'utf8'));
  } catch {
    yearsList = [];
  }
}
yearsList = yearsList.filter((y) => y.year !== year);
yearsList.push({ year, weeks: weekCount });
yearsList.sort((a, b) => a.year - b.year);
writeFileSync(yearsPath, `${JSON.stringify(yearsList, null, 2)}\n`);

console.log(`Generated ${year}: ${weekCount} ISO weeks -> ${weeksPath}`);
