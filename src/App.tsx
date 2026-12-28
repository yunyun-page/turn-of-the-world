import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { FocusIssueStage } from './components/FocusIssueStage';
import { IndexOverlay } from './components/IndexOverlay';
import { EmptyState, FilterEmptyState } from './components/EmptyState';
import { OnboardingTour } from './components/OnboardingTour';
import { UpdateBanner } from './components/UpdateBanner';
import { LiveAnnouncer } from './components/LiveAnnouncer';
import { YearIntro } from './components/YearIntro';
import { useAppUpdate } from './hooks/useAppUpdate';
import { useAutoPlay } from './hooks/useAutoPlay';
import { useChronicleData } from './hooks/useChronicleData';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useShare } from './hooks/useShare';
import { useStatusAnnouncement } from './hooks/useStatusAnnouncement';
import { useUrlSync } from './hooks/useUrlSync';
import { useWeekNavigation } from './hooks/useWeekNavigation';
import { useImagePreload, DEFAULT_PRELOAD_RADIUS } from './hooks/useImagePreload';
import { YEARS } from './data';
import { CATEGORY_META } from './lib/category';
import { formatDisplayDate, type StreamItem } from './lib/chronicleStream';
import { t } from './lib/i18n';
import {
  parseCategoryFilter,
  parseLocation,
  resolveInitialIndexFromNav,
  type InitialLocation,
} from './lib/location';
import {
  buildViewManifest,
  filterIndicesByCategory,
  findNearestFilteredIndex,
} from './lib/streamFilter';
import type { CategoryId } from './types/chronicle';

const SHORTCUTS_PREF_KEY = 'totw-pref:shortcuts-enabled';
const ISSUE_ANNOUNCE_DEBOUNCE_MS = 200;
const EMPTY_INDICES: number[] = [];

function formatIssueAnnouncement(item: StreamItem, index: number, totalCount: number): string {
  return t('status.announceAnnouncement', {
    month: item.month,
    date: formatDisplayDate(item.issue.date),
    headline: item.issue.headline,
    position: index + 1,
    total: totalCount,
  });
}

function readShortcutsEnabled(): boolean {
  try {
    return window.localStorage.getItem(SHORTCUTS_PREF_KEY) !== 'false';
  } catch {
    return true;
  }
}

export default function App() {
  const reduceMotion = useReducedMotion();
  const { status: updateStatus, applyUpdateNow, deferUpdate, dismissUpdated } = useAppUpdate();
  const { message: announcement, announce } = useStatusAnnouncement();
  const [initialLoc, setInitialLoc] = useState<InitialLocation>(() => parseLocation(YEARS));
  const [year, setYear] = useState(initialLoc.year);
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | null>(() =>
    parseCategoryFilter(),
  );
  const [readyIssueId, setReadyIssueId] = useState<string | null>(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [shortcutsEnabled, setShortcutsEnabled] = useState<boolean>(readShortcutsEnabled);
  const hasSyncedInitialUrl = useRef(false);
  const isPopStateRef = useRef(false);
  const hasNavigatedRef = useRef(false);
  const pendingLocRef = useRef<InitialLocation | null>(initialLoc);

  const {
    setActiveIndex,
    nav,
    months,
    totalCount,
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
  } = useChronicleData({
    year,
    pendingLocRef,
    hasNavigatedRef,
    indexRequested: indexOpen || categoryFilter !== null,
    announce,
    formatAnnouncement: formatIssueAnnouncement,
  });

  // ---- 카테고리 필터 뷰: 인덱스 매니페스트 로드 후 필터된 스트림 뷰 구성 ----
  const filterLoading =
    categoryFilter !== null && totalCount > 0 && indexItems.length === 0 && !indexError;
  const filteredIndices = useMemo<number[] | null>(() => {
    if (!categoryFilter || filterLoading || indexItems.length === 0) return null;
    return filterIndicesByCategory(indexItems, categoryFilter);
  }, [categoryFilter, filterLoading, indexItems]);

  const totalWeeks = YEARS.find((y) => y.year === year)?.weeks ?? 53;
  const viewManifest = useMemo(
    () => (nav ? buildViewManifest(nav, indexItems, filteredIndices, totalWeeks) : null),
    [nav, indexItems, filteredIndices, totalWeeks],
  );
  const viewTotalCount = viewManifest?.totalCount ?? 0;
  const viewMonthStartIndices = viewManifest?.monthStartIndices ?? EMPTY_INDICES;
  const viewMonthCounts = viewManifest?.monthCounts ?? EMPTY_INDICES;
  const viewWeekStartIndices = viewManifest?.weekStartIndices ?? EMPTY_INDICES;

  const filterEmpty = filteredIndices !== null && filteredIndices.length === 0;
  const filterSyncing = Boolean(
    filteredIndices && filteredIndices.length > 0 && !filteredIndices.includes(safeIndex),
  );

  // 뷰 공간 위치: 필터가 없으면 실제 인덱스와 동일, 필터 적용 시 압축된 위치로 매핑
  const viewIndex = useMemo(() => {
    if (!filteredIndices || filteredIndices.length === 0) return safeIndex;
    const pos = filteredIndices.indexOf(safeIndex);
    if (pos >= 0) return pos;
    const nearest = findNearestFilteredIndex(filteredIndices, safeIndex);
    const nearestPos = nearest >= 0 ? filteredIndices.indexOf(nearest) : 0;
    return Math.max(0, nearestPos);
  }, [filteredIndices, safeIndex]);

  // 인덱스 매니페스트 로드 실패 시 필터를 해제해 전체 스트림으로 폴백
  useEffect(() => {
    if (categoryFilter !== null && indexError) {
      setCategoryFilter(null);
      announce(t('status.filterCleared'));
    }
  }, [categoryFilter, indexError, announce]);

  // 필터 적용 직후 현재 사건이 필터 밖이면 가장 가까운 매치로 이동
  useEffect(() => {
    if (!filteredIndices || filteredIndices.length === 0) return;
    if (filteredIndices.includes(safeIndex)) return;
    const nearest = findNearestFilteredIndex(filteredIndices, safeIndex);
    if (nearest >= 0 && nearest !== safeIndex) {
      setActiveIndex(nearest);
    }
  }, [filteredIndices, safeIndex, setActiveIndex]);

  // 필터 로딩/전환/동기화 중에는 이전 사건이 잠시 노출되지 않도록 스테이지·공유·URL 동기화를 보류
  // (URL은 필터 적용과 위치 보정이 끝난 뒤 한 번만 갱신해 히스토리 중복 엔트리를 막는다)
  const stageItem = filterLoading || filterSyncing || filterEmpty ? undefined : activeItem;
  const activeIssueId = stageItem?.issue.id ?? null;
  const activeIssueIdRef = useRef<string | null>(activeIssueId);
  activeIssueIdRef.current = activeIssueId;
  const isHeroReady = Boolean(activeIssueId && readyIssueId === activeIssueId);

  // ---- 앱 업데이트 상태 알림을 공유 LiveAnnouncer로 조율 ----
  useEffect(() => {
    if (updateStatus === 'updating') {
      announce(t('status.announceUpdateApplying'));
    } else if (updateStatus === 'updated') {
      announce(t('status.announceUpdated'));
    }
  }, [updateStatus, announce]);

  const goToView = useCallback(
    (next: number, options?: { immediateAnnounce?: boolean }) => {
      if (viewTotalCount <= 0) return;
      hasNavigatedRef.current = true;
      const wrapped = ((next % viewTotalCount) + viewTotalCount) % viewTotalCount;
      const actual = filteredIndices ? filteredIndices[wrapped] : wrapped;
      setActiveIndex(actual);
      setLightboxOpen(false);
      window.scrollTo(0, 0);
      const targetItem = itemsByIndex.get(actual);
      if (targetItem) {
        announce(formatIssueAnnouncement(targetItem, wrapped, viewTotalCount), {
          debounceMs: options?.immediateAnnounce ? 0 : ISSUE_ANNOUNCE_DEBOUNCE_MS,
        });
      }
    },
    [viewTotalCount, filteredIndices, setActiveIndex, itemsByIndex, announce],
  );

  const handleSelectMonth = useCallback(
    (monthStartIndex: number) => {
      goToView(monthStartIndex, { immediateAnnounce: true });
    },
    [goToView],
  );

  const handleStep = useCallback(
    (delta: number) => goToView(viewIndex + delta),
    [goToView, viewIndex],
  );

  const handleScrub = useCallback((index: number) => goToView(index), [goToView]);

  const handleYearChange = useCallback((nextYear: number) => {
    const loc: InitialLocation = { year: nextYear, month: null, seqInMonth: null, legacyWeek: null };
    pendingLocRef.current = loc;
    hasNavigatedRef.current = true;
    setInitialLoc(loc);
    setYear(nextYear);
    setAutoPlay(false);
    setLightboxOpen(false);
    setIndexOpen(false);
    setIntroOpen(false);
  }, []);

  const handleCategoryFilterChange = useCallback(
    (next: CategoryId | null) => {
      setCategoryFilter(next);
      setLightboxOpen(false);
      if (!next) announce(t('status.filterCleared'));
    },
    [announce],
  );

  const handleToggleAutoPlay = useCallback(() => {
    setAutoPlay((prev) => !prev);
  }, []);

  const handleAutoAdvance = useCallback(() => {
    goToView(viewIndex + 1);
  }, [goToView, viewIndex]);

  useAutoPlay(autoPlay, viewTotalCount, indexOpen || lightboxOpen || introOpen, handleAutoAdvance);

  // ---- 브라우저 뒤로가기/앞으로가기(popstate) 동기화 ----
  useEffect(() => {
    const onPopState = () => {
      const loc = parseLocation(YEARS);
      isPopStateRef.current = true;
      hasNavigatedRef.current = true;
      setInitialLoc(loc);
      setCategoryFilter(parseCategoryFilter());
      setLightboxOpen(false);
      setIndexOpen(false);
      setIntroOpen(false);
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
  }, [year, nav, itemsByIndex, announce, setActiveIndex]);

  useUrlSync({
    year,
    activeItem: stageItem,
    activeMonthItems,
    totalCount,
    initialLoc,
    categoryFilter,
    hasSyncedInitialUrl,
    isPopStateRef,
  });

  const openLightbox = useCallback(() => {
    if (stageItem?.issue.image) setLightboxOpen(true);
  }, [stageItem]);

  const { shareUrl, shareMessage, handleShare } = useShare({
    year,
    activeItem: stageItem,
    activeMonthItems,
    totalCount,
    categoryFilter,
  });

  const toggleLightbox = useCallback(() => {
    if (stageItem?.issue.image) setLightboxOpen((v) => !v);
  }, [stageItem]);

  const handleToggleIndex = useCallback(() => {
    setIndexOpen((v) => !v);
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setLightboxOpen(false);
  }, []);

  const handleOpenIntro = useCallback(() => {
    setIntroOpen(true);
  }, []);

  const handleCloseIntro = useCallback(() => {
    setIntroOpen(false);
  }, []);

  const closeOverlays = useCallback(() => {
    setIndexOpen(false);
    setLightboxOpen(false);
    setIntroOpen(false);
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
    (actualIdx: number) => {
      if (filteredIndices && filteredIndices.length > 0) {
        const pos = filteredIndices.indexOf(actualIdx);
        goToView(pos >= 0 ? pos : 0, { immediateAnnounce: true });
      } else {
        goToView(actualIdx, { immediateAnnounce: true });
      }
      setIndexOpen(false);
    },
    [filteredIndices, goToView],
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
    activeIndex: viewIndex,
    totalCount: viewTotalCount,
    month: activeMonth,
    monthStartIndices: viewMonthStartIndices,
    isOverlayOpen: indexOpen || lightboxOpen || introOpen || !stageItem,
    isIndexOpen: indexOpen,
    shortcutsEnabled,
    onIndexChange: goToView,
    onToggleIndex: handleToggleIndex,
    onToggleLightbox: toggleLightbox,
    onCloseOverlays: closeOverlays,
    onToggleAutoPlay: handleToggleAutoPlay,
  });

  const isReady = Boolean(nav && viewTotalCount > 0 && stageItem);
  const filterLabel = categoryFilter ? CATEGORY_META[categoryFilter].label : '';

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
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-paper focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-paper focus:ring-offset-2 focus:ring-offset-ink"
      >
        {t('app.skipToContent')}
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

      <p role="status" className="sr-only">
        {shortcutsEnabled ? t('a11y.shortcutsOn') : t('a11y.shortcutsOff')}
      </p>

      {nav ? (
        <TopBar
          years={YEARS}
          year={year}
          months={months}
          activeMonth={activeMonth}
          monthStartIndices={viewMonthStartIndices}
          activeIndex={viewIndex}
          totalCount={viewTotalCount}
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
          onScrub={handleScrub}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={handleCategoryFilterChange}
          onOpenIntro={handleOpenIntro}
          activeWeek={stageItem?.week ?? 1}
          weekStartIndices={viewWeekStartIndices}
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
        className="flex min-h-0 flex-1 flex-col p-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-paper sm:p-3"
      >
        <LiveAnnouncer message={announcement} />

        {loadError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <h1 className="font-display text-2xl font-bold text-balance">{t('status.loadErrorTitle')}</h1>
            <p className="max-w-md text-sm break-words text-paper-dim">{loadError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-paper px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              {t('status.reload')}
            </button>
          </div>
        ) : nav && totalCount === 0 ? (
          <EmptyState year={year} />
        ) : filterEmpty ? (
          <FilterEmptyState
            categoryLabel={filterLabel}
            onClear={() => handleCategoryFilterChange(null)}
          />
        ) : !isReady || !stageItem ? (
          <div className="flex flex-1 items-center justify-center p-4">
            <div role="status" className="flex flex-col items-center gap-2 text-paper-dim">
              <div
                aria-hidden="true"
                className="h-6 w-6 rounded-full border-2 border-white/20 border-t-paper motion-safe:animate-spin"
              />
              <span className="font-mono text-xs">{t('status.loadingChronicle', { year })}</span>
            </div>
          </div>
        ) : (
          <FocusIssueStage
            issue={stageItem.issue}
            monthLabel={t('nav.monthShort', { month: activeMonth })}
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

      {nav && (
        <IndexOverlay
          open={indexOpen}
          items={indexItems}
          loading={indexLoading}
          error={indexError}
          totalCount={viewTotalCount}
          monthCounts={viewMonthCounts}
          months={months}
          activeId={stageItem?.issue.id ?? null}
          activeMonth={activeMonth}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={handleCategoryFilterChange}
          onSelectIndex={handleSelectIndexFromOverlay}
          onClose={handleCloseIndex}
          reduceMotion={reduceMotion}
        />
      )}

      {nav && (
        <YearIntro
          open={introOpen}
          year={year}
          months={months}
          monthStartIndices={viewMonthStartIndices}
          monthCounts={viewMonthCounts}
          onSelectMonth={handleSelectMonth}
          onClose={handleCloseIntro}
          reduceMotion={reduceMotion}
        />
      )}
    </div>
  );
}
