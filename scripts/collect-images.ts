/**
 * 이슈에 자유 라이선스 이미지를 연결한다.
 *
 * 1. Wikimedia Commons API(generator=search + imageinfo)로 헤드라인 핵심어 검색.
 *    -NC/-ND 라이선스는 제외하고, 저작자·라이선스·원본 URL을 메타데이터 그대로 저장한다.
 * 2. 과학·기술/기후 이슈에서 결과가 없으면 NASA Image Library API
 *    (https://images-api.nasa.gov, Public Domain)로 폴백한다.
 * 3. 이미지는 받아서 sharp로 1280px WebP 변환 + `blurDataUrl` 생성 후
 *    `public/images/{year}/{issue.id}.webp` 로 저장한다.
 *
 * Usage: npx tsx scripts/collect-images.ts [year] [--weeks 1-14] [--force] [--concurrency 4]
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IssueImage, IssueItem, WeekEntry } from '../src/types/chronicle';
import { isValidIssueId, resolveSafeImageOutputPath } from './lib/validation';
import { IMAGE_FULL_WIDTH, IMAGE_VARIANT_WIDTHS } from '../src/lib/responsiveImage';
import { detectContentLang } from '../src/lib/lang';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export const UA = 'TOTW-Collector/1.0 (turn-of-the-world; educational chronicle)';
export const defaultSleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export const ALLOWED_IMAGE_HOSTS = new Set([
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
  'commons.wikimedia.org',
  'en.wikipedia.org',
  'images-api.nasa.gov',
  'images-assets.nasa.gov',
  'images.nasa.gov',
]);

export const MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;
export const MIN_DOWNLOAD_BYTES = 10_000;
export const MAX_REDIRECT_HOPS = 5;
export const DEFAULT_CONCURRENCY = 4;
export const DEFAULT_CHECKPOINT_BATCH_SIZE = 10;

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export const DEFAULT_HOST_INTERVALS_MS: Readonly<Record<string, number>> = {
  'en.wikipedia.org': 500,
  'commons.wikimedia.org': 700,
  'images-api.nasa.gov': 500,
  'images-assets.nasa.gov': 500,
};

export interface CliOptions {
  year: number;
  force: boolean;
  weekFrom: number;
  weekTo: number;
  concurrency: number;
}

export function parseCliArgs(args: string[]): CliOptions {
  let year: number | undefined;
  let force = false;
  let weekFrom = 1;
  let weekTo = Number.MAX_SAFE_INTEGER;
  let concurrency = DEFAULT_CONCURRENCY;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--force') {
      force = true;
    } else if (arg === '--weeks' || arg.startsWith('--weeks=')) {
      const val = arg.startsWith('--weeks=') ? arg.slice('--weeks='.length) : args[++i];
      if (val && /^\d+-\d+$/.test(val)) {
        const [a, b] = val.split('-').map(Number);
        weekFrom = a;
        weekTo = b;
      } else if (val && /^\d+$/.test(val)) {
        const week = Number(val);
        weekFrom = week;
        weekTo = week;
      }
    } else if (arg === '--concurrency' || arg.startsWith('--concurrency=')) {
      const val = arg.startsWith('--concurrency=') ? arg.slice('--concurrency='.length) : args[++i];
      const parsed = Number(val);
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new Error(`Invalid --concurrency value: ${val ?? ''}`);
      }
      concurrency = parsed;
    } else if (!arg.startsWith('--') && year === undefined) {
      year = Number(arg);
    }
  }

  const resolvedYear = year ?? 2026;
  if (!Number.isInteger(resolvedYear) || resolvedYear < 2000 || resolvedYear > 2100) {
    throw new Error(`Invalid year: ${args.join(' ')}`);
  }

  return { year: resolvedYear, force, weekFrom, weekTo, concurrency };
}

export function isAllowedHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && ALLOWED_IMAGE_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

export interface HostPacerOptions {
  minIntervalsMs?: Readonly<Record<string, number>>;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Per-host request pacer that enforces minimum spacing before outbound network
 * requests and coordinates shared backoff pauses across concurrent workers.
 */
export class HostPacer {
  private readonly minIntervalsMs: Readonly<Record<string, number>>;
  private readonly now: () => number;
  private readonly sleepFn: (ms: number) => Promise<void>;
  private readonly nextAllowedAt = new Map<string, number>();
  private readonly pausedUntil = new Map<string, number>();
  private readonly tails = new Map<string, Promise<void>>();

  constructor(options: HostPacerOptions = {}) {
    this.minIntervalsMs = options.minIntervalsMs ?? DEFAULT_HOST_INTERVALS_MS;
    this.now = options.now ?? (() => Date.now());
    this.sleepFn = options.sleep ?? defaultSleep;
  }

  /** Updates the shared pause timestamp for a throttled host without blocking other hosts. */
  pauseHost(host: string, durationMs: number): void {
    if (durationMs <= 0) return;
    const target = this.now() + durationMs;
    const prev = this.pausedUntil.get(host) ?? 0;
    if (target > prev) {
      this.pausedUntil.set(host, target);
    }
  }

  /** Waits until the next allowed request slot for `host` (respecting spacing and shared pauses). */
  async acquire(host: string): Promise<void> {
    const prev = this.tails.get(host) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((r) => {
      release = r;
    });
    this.tails.set(host, next);

    await prev;
    try {
      const minInterval = this.minIntervalsMs[host] ?? 0;
      while (true) {
        const now = this.now();
        const nextSlot = this.nextAllowedAt.get(host) ?? 0;
        const pauseUntil = this.pausedUntil.get(host) ?? 0;
        const target = Math.max(nextSlot, pauseUntil);
        if (target <= now) {
          this.nextAllowedAt.set(host, now + minInterval);
          return;
        }
        await this.sleepFn(target - now);
      }
    } finally {
      release();
    }
  }
}

/**
 * Synchronous atomic reservation guard for `sourceUrl` deduplication across
 * concurrent workers.
 */
export class SourceUrlRegistry {
  private readonly used: Set<string>;

  constructor(initialUrls: Iterable<string> = []) {
    this.used = new Set(initialUrls);
  }

  has(url: string): boolean {
    return !!url && this.used.has(url);
  }

  tryReserve(url: string): boolean {
    if (!url) return true;
    if (this.used.has(url)) return false;
    this.used.add(url);
    return true;
  }

  release(url: string): void {
    if (url) this.used.delete(url);
  }

  size(): number {
    return this.used.size;
  }
}

export interface CommonsCandidate {
  thumbUrl: string;
  sourceUrl: string;
  credit: string;
  license: string;
  caption: string;
  width: number;
}

export interface CollectorContext {
  fetchFn: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  pacer: HostPacer;
  commonsCache: Map<string, Promise<CommonsCandidate[]>>;
  wikipediaCache: Map<string, Promise<CommonsCandidate | null>>;
  usedSourceUrls: SourceUrlRegistry;
  maxRedirectHops: number;
  retryBaseMs: number;
  maxRetryBackoffMs: number;
  post429SleepMs: number;
  cirrusBackoffBaseMs: number;
  requestTimeoutMs: number;
  warn: (msg: string) => void;
}

export function createCollectorContext(overrides: Partial<CollectorContext> = {}): CollectorContext {
  const sleepFn = overrides.sleep ?? defaultSleep;
  return {
    fetchFn: overrides.fetchFn ?? globalThis.fetch,
    sleep: sleepFn,
    pacer: overrides.pacer ?? new HostPacer({ sleep: sleepFn }),
    commonsCache: overrides.commonsCache ?? new Map(),
    wikipediaCache: overrides.wikipediaCache ?? new Map(),
    usedSourceUrls: overrides.usedSourceUrls ?? new SourceUrlRegistry(),
    maxRedirectHops: overrides.maxRedirectHops ?? MAX_REDIRECT_HOPS,
    retryBaseMs: overrides.retryBaseMs ?? 3_000,
    maxRetryBackoffMs: overrides.maxRetryBackoffMs ?? 60_000,
    post429SleepMs: overrides.post429SleepMs ?? 15_000,
    cirrusBackoffBaseMs: overrides.cirrusBackoffBaseMs ?? 5_000,
    requestTimeoutMs: overrides.requestTimeoutMs ?? 15_000,
    warn: overrides.warn ?? ((msg) => console.warn(msg)),
  };
}

const defaultContext = createCollectorContext();

/**
 * Fetches an allowlisted HTTPS URL with per-host pacing, manual redirect
 * validation, and 6-attempt retry backoff for HTTP 429 and 5xx responses.
 */
export async function fetchRetry(
  url: string,
  ctx: CollectorContext = defaultContext,
): Promise<Response> {
  if (!isAllowedHttpsUrl(url)) {
    throw new Error(`disallowed URL: ${url.slice(0, 80)}`);
  }

  let currentUrl = url;
  for (let hop = 0; hop <= ctx.maxRedirectHops; hop += 1) {
    const host = new URL(currentUrl).hostname;

    for (let attempt = 1; attempt <= 6; attempt += 1) {
      await ctx.pacer.acquire(host);
      const res = await ctx.fetchFn(currentUrl, {
        headers: { 'User-Agent': UA },
        redirect: 'manual',
        signal: AbortSignal.timeout(ctx.requestTimeoutMs),
      });

      if (REDIRECT_STATUSES.has(res.status)) {
        res.body?.cancel().catch(() => {});
        if (hop >= ctx.maxRedirectHops) {
          throw new Error(`too many redirects (>${ctx.maxRedirectHops}) for ${url.slice(0, 80)}`);
        }
        const location = res.headers.get('location');
        if (!location) {
          throw new Error(`redirect HTTP ${res.status} missing Location header (${currentUrl.slice(0, 80)})`);
        }
        let nextUrl: string;
        try {
          nextUrl = new URL(location, currentUrl).toString();
        } catch {
          throw new Error(`invalid redirect Location: ${location.slice(0, 80)}`);
        }
        if (!isAllowedHttpsUrl(nextUrl)) {
          throw new Error(`disallowed redirect target: ${nextUrl.slice(0, 80)}`);
        }
        currentUrl = nextUrl;
        break;
      }

      if ((res.status === 429 || res.status >= 500) && attempt < 6) {
        res.body?.cancel().catch(() => {});
        const wait = Math.min(ctx.maxRetryBackoffMs, ctx.retryBaseMs * 2 ** (attempt - 1));
        if (res.status === 429) {
          ctx.pacer.pauseHost(host, wait);
        }
        ctx.warn(`\nHTTP ${res.status} — retry ${attempt} after ${wait}ms (${currentUrl.slice(0, 80)})`);
        await ctx.sleep(wait);
        continue;
      }

      if (res.status === 429) {
        // 속도 제한이 풀릴 때까지 잠시 대기 후 결과 반환
        ctx.pacer.pauseHost(host, ctx.post429SleepMs);
        await ctx.sleep(ctx.post429SleepMs);
      }
      return res;
    }
  }

  throw new Error(`too many redirects (>${ctx.maxRedirectHops}) for ${url.slice(0, 80)}`);
}

/**
 * Reads a response body while enforcing `maxBytes` during streaming.
 * Rejects early on oversized `Content-Length` and cancels the stream as soon
 * as cumulative bytes exceed `maxBytes`.
 */
export async function readResponseBytesWithLimit(
  res: Response,
  maxBytes: number = MAX_DOWNLOAD_BYTES,
): Promise<Buffer> {
  const contentLengthHeader = res.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      res.body?.cancel().catch(() => {});
      throw new Error(`too large (${declared}B)`);
    }
  }

  if (!res.body) {
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > maxBytes) {
      throw new Error(`too large (${buf.length}B)`);
    }
    return buf;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(`too large (>${maxBytes}B)`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, totalBytes);
}

export function stripHtml(s: string): string {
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

export function extractKeywordPhrases(headline: string, summary: string): string[] {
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
export function isRelevantCaption(caption: string, headline: string): boolean {
  const cap = caption.trim();
  if (cap.length < 10) return !/^[A-Za-z0-9._-]+\.(jpe?g|png)$/i.test(cap);
  const letters = cap.match(/[\p{L}]/gu) ?? [];
  const latin = cap.match(/[A-Za-z]/g) ?? [];
  if (letters.length > 0 && latin.length / letters.length < 0.5) return true; // 비영어 캡션은 통과
  const headTokens = tokensOf(headline);
  const capTokens = tokensOf(cap);
  return [...headTokens].some((t) => capTokens.has(t));
}

export function searchCommons(
  phrase: string,
  ctx: CollectorContext = defaultContext,
): Promise<CommonsCandidate[]> {
  const cached = ctx.commonsCache.get(phrase);
  if (cached) return cached;

  const pending = (async (): Promise<CommonsCandidate[]> => {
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
    const url = `https://commons.wikimedia.org/w/api.php?${params}`;
    let res: Response;
    try {
      res = await fetchRetry(url, ctx);
    } catch {
      ctx.commonsCache.delete(phrase);
      return [];
    }
    if (!res.ok) {
      if (res.status === 429 || res.status >= 500) {
        ctx.commonsCache.delete(phrase);
      }
      return [];
    }
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      ctx.commonsCache.delete(phrase);
      return [];
    }
    // 검색 백엔드 과부하(cirrussearch-too-busy)는 빈 결과로 떨어지지 않게 재시도
    for (let attempt = 1; json?.error?.code === 'cirrussearch-too-busy-error' && attempt <= 6; attempt += 1) {
      const wait = ctx.cirrusBackoffBaseMs * attempt;
      ctx.pacer.pauseHost('commons.wikimedia.org', wait);
      await ctx.sleep(wait);
      try {
        res = await fetchRetry(url, ctx);
      } catch {
        ctx.commonsCache.delete(phrase);
        return [];
      }
      if (!res.ok) {
        if (res.status === 429 || res.status >= 500) {
          ctx.commonsCache.delete(phrase);
        }
        return [];
      }
      try {
        json = await res.json();
      } catch {
        ctx.commonsCache.delete(phrase);
        return [];
      }
    }
    if (json?.error?.code === 'cirrussearch-too-busy-error') {
      ctx.commonsCache.delete(phrase);
      return [];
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
    return out.sort((a, b) => b.width - a.width);
  })();

  ctx.commonsCache.set(phrase, pending);
  return pending;
}

/** 핵심어를 Wikipedia 문서 제목으로 보고 대표 이미지(File:)를 찾아 라이선스를 검증한다. */
export function searchWikipedia(
  phrase: string,
  ctx: CollectorContext = defaultContext,
): Promise<CommonsCandidate | null> {
  const cached = ctx.wikipediaCache.get(phrase);
  if (cached) return cached;

  const pending = (async (): Promise<CommonsCandidate | null> => {
    let result: CommonsCandidate | null = null;
    let transientError = false;
    try {
      const restUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(phrase.replace(/\s+/g, '_'))}`;
      const res = await fetchRetry(restUrl, ctx);
      if (res.status === 429 || res.status >= 500) {
        transientError = true;
      } else if (res.ok) {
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
          const infoRes = await fetchRetry(`https://commons.wikimedia.org/w/api.php?${params}`, ctx);
          if (infoRes.status === 429 || infoRes.status >= 500) {
            transientError = true;
          } else if (infoRes.ok) {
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
      transientError = true;
      result = null;
    }
    if (transientError) {
      ctx.wikipediaCache.delete(phrase);
    }
    return result;
  })();

  ctx.wikipediaCache.set(phrase, pending);
  return pending;
}

/** 허용 호스트의 http URL을 https로 올린다. */
export function upgradeHttp(raw: string): string {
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

export async function searchNasa(
  query: string,
  ctx: CollectorContext = defaultContext,
): Promise<CommonsCandidate | null> {
  let res: Response;
  try {
    res = await fetchRetry(
      `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image&page_size=5`,
      ctx,
    );
  } catch {
    return null;
  }
  if (!res.ok) return null;
  let json: any;
  try {
    json = await res.json();
  } catch {
    return null;
  }
  const items: any[] = json?.collection?.items ?? [];
  for (const item of items) {
    const href = item?.href;
    const nasaId = item?.data?.[0]?.nasa_id;
    if (typeof href !== 'string' || !href || !nasaId) continue;
    const safeHref = upgradeHttp(href);
    if (!isAllowedHttpsUrl(safeHref)) continue;
    let colRes: Response;
    try {
      colRes = await fetchRetry(safeHref, ctx);
    } catch {
      continue;
    }
    if (!colRes.ok) continue;
    let rawLinks: unknown;
    try {
      rawLinks = await colRes.json();
    } catch {
      continue;
    }
    if (!Array.isArray(rawLinks)) continue;
    const links = rawLinks.filter((u): u is string => typeof u === 'string');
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

/** Atomically writes JSON to `filePath` via a sibling temporary file and rename. */
export function writeJsonAtomic(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  writeFileSync(tmpPath, `${JSON.stringify(data, null, 2)}\n`);
  renameSync(tmpPath, filePath);
}

export type SharpFactory = typeof import('sharp').default;

export interface CollectImagesOptions {
  weeks: WeekEntry[];
  weeksPath: string;
  imagesDir: string;
  year: number;
  weekFrom?: number;
  weekTo?: number;
  force?: boolean;
  concurrency?: number;
  checkpointBatchSize?: number;
  sharp: SharpFactory;
  ctx?: CollectorContext;
  signal?: AbortSignal;
  log?: (msg: string) => void;
}

export interface CollectImagesResult {
  attached: number;
  attempted: number;
  checkpointsWritten: number;
  aborted: boolean;
}

async function selectAndReserveCandidate(
  issue: IssueItem,
  ctx: CollectorContext,
): Promise<CommonsCandidate | null> {
  const phrases = extractKeywordPhrases(issue.headline, issue.summary);

  for (const phrase of phrases.slice(0, 3)) {
    const candidate = await searchWikipedia(phrase, ctx);
    if (
      candidate &&
      isRelevantCaption(candidate.caption, issue.headline) &&
      ctx.usedSourceUrls.tryReserve(candidate.sourceUrl)
    ) {
      return candidate;
    }
  }

  for (const phrase of phrases.slice(0, 2)) {
    const results = await searchCommons(phrase, ctx);
    for (const r of results) {
      if (isRelevantCaption(r.caption, issue.headline) && ctx.usedSourceUrls.tryReserve(r.sourceUrl)) {
        return r;
      }
    }
  }

  if (issue.category === 'tech' || issue.category === 'climate') {
    const candidate = await searchNasa(phrases[0] ?? issue.headline, ctx);
    if (
      candidate &&
      isRelevantCaption(candidate.caption, issue.headline) &&
      ctx.usedSourceUrls.tryReserve(candidate.sourceUrl)
    ) {
      return candidate;
    }
  }

  return null;
}

export async function collectImages(options: CollectImagesOptions): Promise<CollectImagesResult> {
  const {
    weeks,
    weeksPath,
    imagesDir,
    year,
    weekFrom = 1,
    weekTo = Number.MAX_SAFE_INTEGER,
    force = false,
    concurrency = DEFAULT_CONCURRENCY,
    checkpointBatchSize = DEFAULT_CHECKPOINT_BATCH_SIZE,
    sharp,
    signal,
    log = (msg) => console.log(msg),
  } = options;

  mkdirSync(imagesDir, { recursive: true });

  // 이미 다른 이슈에 붙은 사진(sourceUrl)은 다시 쓰지 않는다 — 사진 중복 방지
  const initialUrls: string[] = [];
  for (const w of weeks) {
    for (const i of w.issues ?? []) {
      if (i.image?.sourceUrl) initialUrls.push(i.image.sourceUrl);
    }
  }
  const ctx = options.ctx ?? createCollectorContext({ usedSourceUrls: new SourceUrlRegistry(initialUrls) });
  if (options.ctx) {
    for (const u of initialUrls) {
      ctx.usedSourceUrls.tryReserve(u);
    }
  }

  const targets: IssueItem[] = [];
  for (const weekEntry of weeks) {
    if (weekEntry.week < weekFrom || weekEntry.week > weekTo) continue;
    for (const issue of weekEntry.issues) {
      if (!isValidIssueId(issue.id)) {
        log(`skip(invalid id) ${String(issue.id)}`);
        continue;
      }
      if (issue.id.includes('-slot-')) continue;
      if (issue.image && !force) continue;
      targets.push(issue);
    }
  }

  let attached = 0;
  let attempted = 0;
  let dirtyCount = 0;
  let checkpointsWritten = 0;
  let aborted = Boolean(signal?.aborted);

  const flushCheckpoint = () => {
    if (dirtyCount === 0) return;
    writeJsonAtomic(weeksPath, weeks);
    dirtyCount = 0;
    checkpointsWritten += 1;
  };

  const onAbort = () => {
    aborted = true;
    flushCheckpoint();
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  let cursor = 0;
  const workerCount = Math.max(1, Math.min(concurrency, targets.length));

  const processIssue = async (issue: IssueItem) => {
    if (aborted) return;
    attempted += 1;

    let candidate: CommonsCandidate | null;
    try {
      candidate = await selectAndReserveCandidate(issue, ctx);
    } catch (err) {
      log(`skip(error) ${issue.id}: ${err instanceof Error ? err.message : err}`);
      return;
    }
    if (!candidate) {
      log(`skip(no image) ${issue.id} "${issue.headline.slice(0, 50)}"`);
      return;
    }

    if (aborted) {
      ctx.usedSourceUrls.release(candidate.sourceUrl);
      return;
    }

    try {
      if (!isAllowedHttpsUrl(candidate.thumbUrl)) {
        throw new Error(`disallowed thumbUrl: ${candidate.thumbUrl.slice(0, 80)}`);
      }
      if (candidate.sourceUrl && !isAllowedHttpsUrl(candidate.sourceUrl)) {
        throw new Error(`disallowed sourceUrl: ${candidate.sourceUrl.slice(0, 80)}`);
      }
      const res = await fetchRetry(candidate.thumbUrl, ctx);
      if (!res.ok) throw new Error(`download HTTP ${res.status}`);
      const contentType = res.headers.get('content-type') ?? '';
      if (contentType && !contentType.startsWith('image/')) {
        res.body?.cancel().catch(() => {});
        throw new Error(`unexpected content-type: ${contentType}`);
      }
      const buf = await readResponseBytesWithLimit(res, MAX_DOWNLOAD_BYTES);
      if (buf.length < MIN_DOWNLOAD_BYTES) throw new Error(`too small (${buf.length}B)`);

      const [webp, blurBuf, ...variantBufs] = await Promise.all([
        sharp(buf)
          .resize({ width: IMAGE_FULL_WIDTH, withoutEnlargement: true })
          .webp({ quality: 74 })
          .toBuffer(),
        sharp(buf)
          .resize({ width: 24, height: 24, fit: 'cover' })
          .jpeg({ quality: 35 })
          .toBuffer(),
        ...IMAGE_VARIANT_WIDTHS.map((width) =>
          sharp(buf)
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: 74 })
            .toBuffer(),
        ),
      ]);

      if (aborted) {
        ctx.usedSourceUrls.release(candidate.sourceUrl);
        return;
      }

      const fileName = `${issue.id}.webp`;
      const outputPath = resolveSafeImageOutputPath(imagesDir, issue.id);
      const variantOutputs = IMAGE_VARIANT_WIDTHS.map((width, idx) => ({
        path: resolveSafeImageOutputPath(imagesDir, `${issue.id}-${width}w`),
        buf: variantBufs[idx],
      }));
      const caption = candidate.caption || issue.headline;
      const image: IssueImage = {
        src: `/images/${year}/${fileName}`,
        blurDataUrl: `data:image/jpeg;base64,${blurBuf.toString('base64')}`,
        lang: detectContentLang(`${caption} ${issue.headline}`) ?? issue.lang ?? 'en',
        alt: issue.headline,
        caption,
        credit: candidate.credit,
        license: candidate.license,
        sourceUrl: candidate.sourceUrl,
      };
      // Write file and mutate issue.image synchronously back-to-back so a
      // shutdown flush never leaves an orphaned .webp on disk.
      writeFileSync(outputPath, webp);
      for (const variant of variantOutputs) {
        writeFileSync(variant.path, variant.buf);
      }
      issue.image = image;
      attached += 1;
      dirtyCount += 1;
      log(`ok ${issue.id} <- ${candidate.license} (${Math.round(webp.length / 1024)}KB)`);

      if (dirtyCount >= checkpointBatchSize) {
        flushCheckpoint();
      }
    } catch (err) {
      ctx.usedSourceUrls.release(candidate.sourceUrl);
      log(`skip(error) ${issue.id}: ${err instanceof Error ? err.message : err}`);
    }
  };

  try {
    if (targets.length > 0 && !aborted) {
      const worker = async () => {
        while (!aborted) {
          const idx = cursor++;
          if (idx >= targets.length) break;
          await processIssue(targets[idx]);
        }
      };
      await Promise.all(Array.from({ length: workerCount }, () => worker()));
    }
  } finally {
    signal?.removeEventListener('abort', onAbort);
    flushCheckpoint();
  }

  return { attached, attempted, checkpointsWritten, aborted };
}

async function main() {
  let cli: CliOptions;
  try {
    cli = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  let sharp: SharpFactory;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    console.error('sharp가 설치되어 있지 않습니다. `npm install` 후 다시 실행하세요.');
    process.exit(1);
  }

  const dataDir = join(root, 'src', 'data', String(cli.year));
  const weeksPath = join(dataDir, 'weeks.json');
  if (!existsSync(weeksPath)) {
    console.error(`weeks.json not found: ${weeksPath}`);
    process.exit(1);
  }
  const weeks = JSON.parse(readFileSync(weeksPath, 'utf8')) as WeekEntry[];
  const imagesDir = join(root, 'public', 'images', String(cli.year));

  const abortController = new AbortController();
  const handleSignal = (sig: NodeJS.Signals) => {
    console.warn(`\nReceived ${sig} — flushing checkpoint and exiting...`);
    abortController.abort();
    process.exit(sig === 'SIGINT' ? 130 : 143);
  };
  process.on('SIGINT', handleSignal);
  process.on('SIGTERM', handleSignal);

  try {
    const result = await collectImages({
      weeks,
      weeksPath,
      imagesDir,
      year: cli.year,
      weekFrom: cli.weekFrom,
      weekTo: cli.weekTo,
      force: cli.force,
      concurrency: cli.concurrency,
      sharp,
      signal: abortController.signal,
    });
    const endWeek = cli.weekTo === Number.MAX_SAFE_INTEGER ? weeks.length : cli.weekTo;
    console.log(
      `done: attached ${result.attached}/${result.attempted} issues (weeks ${cli.weekFrom}-${endWeek}, concurrency ${cli.concurrency})`,
    );
  } finally {
    process.off('SIGINT', handleSignal);
    process.off('SIGTERM', handleSignal);
  }
}

function isDirectExecution(): boolean {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(resolve(process.argv[1]));
  } catch {
    return fileURLToPath(import.meta.url) === resolve(process.argv[1]);
  }
}

if (isDirectExecution()) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
