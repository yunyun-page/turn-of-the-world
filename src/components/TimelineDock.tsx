import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import type { MonthMeta, YearIndex } from '../types/chronicle';

interface TimelineDockProps {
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
  reduceMotion: boolean;
}

export function TimelineDock({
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
  reduceMotion,
}: TimelineDockProps) {
  const canStep = totalCount > 1;
  const activeMonthRef = useRef<HTMLButtonElement | null>(null);

  // 모바일 가로 스크롤 스트립에서 활성 월을 가운데로 자연스럽게 정렬
  useEffect(() => {
    if (window.innerWidth >= 1024) return;
    activeMonthRef.current?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }, [activeMonth, year, reduceMotion]);

  return (
    <footer className="totw-dock flex h-14 shrink-0 items-center gap-2 border-t border-outline-variant bg-ink px-2.5 sm:gap-3 sm:px-4">
      {/* 좌측: 연도 선택기 */}
      <div className="relative shrink-0">
        <select
          aria-label="연도 선택"
          className="totw-select min-h-8 rounded-lg bg-white/5 pl-2.5 pr-6 py-1 font-mono text-xs font-semibold text-paper ring-1 ring-white/10 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:pl-3 sm:pr-7 sm:text-sm"
          value={year}
          onChange={(e) => {
            onYearChange(Number(e.target.value));
            e.currentTarget.blur();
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

      <span className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden="true" />

      {/* 중앙: 1월~12월 (모바일 가로 스와이프 스트립 / 데스크톱 12열 전체 표시) */}
      <nav
        aria-label="월별 이동"
        data-month-scroll
        className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto lg:grid lg:grid-cols-12 lg:overflow-visible"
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
              title={disabled ? `${month.month}월 (해당 카테고리 없음)` : `${month.month}월 · ${month.themeLine}`}
              onClick={() => {
                if (startIdx >= 0) onSelectMonth(startIdx);
              }}
              className={`relative flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-25 lg:min-w-0 lg:px-1 ${
                isActive
                  ? 'bg-white/[0.08] font-semibold text-paper lg:bg-transparent'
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

      <span className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden="true" />

      {/* 우측: 이전/다음 스텝퍼 + 진행 카운터 묶음 */}
      <div className="flex shrink-0 items-center gap-1">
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

        <span className="hidden min-w-[54px] text-center font-mono text-[11px] text-paper-dim sm:inline-block">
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
    </footer>
  );
}
