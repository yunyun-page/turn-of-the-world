/**
 * Wikipedia Current events 일별 페이지에서 한 해 사건을 수집해
 * `src/data/{year}/weeks.json` 슬롯 이슈를 실제 이슈로 교체한다.
 *
 * - 데이터 출처: `Portal:Current events/{year}` 일별 하위 페이지 위키텍스트.
 *   카테고리 소제목(Armed conflicts, Business and economy, …)과
 *   `*topic / **description [외부 링크 (출처)]` 구조를 파싱한다.
 * - 본문 요약은 위키텍스트 문장을 2문장까지만 다듬어 쓰고(CC BY-SA),
 *   상세는 sources[] 아웃링크로 연결한다. 마지막 원본으로 Wikipedia 일별 페이지 링크를 포함한다.
 * - 개수 상한 없이 절대평가 점수(impactScore >= --threshold)를 통과한 주요 사건만 선별한다.
 * - 이미 슬롯이 아닌 이슈가 있는 주는 건너뛴다 (--force 로 덮어쓸 수 있다).
 * - `--weeks 52` / `--weeks 51-53` 으로 특정 주차만 갱신할 수 있다.
 *
 * Usage: npx tsx scripts/collect-events.ts [year] [--threshold 55] [--weeks 52] [--force] [--dry-run]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CategoryId, IssueItem, SourceLink, WeekEntry } from '../src/types/chronicle';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
function readOption(name: string): string | undefined {
  const eq = args.find((a) => a.startsWith(`--${name}=`));
  if (eq) return eq.slice(name.length + 3);
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 ? args[idx + 1] : undefined;
}
const thresholdArg = readOption('threshold');
const weeksArg = readOption('weeks');
const IMPACT_THRESHOLD = thresholdArg ? Math.max(0, Math.min(100, Number(thresholdArg))) : 55;
let WEEK_FROM = 1;
let WEEK_TO = Number.MAX_SAFE_INTEGER;
if (weeksArg) {
  const match = weeksArg.match(/^(\d+)(?:-(\d+))?$/);
  if (!match) {
    console.error(`Invalid --weeks value: ${weeksArg} (expected N or N-M)`);
    process.exit(1);
  }
  WEEK_FROM = Number(match[1]);
  WEEK_TO = match[2] ? Number(match[2]) : WEEK_FROM;
}
const valueArgs = new Set([thresholdArg, weeksArg].filter((v): v is string => Boolean(v)));
const year = Number(args.find((a) => !a.startsWith('--') && !valueArgs.has(a)) ?? 2026);
const FORCE = args.includes('--force');
const DRY = args.includes('--dry-run');
if (
  !Number.isInteger(year) ||
  year < 2000 ||
  year > 2100 ||
  Number.isNaN(IMPACT_THRESHOLD) ||
  WEEK_FROM < 1 ||
  WEEK_TO < WEEK_FROM
) {
  console.error(`Invalid arguments: ${args.join(' ')}`);
  process.exit(1);
}

const UA = 'TOTW-Collector/1.0 (turn-of-the-world; educational chronicle)';
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MAJOR_MEDIA_RE =
  /reuters|associated press|\bap\b|afp|bbc|al jazeera|guardian|new york times|washington post|bloomberg|financial times|wall street journal|wsj|cnn|nhk|yonhap|dw|france 24/i;

const HIGH_IMPACT_PATTERNS: [RegExp, number][] = [
  [/\b(war|invasion|airstrike|ceasefire|nuclear|missile|coup|martial law|assassination|peace treaty|sanctions|nato|united nations)\b/i, 22],
  [/\b(president|prime minister|parliament|general election|supreme court|referendum|summit|impeach)\b/i, 14],
  [/\b(earthquake|tsunami|hurricane|typhoon|wildfire|flood|pandemic|who|outbreak|volcano|record temperature|heatwave)\b/i, 18],
  [/\b(central bank|interest rate|federal reserve|tariff|recession|default|inflation|stock market|oil price|trillion|billion)\b/i, 14],
  [/\b(artificial intelligence|breakthrough|nobel|spacecraft|launch|nasa|esa|moon|mars|vaccine|quantum)\b/i, 12],
  [/\b(olympic|world cup|championship|grand slam|oscar|cannes|grammy)\b/i, 10],
  [/\b(killed|dead|deaths|death toll|collapse|evacuate|emergency)\b/i, 10],
];

/** 절대평가 세계 영향력 점수 (0~100): 개수 제한 없이 기준 이상인 사건만 채택 */
function scoreWorldImpact(ev: Omit<ParsedEvent, 'score'>): number {
  let score = 0;
  const text = `${ev.topic} ${ev.description}`;

  // 1. 보도 분량 (서사 충실도)
  score += Math.min(28, Math.round(ev.description.length / 18));

  // 2. 주요 국제 통신사/언론 교차 검증 가중치
  const nonWikiSources = ev.sources.filter((s) => s.publisher !== 'Wikipedia');
  score += Math.min(18, nonWikiSources.length * 9);
  if (nonWikiSources.some((s) => MAJOR_MEDIA_RE.test(s.publisher) || MAJOR_MEDIA_RE.test(s.url))) {
    score += 14;
  }

  // 3. 글로벌 파급력 신호
  let impactSum = 0;
  for (const [re, weight] of HIGH_IMPACT_PATTERNS) {
    if (re.test(text)) impactSum += weight;
  }
  score += Math.min(40, impactSum);

  return Math.min(100, score);
}

interface RawEvent {
  date: string; // ISO
  heading: string;
  topicRaw: string;
  descLines: string[];
  sourcesRaw: string[];
}

interface ParsedEvent {
  date: string;
  category: CategoryId;
  region: string;
  topic: string;
  description: string;
  sources: SourceLink[];
  score: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url: string, attempt = 1): Promise<any> {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 429 || res.status >= 500) {
    if (attempt >= 5) throw new Error(`HTTP ${res.status} for ${url.slice(0, 120)}`);
    const wait = Math.min(30_000, 1500 * 2 ** (attempt - 1));
    console.warn(`\nHTTP ${res.status} — retry ${attempt} after ${wait}ms`);
    await sleep(wait);
    return fetchJson(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url.slice(0, 120)}`);
  return res.json();
}

function stripTemplates(s: string): string {
  let prev = s;
  for (let i = 0; i < 5; i += 1) {
    const next = prev.replace(/\{\{[^{}]*\}\}/g, '');
    if (next === prev) break;
    prev = next;
  }
  return prev;
}

function stripWikitext(s: string, externalAsText = false): string {
  let out = stripTemplates(s);
  out = out.replace(/<!--[\s\S]*?-->/g, '');
  // 인접한 외부 링크는 sources로 따로 추출했으므로 본문에서는 제거
  out = out.replace(/\[https?:\/\/[^\s\]]+(?:\s+[^\]]*)?\]/g, externalAsText ? '' : '');
  out = out.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1');
  out = out.replace(/'''+/g, '');
  out = out.replace(/\[\[|\]\]/g, '');
  return out.replace(/\s+/g, ' ').trim();
}

function extractSources(raw: string, date: string, yearNum: number): SourceLink[] {
  const sources: SourceLink[] = [];
  const re = /\[https?:\/\/([^\s\]]+)\s+([^\]]*)\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null && sources.length < 2) {
    const rawUrl = `https://${m[1]}`;
    let url = '';
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:') continue;
      url = parsed.toString();
    } catch {
      continue;
    }
    let label = m[2].replace(/''+/g, '').replace(/[()]/g, '').trim();
    if (!label) {
      try {
        label = new URL(url).hostname.replace(/^www\./, '');
      } catch {
        label = 'Source';
      }
    }
    if (!sources.some((s) => s.url === url)) {
      sources.push({ publisher: label, title: label, url });
    }
  }
  const monthName = MONTH_NAMES[Number(date.slice(5, 7)) - 1];
  const day = Number(date.slice(8, 10));
  sources.push({
    publisher: 'Wikipedia',
    title: `Current events — ${monthName} ${day}, ${yearNum}`,
    url: `https://en.wikipedia.org/wiki/Portal:Current_events/${yearNum}_${monthName}_${day}`,
  });
  return sources;
}

function mapCategory(heading: string): CategoryId {
  const h = heading.toLowerCase();
  if (h.includes('armed conflict') || h.includes('politics') || h.includes('election') ||
      h.includes('international relations') || h.includes('law') || h.includes('protest')) return 'world';
  if (h.includes('business') || h.includes('econom')) return 'economy';
  if (h.includes('science') || h.includes('technology')) return 'tech';
  if (h.includes('culture') || h.includes('entertainment') || h.includes('arts')) return 'culture';
  if (h.includes('sport')) return 'sports';
  if (h.includes('disaster') || h.includes('accident') || h.includes('weather') ||
      h.includes('health') || h.includes('environment')) return 'climate';
  return 'world';
}

const REGION_RULES: [RegExp, string][] = [
  [/israel|gaza|palestin|lebanon|iran|iraq|syria|yemen|middle east|west bank/, 'Middle East'],
  [/ukraine|russia|europe|nato|france|germany|britain|british|england|spain|italy|poland|nordic|denmark|sweden|norway|finland|netherlands|belgium|austria|switzerland|greece|turkey|türkiye/, 'Europe'],
  [/china|japan|korea|taiwan|hong kong|asia-pacific|southeast asia|singapore|india|pakistan|bangladesh|sri lanka|nepal|myanmar|thailand|vietnam|indonesia|philippines|malaysia|cambodia/, 'Asia-Pacific'],
  [/congo|africa|nigeria|kenya|ethiopia|sudan|somalia|ghana|uganda|tanzania|mozambique|zimbabwe|angola/, 'Africa'],
  [/united states|u\.s\.|american|canada|mexico|brazil|venezuela|colombia|peru|chile|argentina|ecuador|bolivia/, 'Americas'],
  [/australia|new zealand|pacific island/, 'Oceania'],
];

function detectRegion(text: string): string {
  const t = text.toLowerCase();
  for (const [re, region] of REGION_RULES) if (re.test(t)) return region;
  return 'Global';
}

function parseDayWikitext(dateIso: string, wt: string): ParsedEvent[] {
  const events: RawEvent[] = [];
  let heading = '';
  let current: RawEvent | null = null;
  const flush = () => {
    if (current) events.push(current);
    current = null;
  };
  for (const line of wt.split('\n')) {
    const headingMatch = line.match(/^'''([^']+)'''\s*$/);
    if (headingMatch) {
      flush();
      heading = headingMatch[1].trim();
      continue;
    }
    const bullet = line.match(/^(\*+)\s?(.*)$/);
    if (bullet) {
      const depth = bullet[1].length;
      const content = bullet[2];
      const links = [...content.matchAll(/\[https?:\/\/[^\s\]]+(?:\s+[^\]]*)?\]/g)].map((x) => x[0]);
      if (depth === 1) {
        flush();
        current = { date: dateIso, heading, topicRaw: content, descLines: [], sourcesRaw: [...links] };
      } else if (current) {
        current.descLines.push(content);
        current.sourcesRaw.push(...links);
      }
      continue;
    }
    if (current && line.trim() && !line.startsWith('{{') && !line.startsWith('<!--')) {
      current.descLines.push(line.trim());
    }
  }
  flush();

  const parsed: ParsedEvent[] = [];
  for (const ev of events) {
    if (/death/i.test(ev.heading)) continue;
    const topic = stripWikitext(ev.topicRaw);
    const description = stripWikitext(ev.descLines.join(' '));
    if (description.length < 40) continue;
    const text = `${topic}. ${description}`;
    const base = {
      date: ev.date,
      category: mapCategory(ev.heading),
      region: detectRegion(text),
      topic,
      description,
      sources: extractSources(ev.sourcesRaw.join('\n'), ev.date, year),
    };
    parsed.push({
      ...base,
      score: scoreWorldImpact(base),
    });
  }
  return parsed;
}

function firstMondayOfYear(y: number): number {
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const dowMon0 = (jan4.getUTCDay() + 6) % 7;
  return Date.UTC(y, 0, 4 - dowMon0);
}

function isoWeekOf(isoDate: string, firstMonday: number): number {
  const t = Date.parse(`${isoDate}T00:00:00Z`);
  return Math.floor((t - firstMonday) / (7 * 86_400_000)) + 1;
}

function trimSentence(s: string, max: number): string {
  const flat = s.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 40 ? lastSpace : max).trim()}…`;
}

function sentencesOf(s: string): string[] {
  const parts = s.match(/[^.!?]+[.!?]+/g);
  return (parts && parts.length > 0 ? parts : [s]).map((x) => x.trim()).filter(Boolean);
}

function cleanDescription(ev: ParsedEvent): string {
  // 설명 앞부분에 토픽명이 중복되는 경우가 많아 제거한다 (연도 접두사 유무 허용)
  let desc = ev.description.trim();
  const candidates = [ev.topic, ev.topic.replace(/^\d{4}\s+/, '')].filter(Boolean);
  for (const cand of candidates) {
    const idx = desc.indexOf(cand);
    if (idx >= 0 && idx < 40) {
      desc = desc.slice(idx + cand.length).replace(/^[\s:–—-]+/, '').trim();
      break;
    }
  }
  // 폴백: "2026 United States strikes in Venezuela The United States carries out ..."
  // 처럼 토픽구가 문장 시작 바로 앞에 붙은 경우, 대문자 단어 3개 이상인 접두사를 제거
  const generic = desc.match(/^([A-Z0-9][^.!?]{10,90}?)\s+(?=(?:The|A|An|At least|One|Two|Three|In|After|During|Following|Amid)\s)/);
  if (generic) {
    const prefix = generic[1];
    const capCount = prefix.split(/\s+/).filter((w) => /^[A-Z0-9]/.test(w)).length;
    if (capCount >= 3) desc = desc.slice(prefix.length).trim();
  }
  return desc || ev.description;
}

function toIssue(ev: ParsedEvent, weekNum: number, slot: number, priority: 'lead' | 'sub'): IssueItem {
  const sentences = sentencesOf(cleanDescription(ev));
  const headline = trimSentence(sentences[0].replace(/\.$/, '') || ev.topic, 95);
  const summary = trimSentence(sentences.slice(0, 2).join(' '), 300);
  return {
    id: `${year}-w${String(weekNum).padStart(2, '0')}-${String(slot).padStart(2, '0')}`,
    priority,
    category: ev.category,
    lang: 'en',
    region: ev.region,
    date: ev.date,
    headline,
    summary,
    impactScore: ev.score,
    sources: ev.sources,
  };
}

async function fetchYearEvents(): Promise<ParsedEvent[]> {
  const allDates: string[] = [];
  for (let day = Date.UTC(year, 0, 1); day <= Date.UTC(year, 11, 31); day += 86_400_000) {
    allDates.push(new Date(day).toISOString().slice(0, 10));
  }
  const titleOf = (iso: string) =>
    `Portal:Current events/${year} ${MONTH_NAMES[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;

  const events: ParsedEvent[] = [];
  const BATCH = 40;
  for (let i = 0; i < allDates.length; i += BATCH) {
    const batch = allDates.slice(i, i + BATCH);
    const titles = batch.map(titleOf).join('|');
    const url =
      `https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&titles=${encodeURIComponent(titles)}`;
    const json = await fetchJson(url);
    const pages: any[] = json?.query?.pages ?? [];
    const byTitle = new Map(pages.map((p) => [p.title, p]));
    for (const iso of batch) {
      const page = byTitle.get(titleOf(iso));
      const wt = page?.revisions?.[0]?.slots?.main?.content;
      if (!wt) continue;
      events.push(...parseDayWikitext(iso, wt));
    }
    process.stdout.write(`\r[${Math.min(i + BATCH, allDates.length)}/${allDates.length} days] events=${events.length}`);
    await sleep(350);
  }
  process.stdout.write('\n');
  return events;
}

async function main() {
  const weeksPath = join(root, 'src', 'data', String(year), 'weeks.json');
  if (!existsSync(weeksPath)) {
    console.error(`weeks.json not found: ${weeksPath} — 먼저 generate-calendar를 실행하세요.`);
    process.exit(1);
  }
  const weeks = JSON.parse(readFileSync(weeksPath, 'utf8')) as WeekEntry[];

  const events = await fetchYearEvents();
  console.log(`Parsed ${events.length} events for ${year}`);

  // 재생성 시 기존 이미지 유지 (id 기준)
  const existingImages = new Map<string, IssueItem['image']>();
  for (const w of weeks) {
    for (const i of w.issues) if (i.image) existingImages.set(i.id, i.image);
  }

  const firstMonday = firstMondayOfYear(year);
  const byWeek = new Map<number, ParsedEvent[]>();
  for (const ev of events) {
    const wk = isoWeekOf(ev.date, firstMonday);
    if (wk < 1 || wk > weeks.length) continue;
    const list = byWeek.get(wk) ?? [];
    list.push(ev);
    byWeek.set(wk, list);
  }

  let filled = 0;
  let totalSelected = 0;
  for (const weekEntry of weeks) {
    if (weekEntry.week < WEEK_FROM || weekEntry.week > WEEK_TO) continue;
    const hasReal = weekEntry.issues.some((i) => !i.id.includes('-slot-'));
    if (hasReal && !FORCE) continue;
    const candidates = byWeek.get(weekEntry.week) ?? [];
    // 개수 제한 없이 절대평가 기준(IMPACT_THRESHOLD) 통과 사건 전부 채택
    const selected = candidates
      .filter((e) => e.score >= IMPACT_THRESHOLD)
      .sort((a, b) => a.date.localeCompare(b.date) || b.score - a.score);
    if (selected.length === 0) {
      if (FORCE) weekEntry.issues = [];
      continue;
    }

    let leadIdx = 0;
    for (let i = 1; i < selected.length; i += 1) {
      if (selected[i].score > selected[leadIdx].score) leadIdx = i;
    }
    weekEntry.issues = selected.map((ev, idx) => {
      const issue = toIssue(ev, weekEntry.week, idx + 1, idx === leadIdx ? 'lead' : 'sub');
      const existingImage = existingImages.get(issue.id);
      if (existingImage) issue.image = existingImage;
      return issue;
    });
    filled += 1;
    totalSelected += selected.length;
  }

  console.log(`Filled ${filled} weeks, ${totalSelected} issues (threshold=${IMPACT_THRESHOLD}, uncapped, weeks=${WEEK_FROM}-${WEEK_TO === Number.MAX_SAFE_INTEGER ? 'end' : WEEK_TO}, ${DRY ? 'dry-run' : `writing ${weeksPath}`})`);
  for (const w of weeks.filter((x) => x.week >= WEEK_FROM && x.week <= WEEK_TO).slice(0, 5)) {
    console.log(` ${w.code} ${w.dateRange}: ${w.issues.map((i) => i.headline.slice(0, 40)).join(' | ')}`);
  }
  if (!DRY) writeFileSync(weeksPath, `${JSON.stringify(weeks, null, 2)}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
