/**
 * 이슈에 자유 라이선스 이미지를 연결한다.
 *
 * 1. Wikimedia Commons API(generator=search + imageinfo)로 헤드라인 핵심어 검색.
 *    -NC/-ND 라이선스는 제외하고, 저작자·라이선스·원본 URL을 메타데이터 그대로 저장한다.
 * 2. 과학·기술/기후 이슈에서 결과가 없으면 NASA Image Library API
 *    (https://images-api.nasa.gov, Public Domain)로 폴백한다.
 * 3. 이미지는 받아서 sharp로 1600px WebP 변환 + `blurDataUrl` 생성 후
 *    `public/images/{year}/{issue.id}.webp` 로 저장한다.
 *
 * Usage: npx tsx scripts/collect-images.ts [year] [--weeks 1-14] [--force]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IssueImage, WeekEntry } from '../src/types/chronicle';
import { isValidIssueId, resolveSafeImageOutputPath } from './lib/validation';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const year = Number(args.find((a) => !a.startsWith('--')) ?? 2026);
const FORCE = args.includes('--force');
const weeksArg = args.find((a) => a.startsWith('--weeks'))?.split('=')[1] ?? args[args.indexOf('--weeks') + 1];
let weekFrom = 1;
let weekTo = Number.MAX_SAFE_INTEGER;
if (weeksArg && /^\d+-\d+$/.test(weeksArg)) {
  const [a, b] = weeksArg.split('-').map(Number);
  weekFrom = a;
  weekTo = b;
}
if (!Number.isInteger(year) || year < 2000 || year > 2100) {
  console.error(`Invalid year: ${args.join(' ')}`);
  process.exit(1);
}

const UA = 'TOTW-Collector/1.0 (turn-of-the-world; educational chronicle)';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const ALLOWED_IMAGE_HOSTS = new Set([
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
  'commons.wikimedia.org',
  'en.wikipedia.org',
  'images-assets.nasa.gov',
  'images.nasa.gov',
]);
const MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;

function isAllowedHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && ALLOWED_IMAGE_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

async function fetchRetry(url: string, attempt = 1): Promise<Response> {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(15_000),
  });
  if ((res.status === 429 || res.status >= 500) && attempt < 6) {
    const wait = Math.min(60_000, 3000 * 2 ** (attempt - 1));
    console.warn(`\nHTTP ${res.status} — retry ${attempt} after ${wait}ms (${url.slice(0, 80)})`);
    await sleep(wait);
    return fetchRetry(url, attempt + 1);
  }
  if (res.status === 429) {
    // 속도 제한이 풀릴 때까지 잠시 대기 후 결과 반환
    await sleep(15_000);
  }
  return res;
}

const commonsCache = new Map<string, CommonsCandidate[]>();

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_START = new Set([
  'The', 'A', 'An', 'In', 'At', 'On', 'One', 'Two', 'Three', 'After', 'Over', 'Under',
  'During', 'Ahead', 'Amid', 'Following', 'Police', 'Authorities',
]);

function extractKeywordPhrases(headline: string, summary: string): string[] {
  const phrases: string[] = [];
  const quoted = [...headline.matchAll(/"([^"]{3,60})"/g)].map((m) => m[1]);
  phrases.push(...quoted);

  const text = `${headline} ${summary.slice(0, 160)}`;
  const capSequences = text.match(/[A-Z][\wÀ-ÿ'’-]*(?:\s+(?:of|the|and|de|in)\s+[A-Z][\wÀ-ÿ'’-]*)?(?:\s+[A-Z][\wÀ-ÿ'’-]*)*/g) ?? [];
  for (const seq of capSequences) {
    let phrase = seq.trim();
    const firstWord = phrase.split(/\s+/)[0];
    if (STOP_START.has(firstWord)) {
      phrase = phrase.split(/\s+/).slice(1).join(' ');
    }
    phrase = phrase.replace(/\s+(says|say|said|killed|records|begins|opens|orders|seizes|dies|wins|loses)$/i, '');
    if (phrase.length >= 4 && !phrases.includes(phrase)) phrases.push(phrase);
    if (phrases.length >= 5) break;
  }
  return phrases.slice(0, 5);
}

const RELEVANCE_STOP = new Set(
  'the a an and or of in on at to for with by from as is are was were be been has have had will would can could may might after before during over under amid following says say said killed injured people person two one three first second new american french british chinese european iranian russian israeli australian'.split(' '),
);

function tokensOf(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9\u00C0-\u00FF ]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !RELEVANCE_STOP.has(w)),
  );
}

/** 캡션이 헤드라인과 전혀 겹치지 않는 영어 캡션이면 무관계 사진으로 본다. */
function isRelevantCaption(caption: string, headline: string): boolean {
  const cap = caption.trim();
  if (cap.length < 10) return !/^[A-Za-z0-9._-]+\.(jpe?g|png)$/i.test(cap);
  const letters = cap.match(/[\p{L}]/gu) ?? [];
  const latin = cap.match(/[A-Za-z]/g) ?? [];
  if (letters.length > 0 && latin.length / letters.length < 0.5) return true; // 비영어 캡션은 통과
  const headTokens = tokensOf(headline);
  const capTokens = tokensOf(cap);
  return [...headTokens].some((t) => capTokens.has(t));
}

interface CommonsCandidate {
  thumbUrl: string;
  sourceUrl: string;
  credit: string;
  license: string;
  caption: string;
  width: number;
}

async function searchCommons(phrase: string): Promise<CommonsCandidate[]> {
  const cached = commonsCache.get(phrase);
  if (cached) return cached;
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: `${phrase} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: '8',
    prop: 'imageinfo',
    iiprop: 'url|size|extmetadata',
    iiurlwidth: '1600',
    format: 'json',
    formatversion: '2',
  });
  let res = await fetchRetry(`https://commons.wikimedia.org/w/api.php?${params}`);
  if (!res.ok) return [];
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    return [];
  }
  // 검색 백엔드 과부하(cirrussearch-too-busy)는 빈 결과로 떨어지지 않게 재시도
  for (let attempt = 1; json?.error?.code === 'cirrussearch-too-busy-error' && attempt <= 6; attempt += 1) {
    await sleep(5000 * attempt);
    res = await fetchRetry(`https://commons.wikimedia.org/w/api.php?${params}`);
    try {
      json = await res.json();
    } catch {
      return [];
    }
  }
  const pages: any[] = json?.query?.pages ?? [];
  const out: CommonsCandidate[] = [];
  for (const page of pages) {
    const info = page?.imageinfo?.[0];
    if (!info?.thumburl) continue;
    const license = stripHtml(info.extmetadata?.LicenseShortName?.value ?? '');
    if (!license || /NC|ND/.test(license)) continue;
    if ((info.width ?? 0) < 700) continue;
    out.push({
      thumbUrl: info.thumburl,
      sourceUrl: info.descriptionurl ?? '',
      credit: stripHtml(info.extmetadata?.Artist?.value ?? 'Wikimedia Commons').slice(0, 120),
      license: license.slice(0, 40),
      caption: stripHtml(info.extmetadata?.ImageDescription?.value ?? '').slice(0, 180),
      width: info.width,
    });
  }
  const sorted = out.sort((a, b) => b.width - a.width);
  commonsCache.set(phrase, sorted);
  return sorted;
}

const wikipediaCache = new Map<string, CommonsCandidate | null>();

/** 핵심어를 Wikipedia 문서 제목으로 보고 대표 이미지(File:)를 찾아 라이선스를 검증한다. */
async function searchWikipedia(phrase: string): Promise<CommonsCandidate | null> {
  if (wikipediaCache.has(phrase)) return wikipediaCache.get(phrase) ?? null;
  let result: CommonsCandidate | null = null;
  try {
    const restUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(phrase.replace(/\s+/g, '_'))}`;
    const res = await fetchRetry(restUrl);
    if (res.ok) {
      const json = (await res.json()) as any;
      const fileTitle: string | undefined = json?.originalimage?.title;
      if (json?.type === 'standard' && fileTitle?.startsWith('File:')) {
        const params = new URLSearchParams({
          action: 'query',
          titles: fileTitle,
          prop: 'imageinfo',
          iiprop: 'url|size|extmetadata',
          iiurlwidth: '1280',
          format: 'json',
          formatversion: '2',
        });
        const infoRes = await fetchRetry(`https://commons.wikimedia.org/w/api.php?${params}`);
        if (infoRes.ok) {
          const infoJson = (await infoRes.json()) as any;
          const info = infoJson?.query?.pages?.[0]?.imageinfo?.[0];
          const license = stripHtml(info?.extmetadata?.LicenseShortName?.value ?? '');
          if (info?.thumburl && license && !/NC|ND/.test(license)) {
            result = {
              thumbUrl: info.thumburl,
              sourceUrl: info.descriptionurl ?? json.content_urls?.desktop?.page ?? '',
              credit: stripHtml(info.extmetadata?.Artist?.value ?? 'Wikimedia Commons').slice(0, 120),
              license: license.slice(0, 40),
              caption: stripHtml(info.extmetadata?.ImageDescription?.value ?? json.extract ?? '').slice(0, 180),
              width: info.width ?? 1280,
            };
          }
        }
      }
    }
  } catch {
    result = null;
  }
  wikipediaCache.set(phrase, result);
  return result;
}

/** 허용 호스트의 http URL을 https로 올린다. */
function upgradeHttp(raw: string): string {
  try {
    const u = new URL(raw);
    if (u.protocol === 'http:' && ALLOWED_IMAGE_HOSTS.has(u.hostname)) {
      return raw.replace(/^http:\/\//, 'https://');
    }
  } catch {
    /* 그대로 반환 */
  }
  return raw;
}

async function searchNasa(query: string): Promise<CommonsCandidate | null> {
  const res = await fetchRetry(
    `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image&page_size=5`,
  );
  if (!res.ok) return null;
  const json = (await res.json()) as any;
  const items: any[] = json?.collection?.items ?? [];
  for (const item of items) {
    const href = item?.href;
    const nasaId = item?.data?.[0]?.nasa_id;
    if (!href || !nasaId) continue;
    const colRes = await fetchRetry(href);
    if (!colRes.ok) continue;
    const links: string[] = await colRes.json();
    const jpg = links.find((u) => /\.jpe?g$/i.test(u) && !/thumb|small|~small/i.test(u)) ?? links[0];
    if (!jpg) continue;
    return {
      thumbUrl: upgradeHttp(jpg),
      sourceUrl: `https://images.nasa.gov/details/${nasaId}`,
      credit: 'NASA',
      license: 'Public Domain',
      caption: String(item.data?.[0]?.title ?? '').slice(0, 180),
      width: 1600,
    };
  }
  return null;
}

async function main() {
  let sharp: typeof import('sharp');
  try {
    sharp = (await import('sharp')).default;
  } catch {
    console.error('sharp가 설치되어 있지 않습니다. `npm install` 후 다시 실행하세요.');
    process.exit(1);
  }

  const dataDir = join(root, 'src', 'data', String(year));
  const weeksPath = join(dataDir, 'weeks.json');
  if (!existsSync(weeksPath)) {
    console.error(`weeks.json not found: ${weeksPath}`);
    process.exit(1);
  }
  const weeks = JSON.parse(readFileSync(weeksPath, 'utf8')) as WeekEntry[];
  const imagesDir = join(root, 'public', 'images', String(year));
  mkdirSync(imagesDir, { recursive: true });

  // 이미 다른 이슈에 붙은 사진(sourceUrl)은 다시 쓰지 않는다 — 사진 중복 방지
  const usedSourceUrls = new Set<string>();
  for (const w of weeks) {
    for (const i of w.issues ?? []) {
      if (i.image?.sourceUrl) usedSourceUrls.add(i.image.sourceUrl);
    }
  }
  const isUsed = (c: CommonsCandidate | null): boolean => !!c && !!c.sourceUrl && usedSourceUrls.has(c.sourceUrl);

  let attached = 0;
  let attempted = 0;
  let invalidIdCount = 0;
  for (const weekEntry of weeks) {
    if (weekEntry.week < weekFrom || weekEntry.week > weekTo) continue;
    for (const issue of weekEntry.issues) {
      if (!isValidIssueId(issue.id)) {
        invalidIdCount += 1;
        console.error(`skip(invalid id) ${String(issue.id)}`);
        continue;
      }
      if (issue.id.includes('-slot-')) continue;
      if (issue.image && !FORCE) continue;
      attempted += 1;
      const phrases = extractKeywordPhrases(issue.headline, issue.summary);
      let candidate: CommonsCandidate | null = null;
      for (const phrase of phrases.slice(0, 3)) {
        candidate = await searchWikipedia(phrase);
        await sleep(500);
        if (candidate && (!isRelevantCaption(candidate.caption, issue.headline) || isUsed(candidate))) candidate = null;
        if (candidate) break;
      }
      if (!candidate) {
        for (const phrase of phrases.slice(0, 2)) {
          const results = await searchCommons(phrase);
          await sleep(700);
          const relevant = results.find((r) => isRelevantCaption(r.caption, issue.headline) && !isUsed(r));
          if (relevant) {
            candidate = relevant;
            break;
          }
        }
      }
      if (!candidate && (issue.category === 'tech' || issue.category === 'climate')) {
        candidate = await searchNasa(phrases[0] ?? issue.headline);
        await sleep(500);
        if (candidate && (!isRelevantCaption(candidate.caption, issue.headline) || isUsed(candidate))) candidate = null;
      }
      if (!candidate) {
        console.log(`skip(no image) ${issue.id} "${issue.headline.slice(0, 50)}"`);
        continue;
      }

      try {
        if (!isAllowedHttpsUrl(candidate.thumbUrl)) {
          throw new Error(`disallowed thumbUrl: ${candidate.thumbUrl.slice(0, 80)}`);
        }
        if (candidate.sourceUrl && !isAllowedHttpsUrl(candidate.sourceUrl)) {
          throw new Error(`disallowed sourceUrl: ${candidate.sourceUrl.slice(0, 80)}`);
        }
        const res = await fetchRetry(candidate.thumbUrl);
        if (!res.ok) throw new Error(`download HTTP ${res.status}`);
        const contentType = res.headers.get('content-type') ?? '';
        if (contentType && !contentType.startsWith('image/')) {
          throw new Error(`unexpected content-type: ${contentType}`);
        }
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 10_000) throw new Error(`too small (${buf.length}B)`);
        if (buf.length > MAX_DOWNLOAD_BYTES) throw new Error(`too large (${buf.length}B)`);
        const webp = await sharp(buf)
          .resize({ width: 1280, withoutEnlargement: true })
          .webp({ quality: 74 })
          .toBuffer();
        const blurBuf = await sharp(buf)
          .resize({ width: 24, height: 24, fit: 'cover' })
          .jpeg({ quality: 35 })
          .toBuffer();
        const fileName = `${issue.id}.webp`;
        const outputPath = resolveSafeImageOutputPath(imagesDir, issue.id);
        writeFileSync(outputPath, webp);
        const image: IssueImage = {
          src: `/images/${year}/${fileName}`,
          blurDataUrl: `data:image/jpeg;base64,${blurBuf.toString('base64')}`,
          alt: issue.headline,
          caption: candidate.caption || issue.headline,
          credit: candidate.credit,
          license: candidate.license,
          sourceUrl: candidate.sourceUrl,
        };
        issue.image = image;
        if (candidate.sourceUrl) usedSourceUrls.add(candidate.sourceUrl);
        attached += 1;
        console.log(`ok ${issue.id} <- ${candidate.license} (${Math.round(webp.length / 1024)}KB)`);
      } catch (err) {
        console.log(`skip(error) ${issue.id}: ${err instanceof Error ? err.message : err}`);
      }
      // 진행 중간 저장 — 중단해도 지금까지 결과 보존
      writeFileSync(weeksPath, `${JSON.stringify(weeks, null, 2)}\n`);
      await sleep(500);
    }
  }
  console.log(`done: attached ${attached}/${attempted} issues (weeks ${weekFrom}-${weekTo === Number.MAX_SAFE_INTEGER ? weeks.length : weekTo})`);
  if (invalidIdCount > 0) {
    console.error(`collect-images rejected ${invalidIdCount} invalid issue.id value(s)`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
