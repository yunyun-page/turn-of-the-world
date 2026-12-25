import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { TopBar } from './components/TopBar';
import { FocusIssueStage } from './components/FocusIssueStage';
import { IndexOverlay } from './components/IndexOverlay';
import { UpdateBanner } from './components/UpdateBanner';
import { useAppUpdate } from './hooks/useAppUpdate';
import { useWeekNavigation } from './hooks/useWeekNavigation';
import { useImagePreload, DEFAULT_PRELOAD_RADIUS } from './hooks/useImagePreload';
import { YEARS, loadYearData, type YearData } from './data';
import {
  buildChronicleStream,
  formatDisplayDate,
  resolveInitialIndex,
  type InitialLocation,
  type StreamItem,
} from './lib/chronicleStream';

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

interface LoadedYearState {
  year: number;
  data: YearData;
  items: StreamItem[];
}

export default function App() {
  const reduceMotion = useReducedMotion() ?? false;
  const { status: updateStatus, dismissUpdated } = useAppUpdate();
  const [initialLoc, setInitialLoc] = useState<InitialLocation>(parseLocation);
  const [year, setYear] = useState(initialLoc.year);
  const [loadedYearState, setLoadedYearState] = useState<LoadedYearState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [readyIssueId, setReadyIssueId] = useState<string | null>(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const hasSyncedInitialUrl = useRef(false);
  const isPopStateRef = useRef(false);
  const pendingLocRef = useRef<InitialLocation | null>(initialLoc);

  // ---- 연도별 데이터 지연 로드 및 초기 인덱스 원자적 해석 ----
  useEffect(() => {
    let active = true;
    setLoadError(null);
    loadYearData(year)
      .then((data) => {
        if (!active) return;
        const stream = buildChronicleStream(data.weeks, data.months);
        const loc = pendingLocRef.current ?? {
          year,
          month: null,
          seqInMonth: null,
          legacyWeek: null,
        };
        pendingLocRef.current = null;
        const resolvedIndex = resolveInitialIndex(stream, loc);
        setLoadedYearState({ year, data, items: stream });
        setActiveIndex(resolvedIndex);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.');
      });
    return () => {
      active = false;
    };
  }, [year]);

  const yearData = loadedYearState && loadedYearState.year === year ? loadedYearState.data : null;
  const months = yearData?.months ?? [];
  const allItems = useMemo(
    () => (loadedYearState && loadedYearState.year === year ? loadedYearState.items : []),
    [loadedYearState, year],
  );

  const items = allItems;

  const safeIndex = items.length > 0 ? Math.min(items.length - 1, Math.max(0, activeIndex)) : 0;
  const activeItem = items[safeIndex];
  const activeIssueId = activeItem?.issue.id ?? null;
  const activeIssueIdRef = useRef<string | null>(activeIssueId);
  activeIssueIdRef.current = activeIssueId;
  const isHeroReady = Boolean(activeIssueId && readyIssueId === activeIssueId);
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
    (next: number) => {
      if (items.length === 0) return;
      const wrapped = ((next % items.length) + items.length) % items.length;
      setActiveIndex(wrapped);
      setLightboxOpen(false);
    },
    [items.length],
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
        setActiveIndex(resolveInitialIndex(allItems, loc));
      } else {
        pendingLocRef.current = loc;
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [year, allItems]);

  // ---- URL, canonical, title 동기화 (`/{year}/{MM}/{NN}`) ----
  useEffect(() => {
    if (!activeItem || allItems.length === 0) return;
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
  }, [year, activeItem, allItems, initialLoc]);

  const toggleLightbox = useCallback(() => {
    if (activeItem?.issue.image) setLightboxOpen((v) => !v);
  }, [activeItem]);

  const closeOverlays = useCallback(() => {
    setIndexOpen(false);
    setLightboxOpen(false);
  }, []);

  const handleHeroReady = useCallback((issueId: string) => {
    if (issueId === activeIssueIdRef.current) {
      setReadyIssueId(issueId);
    }
  }, []);

  // ---- 히어로 준비 이후 유휴 시간 전후 2건 이미지 프리로드 ----
  useImagePreload(items, safeIndex, {
    heroReady: isHeroReady,
    radius: DEFAULT_PRELOAD_RADIUS,
  });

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

  if (loadError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-ink p-6 text-center text-paper">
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
    );
  }

  if (!yearData || allItems.length === 0) {
    return (
      <div className="flex h-full flex-col overflow-hidden bg-ink font-sans text-paper" aria-busy="true">
        <header className="shrink-0 border-b border-white/10 bg-ink">
          <div className="totw-header-row1 h-12 sm:h-14" />
          <div className="totw-header-row2 h-10 border-t border-white/[0.07] sm:h-11 xl:hidden" />
        </header>
        <main className="flex min-h-0 flex-1 items-center justify-center p-4">
          <div className="flex flex-col items-center gap-2 text-paper-dim">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-paper" />
            <span className="font-mono text-xs">{year}년 연대기 불러오는 중…</span>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-ink font-sans text-paper">
      <UpdateBanner
        status={updateStatus}
        accentColor={monthAccent}
        onDismiss={dismissUpdated}
        reduceMotion={reduceMotion}
      />

      <p className="sr-only">
        TOTW Turn of the World. 좌우 방향키로 이전·다음 사건 이동, 상하 방향키로 월 이동,
        G로 월별 인덱스, F로 사진 확대를 할 수 있습니다.
      </p>

      <TopBar
        years={YEARS}
        year={year}
        months={months}
        activeMonth={activeMonth}
        monthStartIndices={monthStartIndices}
        activeIndex={safeIndex}
        totalCount={items.length}
        onYearChange={handleYearChange}
        onSelectMonth={goToIndex}
        onStep={handleStep}
        indexOpen={indexOpen}
        onToggleIndex={() => setIndexOpen((v) => !v)}
        reduceMotion={reduceMotion}
      />

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden p-2 sm:p-3">
        {activeItem && (
          <FocusIssueStage
            issue={activeItem.issue}
            monthLabel={`${activeMonth}월`}
            monthTheme={activeMonthMeta?.themeLine}
            monthAccent={monthAccent}
            lightboxOpen={lightboxOpen}
            onCloseLightbox={() => setLightboxOpen(false)}
            onHeroReady={handleHeroReady}
            reduceMotion={reduceMotion}
          />
        )}
      </main>

      <IndexOverlay
        open={indexOpen}
        items={items}
        months={months}
        activeId={activeItem?.issue.id ?? null}
        activeMonth={activeMonth}
        onSelectIndex={(idx) => {
          goToIndex(idx);
          setIndexOpen(false);
        }}
        onClose={() => setIndexOpen(false)}
        reduceMotion={reduceMotion}
      />
    </div>
  );
}
