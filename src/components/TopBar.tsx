import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react';
import type { MonthMeta, YearIndex } from '../types/chronicle';

interface TopBarProps {
  years: YearIndex[];
  year: number;
  months: MonthMeta[];
  activeMonth: number;
  monthStartIndices: number[];
  activeIndex: number;
  totalCount: number;
  onYearChange: (year: number) => void;
  onSelectMonth: (monthStartIndex: number) => void;
  onStep: (delta: number) => void;
  indexOpen: boolean;
  onToggleIndex: () => void;
  reduceMotion: boolean;
}

export function TopBar({
  years,
  year,
  months,
  activeMonth,
  monthStartIndices,
  activeIndex,
  totalCount,
  onYearChange,
  onSelectMonth,
  onStep,
  indexOpen,
  onToggleIndex,
  reduceMotion,
}: TopBarProps) {
  const canStep = totalCount > 1;
  const activeMonthRef = useRef<HTMLButtonElement | null>(null);

  // 모바일 가로 스크롤 스트립에서 활성 월을 가운데로 자연스럽게 정렬
  useEffect(() => {
    if (window.innerWidth >= 768) return;
    activeMonthRef.current?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }, [activeMonth, year, reduceMotion]);

  const yearSelect = (
    <div className="relative shrink-0">
      <select
        aria-label="연도 선택"
        className="totw-select min-h-8 rounded-lg bg-white/5 pl-2.5 pr-6 py-1 font-mono text-xs font-semibold text-paper ring-1 ring-white/10 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:pl-3 sm:pr-7 sm:text-sm"
        value={year}
        onChange={(e) => {
          onYearChange(Number(e.target.value));
        }}
      >
        {years.map((y) => (
          <option key={y.year} value={y.year} className="bg-panel text-paper">
            {y.year}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-paper-dim sm:right-2"
        aria-hidden="true"
      />
    </div>
  );

  const stepper = (
    <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
      <button
        type="button"
        onClick={() => onStep(-1)}
        disabled={!canStep}
        aria-label="이전 사건"
        title="이전 사건 (←)"
        className="pressable-sm inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-paper-dim transition-colors hover:bg-raised-panel hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>

      <span className="hidden min-w-[52px] text-center font-mono text-[11px] text-paper-dim sm:inline-block">
        {totalCount > 0 ? `${activeIndex + 1}/${totalCount}` : '0/0'}
      </span>

      <button
        type="button"
        onClick={() => onStep(1)}
        disabled={!canStep}
        aria-label="다음 사건"
        title="다음 사건 (→)"
        className="pressable-sm inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-paper-dim transition-colors hover:bg-raised-panel hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronRight className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <header className="shrink-0 border-b border-white/10 bg-ink">
      {/* 단일 DOM 반응형 헤더: DOM 순서와 시각적 순서 [연도 선택 -> 월별 이동 -> 스텝퍼 -> 인덱스] 일치 */}
      <div className="flex flex-wrap items-center xl:h-14 xl:flex-nowrap xl:gap-2.5 xl:px-4">
        {/* 1행 (<xl) / 좌측 영역 (xl+): 브랜드 + 연도 선택 */}
        <div className="totw-header-row1 flex h-11 w-full items-center justify-between gap-2 px-3 sm:h-12 sm:gap-3 sm:px-4 xl:h-auto xl:w-auto xl:justify-start xl:gap-2.5 xl:px-0">
          <div className="flex min-w-0 shrink-0 items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt="TOTW — Turn of the World"
              className="h-7 w-7 shrink-0"
              draggable={false}
            />
            <span className="truncate font-display text-[15px] font-semibold tracking-tight text-paper lg:text-base">
              Turn of the World
            </span>
          </div>

          <span className="hidden h-5 w-px shrink-0 bg-outline-variant xl:inline-block" aria-hidden="true" />
          {yearSelect}
        </div>

        {/* 2행 (<xl) / 우측 영역 (xl+): 월별 이동 + 이전/다음 스텝퍼 + 인덱스 */}
        <div className="totw-header-row2 flex h-10 w-full min-w-0 items-center gap-1.5 border-t border-white/[0.07] px-2.5 sm:h-11 sm:gap-2.5 sm:px-4 xl:h-auto xl:w-auto xl:flex-1 xl:gap-2.5 xl:border-t-0 xl:px-0">
          <nav
            aria-label="월별 이동"
            data-month-scroll
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto md:grid md:grid-cols-12 md:gap-0.5 md:overflow-visible"
          >
            {months.map((month) => {
              const isActive = month.month === activeMonth;
              const startIdx = monthStartIndices[month.month - 1] ?? -1;
              const disabled = startIdx < 0;
              return (
                <button
                  key={`${year}-${month.month}`}
                  ref={isActive ? activeMonthRef : undefined}
                  type="button"
                  disabled={disabled}
                  aria-label={`${month.month}월 첫 사건으로 이동`}
                  aria-current={isActive ? 'date' : undefined}
                  title={
                    disabled
                      ? `${month.month}월 (등록된 사건 없음)`
                      : `${month.month}월 · ${month.themeLine}`
                  }
                  onClick={() => {
                    if (startIdx >= 0) onSelectMonth(startIdx);
                  }}
                  className={`relative flex h-8 shrink-0 items-center justify-center gap-1 rounded-full px-2.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-25 md:min-w-0 md:px-0.5 lg:px-1 ${
                    isActive
                      ? 'bg-white/[0.08] font-semibold text-paper md:bg-transparent'
                      : 'text-paper-dim hover:bg-white/[0.04] hover:text-paper'
                  }`}
                >
                  {isActive && (
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#ee5a36]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="whitespace-nowrap">{month.month}월</span>
                </button>
              );
            })}
          </nav>

          <span className="h-4 w-px shrink-0 bg-outline-variant xl:h-5" aria-hidden="true" />
          {stepper}
          <span className="h-4 w-px shrink-0 bg-outline-variant xl:h-5" aria-hidden="true" />

          {/* 전체 인덱스 */}
          <button
            type="button"
            onClick={onToggleIndex}
            aria-pressed={indexOpen}
            aria-label="전체 연대기 인덱스 열기"
            title="전체 인덱스 (G)"
            className={`pressable pressable-sm inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-medium ring-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:w-auto sm:gap-1.5 sm:px-3 ${
              indexOpen
                ? 'bg-paper text-ink ring-paper'
                : 'bg-white/5 text-paper ring-white/10 hover:bg-white/10'
            }`}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">인덱스</span>
          </button>
        </div>
      </div>
    </header>
  );
}
