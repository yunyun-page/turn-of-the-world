import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { MonthMeta } from '../types/chronicle';

interface TimelineDockProps {
  year: number;
  months: MonthMeta[];
  activeMonth: number;
  monthStartIndices: number[];
  activeIndex: number;
  totalCount: number;
  onSelectMonth: (monthStartIndex: number) => void;
  onStep: (delta: number) => void;
}

export function TimelineDock({
  year,
  months,
  activeMonth,
  monthStartIndices,
  activeIndex,
  totalCount,
  onSelectMonth,
  onStep,
}: TimelineDockProps) {
  const canStep = totalCount > 1;

  return (
    <footer className="totw-dock flex h-12 shrink-0 items-center border-t border-outline-variant bg-ink px-2 sm:h-14 sm:gap-3 sm:px-4">
      <button
        type="button"
        onClick={() => onStep(-1)}
        disabled={!canStep}
        aria-label="이전 사건"
        title="이전 사건 (←)"
        className="pressable-sm hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-paper-dim transition-colors hover:bg-raised-panel hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30 sm:inline-flex"
      >
        <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>

      {/* 단일 12개월 네비게이션 바 (슬라이더·주차·고정 페이지 없음) */}
      <nav
        aria-label="월별 이동"
        className="grid flex-1 grid-cols-12 items-center sm:gap-1"
      >
        {months.map((month) => {
          const isActive = month.month === activeMonth;
          const startIdx = monthStartIndices[month.month - 1] ?? -1;
          const disabled = startIdx < 0;
          return (
            <button
              key={`${year}-${month.month}`}
              type="button"
              disabled={disabled}
              aria-label={`${month.month}월 첫 사건으로 이동`}
              aria-current={isActive ? 'date' : undefined}
              title={disabled ? `${month.month}월 (해당 카테고리 없음)` : `${month.month}월 · ${month.themeLine}`}
              onClick={() => {
                if (startIdx >= 0) onSelectMonth(startIdx);
              }}
              className={`relative flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-full text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-25 sm:h-8 ${
                isActive
                  ? 'font-semibold text-paper'
                  : 'text-paper-dim hover:bg-white/[0.04] hover:text-paper'
              }`}
            >
              {isActive && (
                <span
                  className="hidden h-1.5 w-1.5 shrink-0 rounded-full bg-[#ee5a36] sm:inline-block"
                  aria-hidden="true"
                />
              )}
              <span className="hidden sm:inline">{month.month}월</span>
              <span
                className={`sm:hidden ${
                  isActive ? 'underline decoration-[#ee5a36] decoration-2 underline-offset-4' : ''
                }`}
              >
                {month.month}
              </span>
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => onStep(1)}
        disabled={!canStep}
        aria-label="다음 사건"
        title="다음 사건 (→)"
        className="pressable-sm hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-paper-dim transition-colors hover:bg-raised-panel hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30 sm:inline-flex"
      >
        <ChevronRight className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>

      <span className="hidden min-w-[68px] shrink-0 text-right font-mono text-[11px] text-paper-dim md:inline-block">
        {totalCount > 0 ? `${activeIndex + 1} / ${totalCount}` : '0 / 0'}
      </span>
    </footer>
  );
}
