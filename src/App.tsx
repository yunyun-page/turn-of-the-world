import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { TopBar, type CategoryFilter } from './components/TopBar';
import { FocusIssueStage } from './components/FocusIssueStage';
import { SubIssuesGrid } from './components/SubIssuesGrid';
import { TimelineDock } from './components/TimelineDock';
import { IndexOverlay } from './components/IndexOverlay';
import { useWeekNavigation } from './hooks/useWeekNavigation';
import { useImagePreload } from './hooks/useImagePreload';
import { YEARS, loadYearData, type YearData } from './data';
import { CATEGORY_META } from './lib/category';
import type { IssueItem } from './types/chronicle';

/** URL 경로 `/{year}/w{week}` 또는 쿼리 `?y=&w=` 에서 초기 위치를 읽는다. */
function parseLocation(): { year: number; week: number | null } {
  try {
    const pathMatch = window.location.pathname.match(/^\/(\d{4})\/w(\d{1,2})/i);
    const params = new URLSearchParams(window.location.search);
    const yearRaw = pathMatch?.[1] ?? params.get('y');
    const weekRaw = pathMatch?.[2] ?? params.get('w');
    const yearNum = Number(yearRaw);
    const year = YEARS.some((y) => y.year === yearNum) ? yearNum : YEARS[0].year;
    const weekNum = Number(weekRaw);
    const week = Number.isInteger(weekNum) && weekNum >= 1 ? weekNum : null;
    return { year, week };
  } catch {
    return { year: YEARS[0].year, week: null };
  }
}

/** 오늘 날짜의 ISO 주차 (기본 진입 주차용) */
function currentIsoWeek(d = new Date()): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = (date.getUTCDay() + 6) % 7; // 월=0
  date.setUTCDate(date.getUTCDate() - day + 3); // 해당 주의 Thursday
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const firstDay = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDay + 3);
  return 1 + Math.round((date.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
}

function defaultWeekForYear(targetYear: number, weekCount: number): number {
  return targetYear === new Date().getFullYear()
    ? Math.min(currentIsoWeek(), weekCount)
    : 1;
}

export default function App() {
  const reduceMotion = useReducedMotion() ?? false;
  const [initial] = useState(parseLocation);
  const [year, setYear] = useState(initial.year);
  const [week, setWeek] = useState(() => {
    const meta = YEARS.find((y) => y.year === initial.year) ?? YEARS[0];
    const target = initial.week ?? defaultWeekForYear(initial.year, meta.weeks);
    return Math.min(meta.weeks, Math.max(1, target));
  });
  const [yearData, setYearData] = useState<YearData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [isPlaying, setIsPlaying] = useState(false);
  const [indexOpen, setIndexOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const hasSyncedInitialUrl = useRef(false);
  const isPopStateRef = useRef(false);

  // ---- 연도별 데이터 지연 로드 ----
  useEffect(() => {
    let active = true;
    setLoadError(null);
    loadYearData(year)
      .then((data) => {
        if (!active) return;
        setYearData(data);
        setWeek((prev) => Math.min(data.weeks.length, Math.max(1, prev)));
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.');
      });
    return () => {
      active = false;
    };
  }, [year]);

  // ---- 브라우저 뒤로가기/앞으로가기(popstate) 동기화 ----
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocation();
      const meta = YEARS.find((y) => y.year === parsed.year) ?? YEARS[0];
      isPopStateRef.current = true;
      setYear(parsed.year);
      setWeek(Math.min(meta.weeks, Math.max(1, parsed.week ?? defaultWeekForYear(parsed.year, meta.weeks))));
      setFocusedId(null);
      setLightboxOpen(false);
      setIndexOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const weeks = yearData?.weeks ?? [];
  const months = yearData?.months ?? [];
  const weekEntry = weeks[week - 1] ?? weeks[0];
  const weekAccent =
    (weekEntry ? months[weekEntry.month - 1]?.accentColor : undefined) ?? '#e8e3d8';

  const visibleIssues = useMemo(() => {
    const all = weekEntry?.issues ?? [];
    if (category === 'all') return all;
    return all.filter((i) => i.category === category);
  }, [weekEntry, category]);

  const nearestMatchingWeek = useMemo(() => {
    if (category === 'all' || visibleIssues.length > 0 || weeks.length === 0) return null;
    let best: { week: number; dist: number; code: string } | null = null;
    for (const w of weeks) {
      if (w.issues.some((i) => i.category === category)) {
        const dist = Math.abs(w.week - week);
        if (!best || dist < best.dist) {
          best = { week: w.week, dist, code: w.code };
        }
      }
    }
    return best;
  }, [category, visibleIssues.length, weeks, week]);

  const focusedIssue: IssueItem | undefined =
    visibleIssues.find((i) => i.id === focusedId) ??
    visibleIssues.find((i) => i.priority === 'lead') ??
    visibleIssues[0];

  const subIssues = useMemo(
    () => (focusedIssue ? visibleIssues.filter((i) => i.id !== focusedIssue.id) : visibleIssues),
    [visibleIssues, focusedIssue],
  );

  const monthStarts = useMemo(() => {
    const starts = new Array<number>(12).fill(1);
    for (let m = 1; m <= 12; m += 1) {
      const first = weeks.find((w) => w.month === m);
      if (first) starts[m - 1] = first.week;
    }
    return starts;
  }, [weeks]);

  const goToWeek = useCallback(
    (next: number) => {
      const count = weeks.length || (YEARS.find((y) => y.year === year)?.weeks ?? 53);
      const clamped = Math.min(count, Math.max(1, next));
      setWeek(clamped);
      setFocusedId(null);
      setLightboxOpen(false);
    },
    [weeks.length, year],
  );

  const handleYearChange = useCallback((nextYear: number) => {
    const meta = YEARS.find((y) => y.year === nextYear) ?? YEARS[0];
    setYear(nextYear);
    setWeek(defaultWeekForYear(nextYear, meta.weeks));
    setFocusedId(null);
    setLightboxOpen(false);
    setIndexOpen(false);
  }, []);

  const handleSelectIssue = useCallback(
    (issue: IssueItem) => setFocusedId(issue.id),
    [],
  );

  const handleSelectIssueByIndex = useCallback(
    (index: number) => {
      const target = visibleIssues[index];
      if (target) setFocusedId(target.id);
    },
    [visibleIssues],
  );

  const toggleLightbox = useCallback(() => {
    if (focusedIssue?.image) setLightboxOpen((v) => !v);
  }, [focusedIssue]);

  const closeOverlays = useCallback(() => {
    setIndexOpen(false);
    setLightboxOpen(false);
  }, []);

  // ---- URL, canonical, title 동기화 (/{year}/w{week}) ----
  useEffect(() => {
    const code = `W${String(week).padStart(2, '0')}`;
    const path = `/${year}/w${String(week).padStart(2, '0')}`;
    document.title = `${code} · ${year} — TOTW | Turn of the World`;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) {
      canonical.href = `https://turn-of-the-world.pages.dev${path}`;
    }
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
      // 파일 프로토콜 등 history API가 막힌 환경에서는 무시
    }
  }, [year, week]);

  // ---- 전후 2주 이미지 프리로드 ----
  useImagePreload(weeks, week - 1, 2);

  // ---- 휠·키보드·스와이프·자동재생 통합 ----
  useWeekNavigation({
    week,
    weekCount: weeks.length,
    month: weekEntry?.month ?? 1,
    monthStarts,
    visibleIssueCount: visibleIssues.length,
    isPlaying,
    isOverlayOpen: indexOpen || lightboxOpen || !weekEntry,
    onWeekChange: goToWeek,
    onSelectIssue: handleSelectIssueByIndex,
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

  if (!yearData || !weekEntry) {
    return (
      <div className="flex h-full flex-col overflow-hidden bg-ink font-sans text-paper" aria-busy="true">
        <div className="totw-header h-14 shrink-0 border-b border-white/10 bg-ink" />
        <main className="flex min-h-0 flex-1 items-center justify-center p-4">
          <div className="flex flex-col items-center gap-2 text-paper-dim">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-paper" />
            <span className="font-mono text-xs">{year}년 연대기 불러오는 중…</span>
          </div>
        </main>
        <div className="totw-dock h-20 shrink-0 border-t border-white/10 bg-ink" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-ink font-sans text-paper">
      <p className="sr-only">
        TOTW Turn of the World. 좌우 방향키로 주 이동, 상하 방향키로 월 이동, 숫자 키로 이슈
        포커스, Space로 자동 재생, G로 전체 인덱스, F로 사진 확대를 할 수 있습니다.
      </p>

      <TopBar
        years={YEARS}
        year={year}
        weekEntry={weekEntry}
        weekAccent={weekAccent}
        onYearChange={handleYearChange}
        category={category}
        onCategoryChange={(c) => {
          setCategory(c);
          setFocusedId(null);
        }}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((v) => !v)}
        indexOpen={indexOpen}
        onToggleIndex={() => setIndexOpen((v) => !v)}
      />

      <main className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-3 lg:grid lg:grid-cols-12 lg:gap-3">
        {visibleIssues.length === 0 ? (
          <section
            aria-label="빈 카테고리 결과"
            className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 rounded-2xl bg-panel p-6 text-center ring-1 ring-outline-variant lg:col-span-12"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-raised-panel ring-1 ring-outline-variant">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: category === 'all' ? weekAccent : CATEGORY_META[category].color }}
                aria-hidden="true"
              />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-xl font-bold text-paper sm:text-2xl">
                {weekEntry.code}에는 ‘{category === 'all' ? '전체' : CATEGORY_META[category].label}’ 이슈가 없습니다
              </h1>
              <p className="max-w-md text-sm text-paper-dim">
                전체 카테고리로 돌아가거나, 선택한 카테고리가 포함된 가장 가까운 주차로 이동해 보세요.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setFocusedId(null);
                }}
                className="pressable-sm min-h-9 rounded-lg bg-paper px-4 py-2 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-2 focus-visible:ring-offset-panel sm:text-sm"
              >
                전체 카테고리 보기
              </button>
              {nearestMatchingWeek && category !== 'all' && (
                <button
                  type="button"
                  onClick={() => goToWeek(nearestMatchingWeek.week)}
                  className="pressable-sm min-h-9 rounded-lg bg-white/10 px-4 py-2 text-xs font-medium text-paper ring-1 ring-white/15 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:text-sm"
                >
                  가장 가까운 {CATEGORY_META[category].label} 이슈 보기 ({nearestMatchingWeek.code})
                </button>
              )}
            </div>
          </section>
        ) : (
          <>
            {/* 모바일 이슈 선택 탭 칩 */}
            <div
              className="flex shrink-0 gap-1.5 overflow-hidden lg:hidden"
              role="tablist"
              aria-label="이슈 선택"
            >
              {visibleIssues.map((issue, i) => {
                const active = issue.id === focusedIssue?.id;
                return (
                  <button
                    key={issue.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`${i + 1}번째 이슈: ${issue.headline}`}
                    onClick={() => handleSelectIssue(issue)}
                    className={`pressable pressable-sm flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ring-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper ${
                      active
                        ? 'bg-paper text-ink ring-paper'
                        : 'bg-white/5 text-paper-dim ring-white/10 hover:text-paper'
                    }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
              <span className="ml-auto min-w-0 truncate self-center font-mono text-[10px] text-paper-dim sm:text-[11px]">
                {weekEntry.code} · {weekEntry.dateRange.replace(/^\d{4}\./, '')}
              </span>
            </div>

            {focusedIssue && (
              <FocusIssueStage
                issue={focusedIssue}
                weekEntry={weekEntry}
                weekAccent={weekAccent}
                lightboxOpen={lightboxOpen}
                onToggleLightbox={toggleLightbox}
                onCloseLightbox={() => setLightboxOpen(false)}
                reduceMotion={reduceMotion}
              />
            )}

            <SubIssuesGrid
              issues={subIssues}
              focusedId={focusedIssue?.id ?? null}
              onSelect={handleSelectIssue}
            />
          </>
        )}
      </main>

      <TimelineDock
        year={year}
        months={months}
        weeks={weeks}
        week={week}
        monthStarts={monthStarts}
        onWeekChange={goToWeek}
      />

      <IndexOverlay
        open={indexOpen}
        weeks={weeks}
        months={months}
        currentWeek={week}
        onSelectWeek={(w) => {
          goToWeek(w);
          setIndexOpen(false);
        }}
        onClose={() => setIndexOpen(false)}
        reduceMotion={reduceMotion}
      />
    </div>
  );
}
