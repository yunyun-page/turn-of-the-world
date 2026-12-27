import { useEffect, useMemo, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { loadMonthItems, loadYearIndex, loadYearNav } from '../data';
import { findAdjacentMonth, findMonthForIndex, type StreamItem } from '../lib/chronicleStream';
import { t } from '../lib/i18n';
import { resolveInitialIndexFromNav, type InitialLocation } from '../lib/location';
import { reportClientError, retryAsync } from '../lib/observability';
import type { IndexManifestItem, MonthMeta, YearNavManifest } from '../types/chronicle';

const EDGE_PREFETCH_RADIUS = 4;
const PREFETCH_RETRY_DELAY_MS = 1200;

interface YearMonthsState {
  year: number;
  months: Partial<Record<number, StreamItem[]>>;
}

interface YearIndexState {
  year: number;
  items: IndexManifestItem[];
}

export interface ChronicleDataOptions {
  year: number;
  pendingLocRef: MutableRefObject<InitialLocation | null>;
  hasNavigatedRef: MutableRefObject<boolean>;
  /** 인덱스 매니페스트 로드 필요 여부 (IndexOverlay 오픈 또는 카테고리 필터 활성) */
  indexRequested: boolean;
  announce: (message: string, options?: { debounceMs?: number }) => void;
  formatAnnouncement: (item: StreamItem, index: number, totalCount: number) => string;
}

export interface ChronicleData {
  activeIndex: number;
  setActiveIndex: Dispatch<SetStateAction<number>>;
  nav: YearNavManifest | null;
  months: MonthMeta[];
  totalCount: number;
  loadedMonths: Partial<Record<number, StreamItem[]>>;
  indexItems: IndexManifestItem[];
  indexLoading: boolean;
  indexError: string | null;
  loadError: string | null;
  safeIndex: number;
  activeMonth: number;
  activeMonthMeta: MonthMeta | undefined;
  monthAccent: string;
  itemsByIndex: Map<number, StreamItem>;
  activeMonthItems: StreamItem[] | undefined;
  activeItem: StreamItem | undefined;
}

/**
 * 연도별 연대기 데이터(네비게이션 매니페스트·월 청크·인덱스 매니페스트) 로딩과
 * 스트림 위치(`activeIndex`)를 관리하는 데이터 훅.
 * - 초기 진입 시 nav + 활성 월 청크를 원자적으로 로드
 * - 이동 시 경계 4건 이내 인접 월 백그라운드 프리페치(실패 시 1회 재시도 + 관측 로그)
 * - 월 청크 메모리 상한(LRU) 유지, IndexOverlay 오픈 시에만 인덱스 온디맨드 로드
 */
export function useChronicleData({
  year,
  pendingLocRef,
  hasNavigatedRef,
  indexRequested,
  announce,
  formatAnnouncement,
}: ChronicleDataOptions): ChronicleData {
  const [navState, setNavState] = useState<{ year: number; data: YearNavManifest } | null>(null);
  const [monthsState, setMonthsState] = useState<YearMonthsState>(() => ({ year, months: {} }));
  const [indexState, setIndexState] = useState<YearIndexState | null>(null);
  const [indexLoading, setIndexLoading] = useState(false);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // ---- 연도별 네비게이션 매니페스트 + 초기 활성 월 청크 원자적 로드 ----
  useEffect(() => {
    let active = true;
    setLoadError(null);
    setIndexError(null);
    announce(t('status.announceLoading', { year }));

    loadYearNav(year)
      .then(async (navData) => {
        if (!active) return;
        const loc = pendingLocRef.current ?? {
          year,
          month: null,
          seqInMonth: null,
          legacyWeek: null,
        };
        pendingLocRef.current = null;
        const resolved = resolveInitialIndexFromNav(navData, loc);

        const initialItems =
          navData.totalCount > 0 ? await loadMonthItems(year, resolved.month) : [];
        if (!active) return;

        setNavState({ year, data: navData });
        setActiveIndex(resolved.index);
        setMonthsState((prev) => {
          const base = prev.year === year ? prev.months : {};
          return {
            year,
            months: {
              ...base,
              [resolved.month]: initialItems,
            },
          };
        });

        const announcedItem = initialItems.find((it) => it.index === resolved.index);
        if (announcedItem) {
          announce(
            t('status.announceLoaded', {
              year,
              detail: formatAnnouncement(announcedItem, resolved.index, navData.totalCount),
            }),
          );
        }
      })
      .catch((err) => {
        if (!active) return;
        const message = err instanceof Error ? err.message : t('status.loadErrorDefault');
        setLoadError(message);
        announce(t('status.announceLoadFailed', { message }));
      });

    return () => {
      active = false;
    };
  }, [year, announce, pendingLocRef, formatAnnouncement]);

  const nav = navState?.year === year ? navState.data : null;
  const loadedMonths = useMemo(
    () => (monthsState.year === year ? monthsState.months : {}),
    [monthsState, year],
  );
  const indexItems = indexState?.year === year ? indexState.items : [];

  const months = nav?.months ?? [];
  const totalCount = nav?.totalCount ?? 0;
  const safeIndex = totalCount > 0 ? Math.min(totalCount - 1, Math.max(0, activeIndex)) : 0;
  const activeMonth = nav ? findMonthForIndex(nav, safeIndex) : 1;
  const activeMonthMeta = months[activeMonth - 1];
  const monthAccent = activeMonthMeta?.accentColor ?? '#e8e3d8';

  const itemsByIndex = useMemo(() => {
    const map = new Map<number, StreamItem>();
    for (const chunk of Object.values(loadedMonths)) {
      if (!chunk) continue;
      for (const item of chunk) {
        map.set(item.index, item);
      }
    }
    return map;
  }, [loadedMonths]);

  const activeMonthItems = loadedMonths[activeMonth];
  const activeItem = itemsByIndex.get(safeIndex);

  // ---- 활성 월 온디맨드 로드 + 경계 4건 이내 인접 월 백그라운드 프리페치 ----
  useEffect(() => {
    if (!nav || totalCount === 0) return;
    let active = true;

    const loadAndStoreMonth = async (targetMonth: number, isBlocking: boolean) => {
      try {
        const monthItems = isBlocking
          ? await loadMonthItems(year, targetMonth)
          : await retryAsync(() => loadMonthItems(year, targetMonth), {
              retries: 1,
              delayMs: PREFETCH_RETRY_DELAY_MS,
            });
        if (!active) return;
        setMonthsState((prev) => {
          if (prev.year !== year) return prev;
          if (prev.months[targetMonth] !== undefined) return prev;
          return {
            year,
            months: {
              ...prev.months,
              [targetMonth]: monthItems,
            },
          };
        });
      } catch (err) {
        if (!active) return;
        const message = err instanceof Error ? err.message : t('status.loadErrorDefault');
        if (isBlocking) {
          setLoadError(message);
          return;
        }
        // 비차단 프리페치 실패: 사용자 흐름은 유지하되 관측성 로그(재시도 1회 후)
        reportClientError(`prefetch month ${targetMonth} failed`, err);
      }
    };

    const ensureMonthLoaded = (targetMonth: number, isBlocking: boolean) => {
      if (loadedMonths[targetMonth] !== undefined) return;
      void loadAndStoreMonth(targetMonth, isBlocking);
    };

    ensureMonthLoaded(activeMonth, true);

    // 콜드 스타트 시에는 목표 월만 가져오고, 사용자 이동 이후 월 경계 4건 이내에서 인접 월을 프리페치한다.
    if (hasNavigatedRef.current) {
      const monthStart = nav.monthStartIndices[activeMonth - 1] ?? -1;
      const monthCount = nav.monthCounts[activeMonth - 1] ?? 0;
      if (monthStart >= 0 && monthCount > 0) {
        const distFromStart = safeIndex - monthStart;
        const distFromEnd = monthStart + monthCount - 1 - safeIndex;
        if (distFromStart <= EDGE_PREFETCH_RADIUS) {
          const prevMonth = findAdjacentMonth(nav, activeMonth, -1);
          if (prevMonth && prevMonth !== activeMonth) {
            ensureMonthLoaded(prevMonth, false);
          }
        }
        if (distFromEnd <= EDGE_PREFETCH_RADIUS) {
          const nextMonth = findAdjacentMonth(nav, activeMonth, 1);
          if (nextMonth && nextMonth !== activeMonth) {
            ensureMonthLoaded(nextMonth, false);
          }
        }
      }
    }

    return () => {
      active = false;
    };
  }, [year, nav, totalCount, safeIndex, activeMonth, loadedMonths, hasNavigatedRef]);

  // ---- 월 청크 메모리 상한: 활성 월 기준 순환거리 4개월 초과분은 해제(재방문 시 재로드) ----
  useEffect(() => {
    const keys = Object.keys(loadedMonths).map(Number);
    if (keys.length <= 9) return;
    const keep = new Set<number>();
    for (const m of keys) {
      const raw = Math.abs(m - activeMonth);
      const dist = Math.min(raw, 12 - raw);
      if (dist <= 4) keep.add(m);
    }
    if (keep.size === keys.length) return;
    setMonthsState((prev) => {
      if (prev.year !== year) return prev;
      const next: Partial<Record<number, StreamItem[]>> = {};
      for (const m of keep) {
        const chunk = prev.months[m];
        if (chunk) next[m] = chunk;
      }
      return { year, months: next };
    });
  }, [loadedMonths, activeMonth, year]);

  // ---- IndexOverlay 오픈 또는 카테고리 필터 활성 시에만 경량 인덱스 매니페스트 온디맨드 로드 ----
  useEffect(() => {
    if (!indexRequested) return;
    if (indexState?.year === year) return;
    let active = true;
    setIndexLoading(true);
    setIndexError(null);

    loadYearIndex(year)
      .then((items) => {
        if (!active) return;
        setIndexState({ year, items });
        setIndexLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setIndexError(err instanceof Error ? err.message : t('status.indexLoadErrorDefault'));
        setIndexLoading(false);
      });

    return () => {
      active = false;
    };
  }, [indexRequested, year, indexState]);

  return {
    activeIndex,
    setActiveIndex,
    nav,
    months,
    totalCount,
    loadedMonths,
    indexItems,
    indexLoading,
    indexError,
    loadError,
    safeIndex,
    activeMonth,
    activeMonthMeta,
    monthAccent,
    itemsByIndex,
    activeMonthItems,
    activeItem,
  };
}
