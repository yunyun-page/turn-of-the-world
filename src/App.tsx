import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { FocusIssueStage } from './components/FocusIssueStage';
import { IndexOverlay } from './components/IndexOverlay';
import { EmptyState } from './components/EmptyState';
import { OnboardingTour } from './components/OnboardingTour';
import { UpdateBanner } from './components/UpdateBanner';
import { LiveAnnouncer } from './components/LiveAnnouncer';
import { useAppUpdate } from './hooks/useAppUpdate';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useStatusAnnouncement } from './hooks/useStatusAnnouncement';
import { useWeekNavigation } from './hooks/useWeekNavigation';
import { useImagePreload, DEFAULT_PRELOAD_RADIUS } from './hooks/useImagePreload';
import { YEARS, loadMonthItems, loadYearIndex, loadYearNav } from './data';
import {
  findAdjacentMonth,
  findMonthForIndex,
  formatDisplayDate,
  type StreamItem,
} from './lib/chronicleStream';
import {
  parseLocation,
  resolveInitialIndexFromNav,
  type InitialLocation,
} from './lib/location';
import type { IndexManifestItem, YearNavManifest } from './types/chronicle';

const EDGE_PREFETCH_RADIUS = 4;
const SHORTCUTS_PREF_KEY = 'totw-pref:shortcuts-enabled';
const ISSUE_ANNOUNCE_DEBOUNCE_MS = 200;
const AUTO_PLAY_INTERVAL_MS = 4000;

function formatIssueAnnouncement(item: StreamItem, index: number, totalCount: number): string {
  return `${item.month}월, ${formatDisplayDate(item.issue.date)}, ${item.issue.headline}, ${index + 1}/${totalCount}`;
}

function readShortcutsEnabled(): boolean {
  try {
    return window.localStorage.getItem(SHORTCUTS_PREF_KEY) !== 'false';
  } catch {
    return true;
  }
}

interface YearMonthsState {
  year: number;
  months: Partial<Record<number, StreamItem[]>>;
}

interface YearIndexState {
  year: number;
  items: IndexManifestItem[];
}

export default function App() {
  const reduceMotion = useReducedMotion();
  const { status: updateStatus, applyUpdateNow, deferUpdate, dismissUpdated } = useAppUpdate();
  const { message: announcement, announce } = useStatusAnnouncement();
  const [initialLoc, setInitialLoc] = useState<InitialLocation>(() => parseLocation(YEARS));
  const [year, setYear] = useState(initialLoc.year);
  const [navState, setNavState] = useState<{ year: number; data: YearNavManifest } | null>(null);
  const [monthsState, setMonthsState] = useState<YearMonthsState>(() => ({
    year: initialLoc.year,
    months: {},
  }));
  const [indexState, setIndexState] = useState<YearIndexState | null>(null);
  const [indexLoading, setIndexLoading] = useState(false);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [readyIssueId, setReadyIssueId] = useState<string | null>(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [shortcutsEnabled, setShortcutsEnabled] = useState<boolean>(readShortcutsEnabled);
  const hasSyncedInitialUrl = useRef(false);
  const isPopStateRef = useRef(false);
  const hasNavigatedRef = useRef(false);
  const pendingLocRef = useRef<InitialLocation | null>(initialLoc);

  // ---- 앱 업데이트 상태 알림을 공유 LiveAnnouncer로 조율 ----
  useEffect(() => {
    if (updateStatus === 'updating') {
      announce('새 버전 적용 중 · 캐시 정리 후 새로고침합니다');
    } else if (updateStatus === 'updated') {
      announce('최신 버전으로 업데이트되었습니다');
    }
  }, [updateStatus, announce]);

  // ---- 연도별 네비게이션 매니페스트 + 초기 활성 월 청크 원자적 로드 ----
  useEffect(() => {
    let active = true;
    setLoadError(null);
    setIndexError(null);
    announce(`${year}년 연대기 불러오는 중`);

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
            `${year}년 연대기 불러옴. ${formatIssueAnnouncement(announcedItem, resolved.index, navData.totalCount)}`,
          );
        }
      })
      .catch((err) => {
        if (!active) return;
        const message = err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.';
        setLoadError(message);
        announce(`데이터를 불러올 수 없습니다. ${message}`);
      });

    return () => {
      active = false;
    };
  }, [year, announce]);

  const nav = navState?.year === year ? navState.data : null;
  const loadedMonths = useMemo(
    () => (monthsState.year === year ? monthsState.months : {}),
    [monthsState, year],
  );
  const indexItems = indexState?.year === year ? indexState.items : [];

  const months = nav?.months ?? [];
  const totalCount = nav?.totalCount ?? 0;
  const monthStartIndices = nav?.monthStartIndices ?? [];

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
  const activeIssueId = activeItem?.issue.id ?? null;
  const activeIssueIdRef = useRef<string | null>(activeIssueId);
  activeIssueIdRef.current = activeIssueId;
  const isHeroReady = Boolean(activeIssueId && readyIssueId === activeIssueId);

  // ---- 활성 월 온디맨드 로드 + 경계 4건 이내 인접 월 백그라운드 프리페치 ----
  useEffect(() => {
    if (!nav || totalCount === 0) return;
    let active = true;

    const ensureMonthLoaded = (targetMonth: number, isBlocking: boolean) => {
      if (loadedMonths[targetMonth] !== undefined) return;
      loadMonthItems(year, targetMonth)
        .then((monthItems) => {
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
        })
        .catch((err) => {
          if (!active) return;
          const message = err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.';
          if (isBlocking) {
            setLoadError(message);
            return;
          }
          // 비차단 프리페치 실패: 사용자 흐름은 유지하되 관측성 로그
          console.warn(`[totw] prefetch month ${targetMonth} failed: ${message}`);
        });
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
  }, [year, nav, totalCount, safeIndex, activeMonth, loadedMonths]);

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

  // ---- IndexOverlay 오픈 시에만 경량 인덱스 매니페스트 온디맨드 로드 ----
  useEffect(() => {
    if (!indexOpen) return;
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
        setIndexError(err instanceof Error ? err.message : '인덱스를 불러오지 못했습니다.');
        setIndexLoading(false);
      });

    return () => {
      active = false;
    };
  }, [indexOpen, year, indexState]);

  const goToIndex = useCallback(
    (next: number, options?: { immediateAnnounce?: boolean }) => {
      if (totalCount === 0) return;
      hasNavigatedRef.current = true;
      const wrapped = ((next % totalCount) + totalCount) % totalCount;
      setActiveIndex(wrapped);
      setLightboxOpen(false);
      window.scrollTo(0, 0);
      const targetItem = itemsByIndex.get(wrapped);
      if (targetItem) {
        announce(formatIssueAnnouncement(targetItem, wrapped, totalCount), {
          debounceMs: options?.immediateAnnounce ? 0 : ISSUE_ANNOUNCE_DEBOUNCE_MS,
        });
      }
    },
    [totalCount, itemsByIndex, announce],
  );

  const handleSelectMonth = useCallback(
    (monthStartIndex: number) => {
      goToIndex(monthStartIndex, { immediateAnnounce: true });
    },
    [goToIndex],
  );

  const handleStep = useCallback(
    (delta: number) => goToIndex(safeIndex + delta),
    [goToIndex, safeIndex],
  );

  const handleYearChange = useCallback((nextYear: number) => {
    const loc: InitialLocation = { year: nextYear, month: null, seqInMonth: null, legacyWeek: null };
    pendingLocRef.current = loc;
    hasNavigatedRef.current = true;
    setInitialLoc(loc);
    setYear(nextYear);
    setMonthsState({ year: nextYear, months: {} });
    setIndexState(null);
    setAutoPlay(false);
    setLightboxOpen(false);
    setIndexOpen(false);
  }, []);

  const handleToggleAutoPlay = useCallback(() => {
    setAutoPlay((prev) => !prev);
  }, []);

  const scrubToIndex = useCallback(
    (index: number) => {
      goToIndex(index);
    },
    [goToIndex],
  );

  // ---- 자동 재생(슬라이드쇼): 오버레이가 닫혀 있을 때만 4초 간격으로 다음 사건으로 이동 ----
  useEffect(() => {
    if (!autoPlay || totalCount <= 1 || indexOpen || lightboxOpen) return;
    const timer = window.setTimeout(() => {
      goToIndex(safeIndex + 1);
    }, AUTO_PLAY_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [autoPlay, totalCount, indexOpen, lightboxOpen, safeIndex, goToIndex]);

  // ---- 브라우저 뒤로가기/앞으로가기(popstate) 동기화 ----
  useEffect(() => {
    const onPopState = () => {
      const loc = parseLocation(YEARS);
      isPopStateRef.current = true;
      hasNavigatedRef.current = true;
      setInitialLoc(loc);
      setLightboxOpen(false);
      setIndexOpen(false);
      if (loc.year !== year) {
        pendingLocRef.current = loc;
        setYear(loc.year);
      } else if (nav && nav.totalCount > 0) {
        const nextIdx = resolveInitialIndexFromNav(nav, loc).index;
        setActiveIndex(nextIdx);
        const targetItem = itemsByIndex.get(nextIdx);
        if (targetItem) {
          announce(formatIssueAnnouncement(targetItem, nextIdx, nav.totalCount));
        }
      } else {
        pendingLocRef.current = loc;
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [year, nav, itemsByIndex, announce]);

  // ---- URL, canonical, title 동기화 (`/{year}/{MM}/{NN}`) ----
  useEffect(() => {
    if (!activeItem || !activeMonthItems || totalCount === 0) return;
    const monthStr = String(activeItem.month).padStart(2, '0');
    const seqInMonth = Math.max(
      1,
      activeMonthItems.findIndex((it) => it.issue.id === activeItem.issue.id) + 1,
    );
    const path = `/${year}/${monthStr}/${String(seqInMonth).padStart(2, '0')}`;
    document.title = `${activeItem.month}월 · ${formatDisplayDate(activeItem.issue.date)} — TOTW | Turn of the World`;

    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) {
      canonical.href = `https://turn-of-the-world.pages.dev${path}`;
    }

    // 초기 레거시 딥링크에서 history를 덮어쓰기 전에만 replace, 이후 이동은 push
    try {
      if (window.location.pathname !== path) {
        if (!hasSyncedInitialUrl.current || isPopStateRef.current) {
          window.history.replaceState(null, '', path);
        } else {
          window.history.pushState(null, '', path);
        }
      }
      hasSyncedInitialUrl.current = true;
      isPopStateRef.current = false;
    } catch {
      // history API 제한 환경 무시
    }
  }, [year, activeItem, activeMonthItems, totalCount, initialLoc]);

  const openLightbox = useCallback(() => {
    if (activeItem?.issue.image) setLightboxOpen(true);
  }, [activeItem]);

  const shareUrl = useMemo(() => {
    if (!activeItem || !activeMonthItems || totalCount === 0) return null;
    try {
      const monthStr = String(activeItem.month).padStart(2, '0');
      const seqInMonth = Math.max(
        1,
        activeMonthItems.findIndex((it) => it.issue.id === activeItem.issue.id) + 1,
      );
      return `https://turn-of-the-world.pages.dev/${year}/${monthStr}/${String(seqInMonth).padStart(2, '0')}`;
    } catch {
      return null;
    }
  }, [activeItem, activeMonthItems, totalCount, year]);

  // 공유 안내 메시지는 2.5초 후 자동 해제
  useEffect(() => {
    if (!shareMessage) return;
    const timer = window.setTimeout(() => setShareMessage(null), 2500);
    return () => window.clearTimeout(timer);
  }, [shareMessage]);

  const handleShare = useCallback(() => {
    if (!shareUrl) return;
    const title = activeItem
      ? `${activeItem.month}월 · ${formatDisplayDate(activeItem.issue.date)} — TOTW | Turn of the World`
      : 'TOTW — Turn of the World';
    const share = async () => {
      try {
        if (typeof navigator.share === 'function') {
          await navigator.share({ title, url: shareUrl });
          setShareMessage('공유했습니다');
          return;
        }
      } catch (err) {
        // 사용자가 공유 시트를 닫은 경우는 조용히 무시
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
      try {
        await navigator.clipboard.writeText(shareUrl);
        setShareMessage('링크를 복사했습니다');
      } catch {
        setShareMessage('공유 URL: ' + shareUrl);
      }
    };
    void share();
  }, [shareUrl, activeItem]);

  const toggleLightbox = useCallback(() => {
    if (activeItem?.issue.image) setLightboxOpen((v) => !v);
  }, [activeItem]);

  const handleToggleIndex = useCallback(() => {
    setIndexOpen((v) => !v);
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setLightboxOpen(false);
  }, []);

  const closeOverlays = useCallback(() => {
    setIndexOpen(false);
    setLightboxOpen(false);
    setAutoPlay(false);
  }, []);

  const handleToggleShortcuts = useCallback(() => {
    setShortcutsEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SHORTCUTS_PREF_KEY, String(next));
      } catch {
        // localStorage 제한 환경 무시
      }
      return next;
    });
  }, []);

  const handleHeroReady = useCallback((issueId: string) => {
    if (issueId === activeIssueIdRef.current) {
      setReadyIssueId(issueId);
    }
  }, []);

  const handleSelectIndexFromOverlay = useCallback(
    (idx: number) => {
      goToIndex(idx, { immediateAnnounce: true });
      setIndexOpen(false);
    },
    [goToIndex],
  );

  const handleCloseIndex = useCallback(() => {
    setIndexOpen(false);
  }, []);

  // ---- 히어로 준비 이후 유휴 시간 전후 2건 이미지 프리로드 ----
  useImagePreload(itemsByIndex, totalCount, safeIndex, {
    heroReady: isHeroReady,
    radius: DEFAULT_PRELOAD_RADIUS,
  });

  // ---- 휠·키보드·스와이프 통합 ----
  useWeekNavigation({
    activeIndex: safeIndex,
    totalCount,
    month: activeMonth,
    monthStartIndices,
    isOverlayOpen: indexOpen || lightboxOpen || !activeItem,
    isIndexOpen: indexOpen,
    shortcutsEnabled,
    onIndexChange: goToIndex,
    onToggleIndex: handleToggleIndex,
    onToggleLightbox: toggleLightbox,
    onCloseOverlays: closeOverlays,
    onToggleAutoPlay: handleToggleAutoPlay,
  });

  const isReady = Boolean(nav && totalCount > 0 && activeItem);

  return (
    <div
      className="flex min-h-dvh flex-col bg-ink font-sans text-paper"
      aria-busy={(!isReady && !loadError) || undefined}
    >
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-paper focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-paper focus:ring-offset-2 focus:ring-offset-ink"
      >
        본문으로 건너뛰기
      </a>

      <UpdateBanner
        status={updateStatus}
        accentColor={monthAccent}
        onApplyUpdate={applyUpdateNow}
        onDeferUpdate={deferUpdate}
        onDismiss={dismissUpdated}
        reduceMotion={reduceMotion}
      />

      <OnboardingTour />

      <p className="sr-only">
        {shortcutsEnabled
          ? 'TOTW Turn of the World. 좌우 방향키로 이전·다음 사건 이동, 상하 방향키로 월 이동, Home과 End로 처음·마지막 사건 이동, Space로 자동 재생, G로 월별 인덱스, F로 사진 확대를 할 수 있습니다.'
          : 'TOTW Turn of the World. 좌우 방향키로 이전·다음 사건 이동, 상하 방향키로 월 이동, Home과 End로 처음·마지막 사건 이동, Space로 자동 재생을 할 수 있습니다. 단일 키 단축키(G, F)는 꺼져 있습니다.'}
      </p>

      {isReady ? (
        <TopBar
          years={YEARS}
          year={year}
          months={months}
          activeMonth={activeMonth}
          monthStartIndices={monthStartIndices}
          activeIndex={safeIndex}
          totalCount={totalCount}
          onYearChange={handleYearChange}
          onSelectMonth={handleSelectMonth}
          onStep={handleStep}
          indexOpen={indexOpen}
          onToggleIndex={handleToggleIndex}
          shortcutsEnabled={shortcutsEnabled}
          onToggleShortcuts={handleToggleShortcuts}
          reduceMotion={reduceMotion}
          autoPlay={autoPlay}
          onToggleAutoPlay={handleToggleAutoPlay}
          shareUrl={shareUrl}
          onShare={handleShare}
          shareMessage={shareMessage}
          onScrub={scrubToIndex}
        />
      ) : (
        <header className="shrink-0 border-b border-white/10 bg-ink/95 backdrop-blur-md">
          <div className="totw-header-row1 min-h-11 sm:min-h-12 xl:min-h-14" />
          <div className="totw-header-row2 min-h-10 border-t border-white/[0.07] sm:min-h-11 xl:hidden" />
        </header>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col p-2 focus:outline-none sm:p-3"
      >
        <LiveAnnouncer message={announcement} />

        {loadError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <h1 className="font-display text-2xl font-bold">데이터를 불러올 수 없습니다</h1>
            <p className="max-w-md text-sm text-paper-dim">{loadError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-paper px-4 py-2 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              새로고침
            </button>
          </div>
        ) : nav && totalCount === 0 ? (
          <EmptyState year={year} />
        ) : !isReady || !activeItem ? (
          <div className="flex flex-1 items-center justify-center p-4">
            <div className="flex flex-col items-center gap-2 text-paper-dim">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-paper" />
              <span className="font-mono text-xs">{year}년 연대기 불러오는 중…</span>
            </div>
          </div>
        ) : (

          <FocusIssueStage
            issue={activeItem.issue}
            monthLabel={`${activeMonth}월`}
            monthTheme={activeMonthMeta?.themeLine}
            monthAccent={monthAccent}
            lightboxOpen={lightboxOpen}
            onOpenLightbox={openLightbox}
            onCloseLightbox={handleCloseLightbox}
            onHeroReady={handleHeroReady}
            reduceMotion={reduceMotion}
          />
        )}
      </main>

      {isReady && nav && (
        <IndexOverlay
          open={indexOpen}
          items={indexItems}
          loading={indexLoading}
          error={indexError}
          totalCount={totalCount}
          monthCounts={nav.monthCounts}
          months={months}
          activeId={activeItem?.issue.id ?? null}
          activeMonth={activeMonth}
          onSelectIndex={handleSelectIndexFromOverlay}
          onClose={handleCloseIndex}
          reduceMotion={reduceMotion}
        />
      )}
    </div>
  );
}
