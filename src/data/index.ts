import { CHRONICLE_ASSET_URLS } from 'virtual:chronicle-assets';
import type { IndexManifestItem, YearIndex, YearNavManifest } from '../types/chronicle';
import type { StreamItem } from '../lib/chronicleStream';
import {
  resolveInitialIndexFromNav,
  resolvePrefetchMonth,
  type InitialLocation,
} from '../lib/location';
import { reportClientError } from '../lib/observability';
import yearsRaw from './years.json';

export const YEARS = yearsRaw as YearIndex[];

const NAV_PROMISES = new Map<number, Promise<YearNavManifest>>();
const MONTH_PROMISES = new Map<string, Promise<StreamItem[]>>();
const INDEX_PROMISES = new Map<number, Promise<IndexManifestItem[]>>();
/** 월 청크 캐시 상한: 오래된 월 청크 프로미스(파싱된 JSON)를 LRU로 해제해 메모리 누적 방지 */
export const MAX_CACHED_MONTH_CHUNKS = 8;

function touchMonthPromise(key: string, promise: Promise<StreamItem[]>): void {
  // 재삽입으로 최근 사용 순서 갱신
  MONTH_PROMISES.delete(key);
  MONTH_PROMISES.set(key, promise);
  while (MONTH_PROMISES.size > MAX_CACHED_MONTH_CHUNKS) {
    const oldestKey = MONTH_PROMISES.keys().next().value;
    if (oldestKey === undefined) break;
    MONTH_PROMISES.delete(oldestKey);
  }
}

export function resolveSafeYear(year: number): number {
  return YEARS.some((y) => y.year === year) ? year : YEARS[0].year;
}

async function fetchJson<T>(url: string, label: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load ${label} (${res.status})`);
  }
  return (await res.json()) as T;
}

/**
 * 연도별 경량 네비게이션 매니페스트를 로드한다 (in-flight 프라미스 재사용).
 */
export function loadYearNav(year: number): Promise<YearNavManifest> {
  const safeYear = resolveSafeYear(year);
  const existing = NAV_PROMISES.get(safeYear);
  if (existing) return existing;

  const urls = CHRONICLE_ASSET_URLS[safeYear];
  if (!urls?.nav) {
    return Promise.reject(new Error(`Missing navigation manifest for year ${safeYear}`));
  }

  const promise = fetchJson<YearNavManifest>(urls.nav, `${safeYear} nav manifest`).catch((err) => {
    NAV_PROMISES.delete(safeYear);
    throw err;
  });
  NAV_PROMISES.set(safeYear, promise);
  return promise;
}

/**
 * 특정 연도·월(1..12)의 사전 정렬된 스트림 청크를 로드한다 (in-flight 프라미스 재사용).
 */
export function loadMonthItems(year: number, month: number): Promise<StreamItem[]> {
  const safeYear = resolveSafeYear(year);
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return Promise.resolve([]);
  }
  const key = `${safeYear}-${month}`;
  const existing = MONTH_PROMISES.get(key);
  if (existing) {
    touchMonthPromise(key, existing);
    return existing;
  }

  const url = CHRONICLE_ASSET_URLS[safeYear]?.months?.[month];
  if (!url) {
    return Promise.reject(new Error(`Missing month ${month} chunk for year ${safeYear}`));
  }

  const promise = fetchJson<StreamItem[]>(url, `${safeYear}-${month} month chunk`).catch((err) => {
    MONTH_PROMISES.delete(key);
    throw err;
  });
  touchMonthPromise(key, promise);
  return promise;
}

/**
 * IndexOverlay 오픈 시 전체 연도의 경량 인덱스 매니페스트를 지연 로드한다.
 */
export function loadYearIndex(year: number): Promise<IndexManifestItem[]> {
  const safeYear = resolveSafeYear(year);
  const existing = INDEX_PROMISES.get(safeYear);
  if (existing) return existing;

  const url = CHRONICLE_ASSET_URLS[safeYear]?.index;
  if (!url) {
    return Promise.reject(new Error(`Missing index manifest for year ${safeYear}`));
  }

  const promise = fetchJson<IndexManifestItem[]>(url, `${safeYear} index manifest`).catch((err) => {
    INDEX_PROMISES.delete(safeYear);
    throw err;
  });
  INDEX_PROMISES.set(safeYear, promise);
  return promise;
}

/**
 * React 마운트 전 모듈 부트스트랩 단계에서 nav 매니페스트와 초기 월 청크 요청을 선제 시작한다.
 * 이후 App에서 동일한 loadYearNav / loadMonthItems 호출 시 진행 중인 프라미스를 그대로 재사용한다.
 */
export function prefetchInitialChronicle(loc: InitialLocation): void {
  const safeYear = resolveSafeYear(loc.year);
  const navPromise = loadYearNav(safeYear);
  const targetMonth = resolvePrefetchMonth(loc);

  if (targetMonth !== null) {
    void loadMonthItems(safeYear, targetMonth).catch((err) => {
      reportClientError(`initial month ${targetMonth} prefetch failed`, err);
    });
  }

  void navPromise
    .then((nav) => {
      const resolved = resolveInitialIndexFromNav(nav, loc);
      if (resolved.month !== targetMonth) {
        return loadMonthItems(safeYear, resolved.month);
      }
      return undefined;
    })
    .catch((err) => {
      reportClientError('initial nav prefetch failed', err);
    });
}
