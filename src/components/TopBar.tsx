import { memo, useEffect, useRef } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Keyboard, LayoutGrid, Play, Pause, Share2 } from 'lucide-react';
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
  shortcutsEnabled: boolean;
  onToggleShortcuts: () => void;
  reduceMotion: boolean;
  autoPlay?: boolean;
  onToggleAutoPlay?: () => void;
  shareUrl?: string | null;
  onShare?: () => void;
  shareMessage?: string | null;
  /** 연대기 스크러버: 전체 사건 인덱스로 직접 점프 */
  onScrub?: (index: number) => void;
}

export const TopBar = memo(function TopBar({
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
  shortcutsEnabled,
  onToggleShortcuts,
  reduceMotion,
  autoPlay = false,
  onToggleAutoPlay,
  shareUrl = null,
  onShare,
  shareMessage = null,
  onScrub,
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
        className="totw-select min-h-8 rounded-lg bg-panel pl-2.5 pr-6 py-1 font-mono text-xs font-semibold text-paper ring-1 ring-outline transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:pl-3 sm:pr-7 sm:text-sm"
        value={year}
        onChange={(e) => {
          onYearChange(Number(e.currentTarget.value));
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
  );

  const stepper = (
    <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
      <button
        type="button"
        onClick={() => onStep(-1)}
        disabled={!canStep}
        aria-label="이전 사건"
        title="이전 사건 (←)"
        className="pressable-sm inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-full p-1 text-paper-dim transition-colors hover:bg-raised-panel hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronLeft className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
      </button>

      <span className="hidden min-w-[3.25rem] text-center font-mono text-xs text-paper-dim sm:inline-block">
        {totalCount > 0 ? `${activeIndex + 1}/${totalCount}` : '0/0'}
      </span>

      <button
        type="button"
        onClick={() => onStep(1)}
        disabled={!canStep}
        aria-label="다음 사건"
        title="다음 사건 (→)"
        className="pressable-sm inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-full p-1 text-paper-dim transition-colors hover:bg-raised-panel hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronRight className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <header className="totw-topbar shrink-0 border-b border-white/10 bg-ink/95 backdrop-blur-md">
      {/* 단일 DOM 반응형 헤더: DOM 순서와 시각적 순서 [연도 선택 -> 월별 이동 -> 스텝퍼 -> 단축키/인덱스] 일치 */}
      <div className="flex flex-wrap items-center xl:min-h-14 xl:flex-nowrap xl:gap-2.5 xl:px-4">
        {/* 1행 (<xl) / 좌측 영역 (xl+): 브랜드 + 연도 선택 */}
        <div className="totw-header-row1 flex min-h-11 w-full flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:min-h-12 sm:gap-3 sm:px-4 xl:h-auto xl:w-auto xl:justify-start xl:gap-2.5 xl:px-0 xl:py-0">
          <div className="flex min-w-0 shrink-0 items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt="TOTW — Turn of the World"
              className="h-7 w-7 shrink-0"
              draggable={false}
            />
            <span className="font-display text-sm font-semibold tracking-tight text-paper lg:text-base">
              Turn of the World
            </span>
          </div>

          <span className="hidden h-5 w-px shrink-0 bg-outline-variant xl:inline-block" aria-hidden="true" />
          {yearSelect}
        </div>

        {/* 2행 (<xl) / 우측 영역 (xl+): 월별 이동 + 이전/다음 스텝퍼 + 단축키 토글 + 인덱스 */}
        <div className="totw-header-row2 flex min-h-10 w-full min-w-0 flex-wrap items-center gap-1.5 border-t border-white/[0.07] px-2 py-1 sm:min-h-11 sm:gap-2.5 sm:px-4 xl:h-auto xl:w-auto xl:flex-1 xl:flex-nowrap xl:gap-2.5 xl:border-t-0 xl:px-0 xl:py-0">
          <nav
            aria-label="월별 이동"
            data-month-scroll
            className="no-scrollbar flex min-w-[5rem] flex-1 items-center gap-1 overflow-x-auto md:flex-wrap md:justify-between md:gap-0.5 md:overflow-visible xl:flex-nowrap"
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
                  className={`relative flex min-h-8 shrink-0 items-center justify-center gap-1 rounded-full px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-25 md:min-w-0 md:px-1.5 ${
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
          {onScrub && totalCount > 1 && (
            <input
              type="range"
              min={0}
              max={totalCount - 1}
              value={activeIndex}
              onChange={(e) => onScrub(Number(e.currentTarget.value))}
              aria-label="연대기 사건 스크러버"
              title={`${activeIndex + 1}/${totalCount} — 드래그하여 사건 이동`}
              className="totw-range hidden h-8 w-24 shrink-0 cursor-pointer accent-[#ee5a36] sm:block xl:w-32"
            />
          )}
          <span className="h-4 w-px shrink-0 bg-outline-variant xl:h-5" aria-hidden="true" />

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* 자동 재생(슬라이드쇼) 토글 */}
            {onToggleAutoPlay && (
              <button
                type="button"
                onClick={onToggleAutoPlay}
                aria-pressed={autoPlay}
                aria-label={autoPlay ? '자동 재생 일시정지' : '자동 재생 시작'}
                title={autoPlay ? '자동 재생 일시정지 (Space)' : '자동 재생 (Space)'}
                disabled={!canStep}
                className={`pressable pressable-sm inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-lg px-2 py-1 text-sm font-medium ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30 ${
                  autoPlay
                    ? 'bg-paper text-ink ring-paper'
                    : 'bg-panel text-paper ring-outline hover:bg-white/10'
                }`}
              >
                {autoPlay ? (
                  <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>
            )}

            {/* 단일 키 단축키(G, F) 토글 */}
            <button
              type="button"
              onClick={onToggleShortcuts}
              aria-pressed={shortcutsEnabled}
              aria-label="키보드 단축키 (G, F)"
              title={
                shortcutsEnabled
                  ? '단축키 켜짐 (G: 인덱스, F: 사진 확대) — 클릭하여 끄기'
                  : '단축키 꺼짐 (G, F 비활성) — 클릭하여 켜기'
              }
              className={`pressable pressable-sm relative inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-lg px-2 py-1 text-sm font-medium ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper ${
                shortcutsEnabled
                  ? 'bg-panel text-paper ring-outline hover:bg-white/10'
                  : 'bg-transparent text-paper-dim ring-outline hover:bg-panel hover:text-paper'
              }`}
            >
              <Keyboard className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!shortcutsEnabled && (
                <span
                  className="pointer-events-none absolute h-[1.5px] w-5 -rotate-45 rounded-full bg-current"
                  aria-hidden="true"
                />
              )}
            </button>

            {/* 현재 사건 공유 */}
            {onShare && (
              <button
                type="button"
                onClick={onShare}
                disabled={!shareUrl}
                aria-label="현재 사건 링크 공유"
                title={
                  shareMessage ?? (shareUrl ? '현재 사건 링크 공유' : '공유할 사건이 없습니다')
                }
                className="pressable pressable-sm inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-lg bg-panel px-2 py-1 text-sm font-medium text-paper ring-1 ring-outline transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30"
              >
                <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}

            {/* 전체 인덱스 */}
            <button
              type="button"
              onClick={onToggleIndex}
              aria-haspopup="dialog"
              aria-expanded={indexOpen}
              aria-label="전체 연대기 인덱스 열기"
              title={shortcutsEnabled ? '전체 인덱스 (G)' : '전체 인덱스'}
              className={`pressable pressable-sm inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-lg px-2 py-1 text-sm font-medium ring-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:w-auto sm:gap-1.5 sm:px-3 ${
                indexOpen
                  ? 'bg-paper text-ink ring-paper'
                  : 'bg-panel text-paper ring-outline hover:bg-white/10'
              }`}
            >
              <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">인덱스</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
});
