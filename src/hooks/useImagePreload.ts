import { useEffect } from 'react';
import type { StreamItem } from '../lib/chronicleStream';
import { buildHeroSrcSet, HERO_IMAGE_SIZES } from '../lib/responsiveImage';

export const MAX_PRELOADED = 250;
export const DEFAULT_PRELOAD_RADIUS = 2;
export const DEFAULT_MAX_CONCURRENCY = 2;
export const DEFAULT_SETTLE_DEBOUNCE_MS = 120;
export const DEFAULT_FALLBACK_TIMEOUT_MS = 4000;

export interface NetworkConnectionLike {
  saveData?: boolean;
  effectiveType?: string;
}

export interface PreloadImageLike {
  src: string;
  srcset?: string;
  sizes?: string;
  onload: (() => void) | null;
  onerror: (() => void) | null;
}

export interface PreloadCache {
  has: (src: string) => boolean;
  add: (src: string) => void;
  size: () => number;
  values: () => string[];
  clear: () => void;
}

export interface UseImagePreloadOptions {
  heroReady?: boolean;
  radius?: number;
  maxConcurrency?: number;
  settleDebounceMs?: number;
  fallbackTimeoutMs?: number;
}

export interface PreloadSchedulerDeps {
  cache?: PreloadCache;
  inFlight?: Set<string>;
  connection?: NetworkConnectionLike | null;
  createImage?: () => PreloadImageLike;
  scheduleIdle?: (cb: () => void) => () => void;
  setTimer?: (cb: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimer?: (id: ReturnType<typeof setTimeout>) => void;
}

export function createPreloadCache(maxSize = MAX_PRELOADED): PreloadCache {
  const entries = new Set<string>();
  return {
    has: (src: string) => entries.has(src),
    add: (src: string) => {
      if (entries.has(src)) return;
      if (entries.size >= maxSize) {
        const oldest = entries.values().next().value;
        if (oldest !== undefined) {
          entries.delete(oldest);
        }
      }
      entries.add(src);
    },
    size: () => entries.size,
    values: () => Array.from(entries),
    clear: () => entries.clear(),
  };
}

const defaultPreloadCache = createPreloadCache(MAX_PRELOADED);
const defaultInFlight = new Set<string>();

/**
 * navigator.connection 정보에 따라 프리로드 반경을 조정한다.
 * - saveData 또는 slow-2g / 2g: 오프스크린 프리로드 비활성화 (0)
 * - 3g: 최대 ±1로 축소
 * - 그 외 / 미지원 브라우저: 요청 반경 유지
 */
export function resolveEffectiveRadius(
  requestedRadius: number,
  connection?: NetworkConnectionLike | null,
): number {
  if (requestedRadius <= 0) return 0;
  const conn =
    connection !== undefined
      ? connection
      : typeof navigator !== 'undefined'
        ? ((navigator as Navigator & { connection?: NetworkConnectionLike }).connection ?? null)
        : null;
  if (!conn) return requestedRadius;
  if (conn.saveData) return 0;
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') return 0;
  if (conn.effectiveType === '3g') return Math.min(requestedRadius, 1);
  return requestedRadius;
}

/**
 * 현재 사건(offset 0)을 제외하고 거리순(+1, -1, +2, -2, ...)으로 중복 없는 프리로드 후보 URL 목록을 만든다.
 */
export function getPreloadCandidates(
  items: StreamItem[],
  activeIndex: number,
  radius: number,
): string[] {
  const len = items.length;
  if (len <= 1 || radius <= 0) return [];

  const activeSrc = items[((activeIndex % len) + len) % len]?.issue.image?.src;
  const seen = new Set<string>();
  if (activeSrc) seen.add(activeSrc);

  const candidates: string[] = [];
  const maxDistance = Math.min(radius, len - 1);

  for (let dist = 1; dist <= maxDistance; dist += 1) {
    for (const offset of [dist, -dist]) {
      const idx = (((activeIndex + offset) % len) + len) % len;
      if (idx === (((activeIndex % len) + len) % len)) continue;
      const src = items[idx]?.issue.image?.src;
      if (!src || seen.has(src)) continue;
      seen.add(src);
      candidates.push(src);
    }
  }

  return candidates;
}

function defaultScheduleIdle(cb: () => void): () => void {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(() => cb(), { timeout: 1000 });
    return () => {
      if (typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(id);
      }
    };
  }
  const timerId = setTimeout(cb, 50);
  return () => clearTimeout(timerId);
}

/**
 * 히어로 준비 상태, 네비게이션 안정화 디바운스, 유휴 시간 스케줄링, 동시 요청 상한(기본 2)을
 * 적용하여 오프스크린 이미지를 순차 프리로드한다. 반환된 cleanup을 호출하면 미시작 큐가 취소된다.
 */
export function schedulePreloadQueue(
  items: StreamItem[],
  activeIndex: number,
  options: UseImagePreloadOptions = {},
  deps: PreloadSchedulerDeps = {},
): () => void {
  const {
    heroReady = true,
    radius = DEFAULT_PRELOAD_RADIUS,
    maxConcurrency = DEFAULT_MAX_CONCURRENCY,
    settleDebounceMs = DEFAULT_SETTLE_DEBOUNCE_MS,
    fallbackTimeoutMs = DEFAULT_FALLBACK_TIMEOUT_MS,
  } = options;

  const effectiveRadius = resolveEffectiveRadius(radius, deps.connection);
  if (items.length <= 1 || effectiveRadius <= 0 || maxConcurrency <= 0) {
    return () => {};
  }

  const cache = deps.cache ?? defaultPreloadCache;
  const inFlight = deps.inFlight ?? defaultInFlight;
  const createImage = deps.createImage ?? (() => new Image());
  const scheduleIdle = deps.scheduleIdle ?? defaultScheduleIdle;
  const setTimer: (cb: () => void, ms: number) => ReturnType<typeof setTimeout> =
    deps.setTimer ??
    ((setTimeout as unknown) as (cb: () => void, ms: number) => ReturnType<typeof setTimeout>);
  const clearTimer: (id: ReturnType<typeof setTimeout>) => void =
    deps.clearTimer ??
    ((clearTimeout as unknown) as (id: ReturnType<typeof setTimeout>) => void);

  const candidates = getPreloadCandidates(items, activeIndex, effectiveRadius).filter(
    (src) => !cache.has(src),
  );
  if (candidates.length === 0) {
    return () => {};
  }

  let cancelled = false;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  let cancelIdle: (() => void) | null = null;
  let cursor = 0;
  let activeCount = 0;

  const pump = () => {
    if (cancelled) return;
    while (!cancelled && activeCount < maxConcurrency && cursor < candidates.length) {
      const src = candidates[cursor];
      cursor += 1;
      if (cache.has(src) || inFlight.has(src)) continue;

      inFlight.add(src);
      activeCount += 1;

      const img = createImage();
      const finish = (succeeded: boolean) => {
        img.onload = null;
        img.onerror = null;
        inFlight.delete(src);
        if (succeeded) {
          cache.add(src);
        }
        activeCount = Math.max(0, activeCount - 1);
        if (!cancelled) {
          pump();
        }
      };

      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      const srcSet = buildHeroSrcSet(src);
      if (srcSet) {
        img.sizes = HERO_IMAGE_SIZES;
        img.srcset = srcSet;
      }
      img.src = src;
    }
  };

  const startIdleQueue = () => {
    if (cancelled) return;
    cancelIdle = scheduleIdle(() => {
      cancelIdle = null;
      pump();
    });
  };

  if (heroReady) {
    debounceTimer = setTimer(() => {
      debounceTimer = null;
      startIdleQueue();
    }, settleDebounceMs);
  } else {
    // 히어로 로드 이벤트가 누락되더라도 영구 정지하지 않도록 상한 폴백 타이머를 둔다.
    fallbackTimer = setTimer(() => {
      fallbackTimer = null;
      startIdleQueue();
    }, fallbackTimeoutMs);
  }

  return () => {
    cancelled = true;
    if (debounceTimer !== null) {
      clearTimer(debounceTimer);
      debounceTimer = null;
    }
    if (fallbackTimer !== null) {
      clearTimer(fallbackTimer);
      fallbackTimer = null;
    }
    if (cancelIdle !== null) {
      cancelIdle();
      cancelIdle = null;
    }
  };
}

/**
 * 히어로 이미지 준비 이후 유휴 시간에 현재 사건 기준 가까운 전후 이미지를 프리로드한다.
 */
export function useImagePreload(
  itemsByIndex: ReadonlyMap<number, StreamItem>,
  totalCount: number,
  activeIndex: number,
  options: UseImagePreloadOptions = {},
) {
  const {
    heroReady = true,
    radius = DEFAULT_PRELOAD_RADIUS,
    maxConcurrency = DEFAULT_MAX_CONCURRENCY,
    settleDebounceMs = DEFAULT_SETTLE_DEBOUNCE_MS,
    fallbackTimeoutMs = DEFAULT_FALLBACK_TIMEOUT_MS,
  } = options;

  useEffect(() => {
    if (totalCount <= 1) return;
    const denseItems: StreamItem[] = [];
    for (let i = 0; i < totalCount; i += 1) {
      const item = itemsByIndex.get(i);
      if (item) {
        denseItems.push(item);
      } else {
        denseItems.push({
          issue: {
            id: `__unloaded-${i}`,
            priority: 'sub',
            category: 'world',
            region: '',
            date: '',
            headline: '',
            summary: '',
            sources: [],
          },
          index: i,
          month: 1,
          week: 1,
        });
      }
    }
    return schedulePreloadQueue(denseItems, activeIndex, {
      heroReady,
      radius,
      maxConcurrency,
      settleDebounceMs,
      fallbackTimeoutMs,
    });
  }, [itemsByIndex, totalCount, activeIndex, heroReady, radius, maxConcurrency, settleDebounceMs, fallbackTimeoutMs]);
}
