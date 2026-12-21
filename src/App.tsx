import { useCallback, useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { TopBar, type CategoryFilter } from './components/TopBar';
import { FocusIssueStage } from './components/FocusIssueStage';
import { SubIssuesGrid } from './components/SubIssuesGrid';
import { TimelineDock } from './components/TimelineDock';
import { IndexOverlay } from './components/IndexOverlay';
import { useWeekNavigation } from './hooks/useWeekNavigation';
import { useImagePreload } from './hooks/useImagePreload';
import { YEARS, getYearData } from './data';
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

export default function App() {
  const reduceMotion = useReducedMotion() ?? false;
  const [initial] = useState(parseLocation);
  const [year, setYear] = useState(initial.year);
  const [week, setWeek] = useState(() => {
    const data = getYearData(initial.year);
    const fallback =
      initial.year === new Date().getFullYear()
        ? Math.min(currentIsoWeek(), data.weeks.length)
        : 1;
    const target = initial.week ?? fallback;
    return Math.min(data.weeks.length, Math.max(1, target));
  });
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [isPlaying, setIsPlaying] = useState(false);
  const [indexOpen, setIndexOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const yearData = useMemo(() => getYearData(year), [year]);
  const weekEntry = yearData.weeks[week - 1] ?? yearData.weeks[0];
  const weekAccent =
    yearData.months[weekEntry.month - 1]?.accentColor ?? '#e8e3d8';

  const visibleIssues = useMemo(() => {
    const all = weekEntry?.issues ?? [];
    if (category === 'all') return all;
    const filtered = all.filter((i) => i.category === category);
    return filtered.length > 0 ? filtered : all;
  }, [weekEntry, category]);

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
      const first = yearData.weeks.find((w) => w.month === m);
      if (first) starts[m - 1] = first.week;
    }
    return starts;
  }, [yearData]);

  const goToWeek = useCallback(
    (next: number) => {
      const clamped = Math.min(yearData.weeks.length, Math.max(1, next));
      setWeek(clamped);
      setFocusedId(null);
      setLightboxOpen(false);
    },
    [yearData.weeks.length],
  );

  const handleYearChange = useCallback((nextYear: number) => {
    setYear(nextYear);
    const data = getYearData(nextYear);
    setWeek(
      nextYear === new Date().getFullYear()
        ? Math.min(currentIsoWeek(), data.weeks.length)
        : 1,
    );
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

  // ---- URL 동기화 (/{year}/w{week}) ----
  useEffect(() => {
    try {
      const path = `/${year}/w${String(week).padStart(2, '0')}`;
      if (window.location.pathname !== path) {
        window.history.replaceState(null, '', path);
      }
    } catch {
      // 파일 프로토콜 등 replaceState가 막힌 환경에서는 무시
    }
  }, [year, week]);

  // ---- 전후 2주 이미지 프리로드 ----
  useImagePreload(yearData.weeks, week - 1, 2);

  // ---- 휠·키보드·스와이프·자동재생 통합 ----
  useWeekNavigation({
    week,
    weekCount: yearData.weeks.length,
    month: weekEntry.month,
    monthStarts,
    visibleIssueCount: visibleIssues.length,
    isPlaying,
    isOverlayOpen: indexOpen || lightboxOpen,
    onWeekChange: goToWeek,
    onSelectIssue: handleSelectIssueByIndex,
    onTogglePlay: () => setIsPlaying((v) => !v),
    onToggleIndex: () => setIndexOpen((v) => !v),
    onToggleLightbox: toggleLightbox,
    onCloseOverlays: closeOverlays,
  });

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
                className={`pressable pressable-sm flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ring-1 ${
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
      </main>

      <TimelineDock
        months={yearData.months}
        weeks={yearData.weeks}
        week={week}
        monthStarts={monthStarts}
        onWeekChange={goToWeek}
      />

      <IndexOverlay
        open={indexOpen}
        weeks={yearData.weeks}
        months={yearData.months}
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
