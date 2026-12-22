import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { TopBar, type CategoryFilter } from './components/TopBar';
import { FocusIssueStage } from './components/FocusIssueStage';
import { TimelineDock } from './components/TimelineDock';
import { IndexOverlay } from './components/IndexOverlay';
import { useWeekNavigation } from './hooks/useWeekNavigation';
import { useImagePreload } from './hooks/useImagePreload';
import { YEARS, loadYearData, type YearData } from './data';
import { buildChronicleStream, formatDisplayDate, type StreamItem } from './lib/chronicleStream';
import { CATEGORY_META } from './lib/category';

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

export default function App() {
  const reduceMotion = useReducedMotion() ?? false;
  const [initialLoc, setInitialLoc] = useState<InitialLocation>(parseLocation);
  const [year, setYear] = useState(initialLoc.year);
  const [yearData, setYearData] = useState<YearData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [isPlaying, setIsPlaying] = useState(false);
  const [indexOpen, setIndexOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const hasSyncedInitialUrl = useRef(false);
  const isPopStateRef = useRef(false);
  const pendingLocRef = useRef<InitialLocation | null>(initialLoc);

  // ---- 연도별 데이터 지연 로드 ----
  useEffect(() => {
    let active = true;
    setLoadError(null);
    loadYearData(year)
      .then((data) => {
        if (!active) return;
        setYearData(data);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.');
      });
    return () => {
      active = false;
    };
  }, [year]);

  const months = yearData?.months ?? [];
  const allItems = useMemo(
    () => (yearData ? buildChronicleStream(yearData.weeks, yearData.months) : []),
    [yearData],
  );

  // 초기 URL 위치 해석
  useEffect(() => {
    if (allItems.length === 0 || !pendingLocRef.current) return;
    const loc = pendingLocRef.current;
    pendingLocRef.current = null;
    setActiveIndex(resolveInitialIndex(allItems, loc));
  }, [allItems]);

  const items = useMemo(
    () => (category === 'all' ? allItems : allItems.filter((it) => it.issue.category === category)),
    [allItems, category],
  );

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

  const handleCategoryChange = useCallback(
    (nextCat: CategoryFilter) => {
      const currentDate = activeItem?.issue.date;
      const nextList = nextCat === 'all' ? allItems : allItems.filter((it) => it.issue.category === nextCat);
      setCategory(nextCat);
      setLightboxOpen(false);
      if (currentDate && nextList.length > 0) {
        const nearest = nextList.findIndex((it) => it.issue.date >= currentDate);
        setActiveIndex(nearest >= 0 ? nearest : nextList.length - 1);
      } else {
        setActiveIndex(0);
      }
    },
    [activeItem, allItems],
  );

  const handleYearChange = useCallback((nextYear: number) => {
    const loc: InitialLocation = { year: nextYear, month: null, seqInMonth: null, legacyWeek: null };
    pendingLocRef.current = loc;
    setInitialLoc(loc);
    setYear(nextYear);
    setCategory('all');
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
        setCategory('all');
        setActiveIndex(resolveInitialIndex(allItems, loc));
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
    if (category === 'all') {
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
    }
  }, [year, activeItem, allItems, category, initialLoc]);

  const toggleLightbox = useCallback(() => {
    if (activeItem?.issue.image) setLightboxOpen((v) => !v);
  }, [activeItem]);

  const closeOverlays = useCallback(() => {
    setIndexOpen(false);
    setLightboxOpen(false);
  }, []);

  // ---- 전후 4건 이미지 프리로드 ----
  useImagePreload(items, safeIndex, 4);

  // ---- 휠·키보드·스와이프·자동재생 통합 ----
  useWeekNavigation({
    activeIndex: safeIndex,
    totalCount: items.length,
    month: activeMonth,
    monthStartIndices,
    isPlaying,
    isOverlayOpen: indexOpen || lightboxOpen || !activeItem,
    onIndexChange: goToIndex,
    onTogglePlay: () => setIsPlaying((v) => !v),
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
        <div className="totw-header h-14 shrink-0 border-b border-white/10 bg-ink" />
        <main className="flex min-h-0 flex-1 items-center justify-center p-4">
          <div className="flex flex-col items-center gap-2 text-paper-dim">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-paper" />
            <span className="font-mono text-xs">{year}년 연대기 불러오는 중…</span>
          </div>
        </main>
        <div className="totw-dock h-12 shrink-0 border-t border-white/10 bg-ink sm:h-14" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-ink font-sans text-paper">
      <p className="sr-only">
        TOTW Turn of the World. 좌우 방향키로 이전·다음 사건 이동, 상하 방향키로 월 이동,
        Space로 자동 재생, G로 월별 인덱스, F로 사진 확대를 할 수 있습니다.
      </p>

      <TopBar
        years={YEARS}
        year={year}
        activeMonth={activeMonth}
        activeDate={activeItem?.issue.date}
        monthTheme={activeMonthMeta?.themeLine}
        monthAccent={monthAccent}
        onYearChange={handleYearChange}
        category={category}
        onCategoryChange={handleCategoryChange}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((v) => !v)}
        indexOpen={indexOpen}
        onToggleIndex={() => setIndexOpen((v) => !v)}
      />

      <main className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-2.5 sm:p-3">
        {!activeItem ? (
          <section
            aria-label="빈 카테고리 결과"
            className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 rounded-2xl bg-panel p-6 text-center ring-1 ring-outline-variant"
          >
            <h1 className="font-display text-xl font-bold text-paper sm:text-2xl">
              ‘{category === 'all' ? '전체' : CATEGORY_META[category].label}’ 사건이 없습니다
            </h1>
            <button
              type="button"
              onClick={() => handleCategoryChange('all')}
              className="pressable-sm min-h-9 rounded-lg bg-paper px-4 py-2 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:text-sm"
            >
              전체 카테고리 보기
            </button>
          </section>
        ) : (
          <>
            {/* 모바일 상단: 이전·다음 사건 스텝퍼 + 날짜 + 진행 카운터 */}
            <div className="flex shrink-0 items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                disabled={items.length <= 1}
                aria-label="이전 사건"
                className="pressable-sm inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/5 text-paper ring-1 ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-0 flex-1 truncate text-center font-mono text-[11px] text-paper-dim">
                <span className="font-semibold text-paper">{activeMonth}월</span>
                <span className="mx-1.5 text-white/30">·</span>
                {formatDisplayDate(activeItem.issue.date)}
                <span className="mx-1.5 text-white/30">·</span>
                {safeIndex + 1} / {items.length}
              </span>
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={items.length <= 1}
                aria-label="다음 사건"
                className="pressable-sm inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/5 text-paper ring-1 ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <FocusIssueStage
              issue={activeItem.issue}
              monthLabel={`${activeMonth}월`}
              monthTheme={activeMonthMeta?.themeLine}
              monthAccent={monthAccent}
              canStep={items.length > 1}
              onStep={handleStep}
              lightboxOpen={lightboxOpen}
              onToggleLightbox={toggleLightbox}
              onCloseLightbox={() => setLightboxOpen(false)}
              reduceMotion={reduceMotion}
            />
          </>
        )}
      </main>

      <TimelineDock
        year={year}
        months={months}
        activeMonth={activeMonth}
        monthStartIndices={monthStartIndices}
        activeIndex={safeIndex}
        totalCount={items.length}
        onSelectMonth={goToIndex}
        onStep={handleStep}
      />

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
