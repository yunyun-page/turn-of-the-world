import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { TopBar } from './components/TopBar';
import { FocusIssueStage } from './components/FocusIssueStage';
import { IndexOverlay } from './components/IndexOverlay';
import { UpdateBanner } from './components/UpdateBanner';
import { LiveAnnouncer } from './components/LiveAnnouncer';
import { useAppUpdate } from './hooks/useAppUpdate';
import { useStatusAnnouncement } from './hooks/useStatusAnnouncement';
import { useWeekNavigation } from './hooks/useWeekNavigation';
import { useImagePreload } from './hooks/useImagePreload';
import { YEARS, loadYearData, type YearData } from './data';
import { buildChronicleStream, formatDisplayDate, type StreamItem } from './lib/chronicleStream';

interface InitialLocation {
  year: number;
  month: number | null;
  seqInMonth: number | null;
  legacyWeek: number | null;
}

/**
 * URL 경로 파싱:
 * - 신규: `/{year}/{MM}/{NN}` (예: `/2026/11/05` = 11월 5번째 사건)
 * - 레거시 호환: `/{year}/w{01..53}` 또는 `?y=&w=`
 */
function parseLocation(): InitialLocation {
  try {
    const pathname = window.location.pathname;
    const monthMatch = pathname.match(/^\/(\d{4})\/(\d{1,2})(?:\/(\d{1,3}))?\/?$/);
    if (monthMatch) {
      const yearNum = Number(monthMatch[1]);
      const year = YEARS.some((y) => y.year === yearNum) ? yearNum : YEARS[0].year;
      const monthNum = Number(monthMatch[2]);
      const month = Number.isInteger(monthNum) && monthNum >= 1 && monthNum <= 12 ? monthNum : null;
      const seqRaw = monthMatch[3] ? Number(monthMatch[3]) : null;
      const seqInMonth = seqRaw && Number.isInteger(seqRaw) && seqRaw >= 1 ? seqRaw : null;
      return { year, month, seqInMonth, legacyWeek: null };
    }

    const legacyMatch = pathname.match(/^\/(\d{4})\/w(\d{1,2})/i);
    const params = new URLSearchParams(window.location.search);
    const yearRaw = legacyMatch?.[1] ?? params.get('y');
    const weekRaw = legacyMatch?.[2] ?? params.get('w');
    const yearNum = Number(yearRaw);
    const year = YEARS.some((y) => y.year === yearNum) ? yearNum : YEARS[0].year;
    const weekNum = Number(weekRaw);
    const legacyWeek = Number.isInteger(weekNum) && weekNum >= 1 ? weekNum : null;
    return { year, month: null, seqInMonth: null, legacyWeek };
  } catch {
    return { year: YEARS[0].year, month: null, seqInMonth: null, legacyWeek: null };
  }
}

function resolveInitialIndex(items: StreamItem[], loc: InitialLocation): number {
  if (items.length === 0) return 0;
  if (loc.legacyWeek !== null) {
    const idx = items.findIndex((it) => it.week === loc.legacyWeek);
    if (idx >= 0) return idx;
  }
  if (loc.month !== null) {
    const monthItems = items.filter((it) => it.month === loc.month);
    if (monthItems.length > 0) {
      const pos = Math.min(monthItems.length - 1, Math.max(0, (loc.seqInMonth ?? 1) - 1));
      return monthItems[pos].index;
    }
  }
  // 기본 진입: 현재 월 첫 사건(또는 마지막 사건)
  const currentMonth = new Date().getMonth() + 1;
  const monthIdx = items.findIndex((it) => it.month === currentMonth);
  return monthIdx >= 0 ? monthIdx : items.length - 1;
}

const ISSUE_ANNOUNCE_DEBOUNCE_MS = 200;

function formatIssueAnnouncement(item: StreamItem, index: number, totalCount: number): string {
  return `${item.month}월, ${formatDisplayDate(item.issue.date)}, ${item.issue.headline}, ${index + 1}/${totalCount}`;
}

export default function App() {
  const reduceMotion = useReducedMotion() ?? false;
  const { status: updateStatus, dismissUpdated } = useAppUpdate();
  const { message: announcement, announce } = useStatusAnnouncement();
  const [initialLoc, setInitialLoc] = useState<InitialLocation>(parseLocation);
  const [year, setYear] = useState(initialLoc.year);
  const [yearState, setYearState] = useState<{ year: number; data: YearData } | null>(null);
  const [isLoadingYear, setIsLoadingYear] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [indexOpen, setIndexOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const hasSyncedInitialUrl = useRef(false);
  const isPopStateRef = useRef(false);
  const pendingLocRef = useRef<InitialLocation | null>(initialLoc);

  // ---- 앱 업데이트 상태 알림을 공유 LiveAnnouncer로 조율 ----
  useEffect(() => {
    if (updateStatus === 'updating') {
      announce('새 버전 적용 중 · 캐시 정리 후 새로고침합니다');
    } else if (updateStatus === 'updated') {
      announce('최신 버전으로 업데이트되었습니다');
    }
  }, [updateStatus, announce]);

  // ---- 연도별 데이터 지연 로드 ----
  useEffect(() => {
    let active = true;
    setIsLoadingYear(true);
    setLoadError(null);
    announce(`${year}년 연대기 불러오는 중`);

    loadYearData(year)
      .then((data) => {
        if (!active) return;
        const nextItems = buildChronicleStream(data.weeks, data.months);
        const loc = pendingLocRef.current;
        let nextIndex = 0;
        if (loc) {
          pendingLocRef.current = null;
          nextIndex = resolveInitialIndex(nextItems, loc);
        }
        setYearState({ year, data });
        setActiveIndex(nextIndex);
        setIsLoadingYear(false);

        const nextItem = nextItems[nextIndex];
        if (nextItem) {
          announce(
            `${year}년 연대기 불러옴. ${formatIssueAnnouncement(nextItem, nextIndex, nextItems.length)}`,
          );
        }
      })
      .catch((err) => {
        if (!active) return;
        const message = err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.';
        setLoadError(message);
        setIsLoadingYear(false);
        announce(`데이터를 불러올 수 없습니다. ${message}`);
      });
    return () => {
      active = false;
    };
  }, [year, announce]);

  const yearData = yearState?.data ?? null;
  const months = yearData?.months ?? [];
  const allItems = useMemo(
    () => (yearData ? buildChronicleStream(yearData.weeks, yearData.months) : []),
    [yearData],
  );

  const items = allItems;

  const safeIndex = items.length > 0 ? Math.min(items.length - 1, Math.max(0, activeIndex)) : 0;
  const activeItem = items[safeIndex];
  const activeMonth = activeItem?.month ?? 1;
  const activeMonthMeta = months[activeMonth - 1];
  const monthAccent = activeMonthMeta?.accentColor ?? '#e8e3d8';

  const monthStartIndices = useMemo(() => {
    const starts = new Array<number>(12).fill(-1);
    for (let i = 0; i < items.length; i += 1) {
      const m = items[i].month - 1;
      if (m >= 0 && m < 12 && starts[m] === -1) starts[m] = i;
    }
    return starts;
  }, [items]);

  const goToIndex = useCallback(
    (next: number, options?: { immediateAnnounce?: boolean }) => {
      if (items.length === 0) return;
      const wrapped = ((next % items.length) + items.length) % items.length;
      setActiveIndex(wrapped);
      setLightboxOpen(false);
      const targetItem = items[wrapped];
      if (targetItem) {
        announce(formatIssueAnnouncement(targetItem, wrapped, items.length), {
          debounceMs: options?.immediateAnnounce ? 0 : ISSUE_ANNOUNCE_DEBOUNCE_MS,
        });
      }
    },
    [items, announce],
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
    setInitialLoc(loc);
    setYear(nextYear);
    setLightboxOpen(false);
    setIndexOpen(false);
  }, []);

  // ---- 브라우저 뒤로가기/앞으로가기(popstate) 동기화 ----
  useEffect(() => {
    const onPopState = () => {
      const loc = parseLocation();
      isPopStateRef.current = true;
      setInitialLoc(loc);
      setLightboxOpen(false);
      setIndexOpen(false);
      if (loc.year !== year) {
        pendingLocRef.current = loc;
        setYear(loc.year);
      } else if (allItems.length > 0) {
        const nextIdx = resolveInitialIndex(allItems, loc);
        setActiveIndex(nextIdx);
        const targetItem = allItems[nextIdx];
        if (targetItem) {
          announce(formatIssueAnnouncement(targetItem, nextIdx, allItems.length));
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [year, allItems, announce]);

  // ---- URL, canonical, title 동기화 (`/{year}/{MM}/{NN}`) ----
  useEffect(() => {
    if (!activeItem || allItems.length === 0 || yearState?.year !== year) return;
    const monthStr = String(activeItem.month).padStart(2, '0');
    const monthGroup = allItems.filter((it) => it.month === activeItem.month);
    const seqInMonth = Math.max(1, monthGroup.findIndex((it) => it.issue.id === activeItem.issue.id) + 1);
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
  }, [year, yearState?.year, activeItem, allItems, initialLoc]);

  const toggleLightbox = useCallback(() => {
    if (activeItem?.issue.image) setLightboxOpen((v) => !v);
  }, [activeItem]);

  const closeOverlays = useCallback(() => {
    setIndexOpen(false);
    setLightboxOpen(false);
  }, []);

  // ---- 전후 4건 이미지 프리로드 ----
  useImagePreload(items, safeIndex, 4);

  // ---- 휠·키보드·스와이프 통합 ----
  useWeekNavigation({
    activeIndex: safeIndex,
    totalCount: items.length,
    month: activeMonth,
    monthStartIndices,
    isOverlayOpen: indexOpen || lightboxOpen || !activeItem,
    onIndexChange: goToIndex,
    onToggleIndex: () => setIndexOpen((v) => !v),
    onToggleLightbox: toggleLightbox,
    onCloseOverlays: closeOverlays,
  });

  const isReady = Boolean(yearData && allItems.length > 0 && !loadError);

  return (
    <div
      className="flex h-full flex-col overflow-hidden bg-ink font-sans text-paper"
      aria-busy={isLoadingYear || undefined}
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
        onDismiss={dismissUpdated}
        reduceMotion={reduceMotion}
      />

      {!loadError &&
        (isReady ? (
          <TopBar
            years={YEARS}
            year={year}
            months={months}
            activeMonth={activeMonth}
            monthStartIndices={monthStartIndices}
            activeIndex={safeIndex}
            totalCount={items.length}
            onYearChange={handleYearChange}
            onSelectMonth={handleSelectMonth}
            onStep={handleStep}
            indexOpen={indexOpen}
            onToggleIndex={() => setIndexOpen((v) => !v)}
            reduceMotion={reduceMotion}
          />
        ) : (
          <header className="shrink-0 border-b border-white/10 bg-ink">
            <div className="totw-header-row1 h-11 sm:h-12 xl:h-14" />
            <div className="totw-header-row2 h-10 border-t border-white/[0.07] sm:h-11 xl:hidden" />
          </header>
        ))}

      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col overflow-hidden p-2 focus:outline-none sm:p-3"
      >
        <LiveAnnouncer message={announcement} />

        <p className="sr-only">
          TOTW Turn of the World. 좌우 방향키로 이전·다음 사건 이동, 상하 방향키로 월 이동,
          G로 월별 인덱스, F로 사진 확대를 할 수 있습니다.
        </p>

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
        ) : !isReady ? (
          <div className="flex flex-1 items-center justify-center p-4">
            <div className="flex flex-col items-center gap-2 text-paper-dim">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-paper" />
              <span className="font-mono text-xs">{year}년 연대기 불러오는 중…</span>
            </div>
          </div>
        ) : (
          activeItem && (
            <FocusIssueStage
              issue={activeItem.issue}
              monthLabel={`${activeMonth}월`}
              monthTheme={activeMonthMeta?.themeLine}
              monthAccent={monthAccent}
              lightboxOpen={lightboxOpen}
              onCloseLightbox={() => setLightboxOpen(false)}
              reduceMotion={reduceMotion}
            />
          )
        )}
      </main>

      {isReady && (
        <IndexOverlay
          open={indexOpen}
          items={items}
          months={months}
          activeId={activeItem?.issue.id ?? null}
          activeMonth={activeMonth}
          onSelectIndex={(idx) => {
            goToIndex(idx, { immediateAnnounce: true });
            setIndexOpen(false);
          }}
          onClose={() => setIndexOpen(false)}
          reduceMotion={reduceMotion}
        />
      )}
    </div>
  );
}
