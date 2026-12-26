import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Keyboard, LayoutGrid } from 'lucide-react';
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
  shortcutsEnabled,
  onToggleShortcuts,
  reduceMotion,
}: TopBarProps) {
  const canStep = totalCount > 1;
  const activeMonthMobileRef = useRef<HTMLButtonElement | null>(null);

  // 모바일 가로 스크롤 스트립에서 활성 월을 가운데로 자연스럽게 정렬
  useEffect(() => {
    if (window.innerWidth >= 768) return;
    activeMonthMobileRef.current?.scrollIntoView({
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
      {/* 1행: 브랜드 + (xl 이상 통합 날짜 바) + 인덱스 */}
      <div className="totw-header-row1 flex h-12 items-center gap-2 px-3 sm:h-14 sm:gap-3 sm:px-4">
        <div className="flex min-w-0 shrink-0 items-center gap-2.5">
          <img
            src="/favicon.svg"
            alt="TOTW — Turn of the World"
            className="h-7 w-7 shrink-0"
            draggable={false}
          />
          <span className="hidden truncate font-display text-[15px] font-semibold tracking-tight text-paper sm:inline lg:text-base">
            Turn of the World
          </span>
        </div>

        {/* 데스크톱(xl+): 연도 · 1월~12월 · 이전/다음 스텝퍼를 상단 1행에 통합 */}
        <div className="hidden min-w-0 flex-1 items-center gap-2.5 xl:flex">
          <span className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden="true" />
          {yearSelect}

          <nav
            aria-label="월별 이동"
            className="grid min-w-0 flex-1 grid-cols-12 items-center gap-0.5"
          >
            {months.map((month) => {
              const isActive = month.month === activeMonth;
              const startIdx = monthStartIndices[month.month - 1] ?? -1;
              const disabled = startIdx < 0;
              return (
                <button
                  key={`${year}-xl-${month.month}`}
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
                  className={`relative flex h-8 min-w-0 items-center justify-center gap-1 rounded-full px-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-25 ${
                    isActive
                      ? 'font-semibold text-paper'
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
          {stepper}
          <span className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden="true" />
        </div>

        <div className="flex-1 xl:hidden" />

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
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
            className={`pressable pressable-sm relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-medium ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper ${
              shortcutsEnabled
                ? 'bg-panel text-paper ring-outline hover:bg-white/10'
                : 'bg-transparent text-paper-dim ring-outline hover:bg-panel hover:text-paper'
            }`}
          >
            <Keyboard className="h-4 w-4" aria-hidden="true" />
            {!shortcutsEnabled && (
              <span
                className="pointer-events-none absolute h-[1.5px] w-5 -rotate-45 rounded-full bg-current"
                aria-hidden="true"
              />
            )}
          </button>

          {/* 전체 인덱스 */}
          <button
            type="button"
            onClick={onToggleIndex}
            aria-haspopup="dialog"
            aria-expanded={indexOpen}
            aria-label="전체 연대기 인덱스 열기"
            title={shortcutsEnabled ? '전체 인덱스 (G)' : '전체 인덱스'}
            className={`pressable pressable-sm inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-medium ring-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:w-auto sm:gap-1.5 sm:px-3 ${
              indexOpen
                ? 'bg-paper text-ink ring-paper'
                : 'bg-panel text-paper ring-outline hover:bg-white/10'
            }`}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">인덱스</span>
          </button>
        </div>
      </div>

      {/* 2행 (모바일·태블릿, xl 미만): 상단에 통합된 연도 · 월 · 이전/다음 바 */}
      <div className="totw-header-row2 flex h-10 items-center gap-2 border-t border-white/[0.07] px-2.5 sm:h-11 sm:gap-3 sm:px-4 xl:hidden">
        {yearSelect}

        <span className="h-4 w-px shrink-0 bg-outline-variant" aria-hidden="true" />

        <nav
          aria-label="월별 이동"
          data-month-scroll
          className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto md:grid md:grid-cols-12 md:overflow-visible"
        >
          {months.map((month) => {
            const isActive = month.month === activeMonth;
            const startIdx = monthStartIndices[month.month - 1] ?? -1;
            const disabled = startIdx < 0;
            return (
              <button
                key={`${year}-sm-${month.month}`}
                ref={isActive ? activeMonthMobileRef : undefined}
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
                className={`relative flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-25 md:min-w-0 md:px-1 ${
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

        <span className="h-4 w-px shrink-0 bg-outline-variant" aria-hidden="true" />
        {stepper}
      </div>
    </header>
  );
}
