import { memo, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  Keyboard,
  LayoutGrid,
  Play,
  Pause,
  Share2,
} from 'lucide-react';
import { CATEGORY_META, CATEGORY_ORDER, isCategoryId } from '../lib/category';
import { t } from '../lib/i18n';
import type { CategoryId, MonthMeta, YearIndex } from '../types/chronicle';

type ScrubScale = 'event' | 'week' | 'month';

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
  /** 연대기 스크러버: 뷰 공간의 사건 위치로 직접 점프 */
  onScrub?: (index: number) => void;
  /** 현재 카테고리 필터 (null = 전체) */
  categoryFilter?: CategoryId | null;
  onCategoryFilterChange?: (category: CategoryId | null) => void;
  /** 연도 소개(인트로·테마·크레딧) 모달 열기 */
  onOpenIntro?: () => void;
  /** 현재 사건의 ISO 주차 (주 단위 스크러버 표시용) */
  activeWeek?: number;
  /** 주차별 첫 사건의 뷰 공간 위치 (-1 = 해당 주에 사건 없음) */
  weekStartIndices?: number[];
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
  categoryFilter = null,
  onCategoryFilterChange,
  onOpenIntro,
  activeWeek = 1,
  weekStartIndices = [],
}: TopBarProps) {
  const canStep = totalCount > 1;
  const activeMonthRef = useRef<HTMLButtonElement | null>(null);
  const [scrubScale, setScrubScale] = useState<ScrubScale>('event');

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
        aria-label={t('nav.yearSelect')}
        className="totw-select min-h-8 touch-manipulation rounded-lg bg-panel pl-2.5 pr-6 py-1 font-mono text-xs font-semibold text-paper ring-1 ring-outline transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper pointer-coarse:min-h-11 sm:pl-3 sm:pr-7 sm:text-sm"
        value={year}
        onChange={(e) => {
          onYearChange(Number(e.currentTarget.value));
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

  const categorySelect = onCategoryFilterChange && (
    <div className="relative shrink-0">
      <select
        aria-label={t('nav.categoryFilterLabel')}
        className="totw-select min-h-8 touch-manipulation rounded-lg bg-panel pl-2.5 pr-6 py-1 text-xs font-semibold text-paper ring-1 ring-outline transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper pointer-coarse:min-h-11 sm:pl-3 sm:pr-7 sm:text-sm"
        value={categoryFilter ?? ''}
        onChange={(e) => {
          const next = e.currentTarget.value;
          onCategoryFilterChange(isCategoryId(next) ? next : null);
        }}
      >
        <option value="" className="bg-panel text-paper">
          {t('nav.categoryAll')}
        </option>
        {CATEGORY_ORDER.map((category) => (
          <option key={category} value={category} className="bg-panel text-paper">
            {CATEGORY_META[category].label}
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
        aria-label={t('nav.prevIssue')}
        title={t('nav.prevIssueTitle')}
        className="pressable-sm inline-flex min-h-8 min-w-8 shrink-0 touch-manipulation items-center justify-center rounded-full p-1 text-paper-dim transition-colors hover:bg-raised-panel hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
      >
        <ChevronLeft className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
      </button>

      <span
        data-testid="step-counter"
        className="hidden min-w-[3.25rem] text-center font-mono text-xs text-paper-dim sm:inline-block"
      >
        {totalCount > 0
          ? t('nav.stepCounter', { current: activeIndex + 1, total: totalCount })
          : t('nav.stepCounter', { current: 0, total: 0 })}
      </span>

      <button
        type="button"
        onClick={() => onStep(1)}
        disabled={!canStep}
        aria-label={t('nav.nextIssue')}
        title={t('nav.nextIssueTitle')}
        className="pressable-sm inline-flex min-h-8 min-w-8 shrink-0 touch-manipulation items-center justify-center rounded-full p-1 text-paper-dim transition-colors hover:bg-raised-panel hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
      >
        <ChevronRight className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
      </button>
    </div>
  );

  const weekCount = weekStartIndices.length;
  const scrubRange =
    scrubScale === 'week'
      ? {
          min: 1,
          max: Math.max(1, weekCount),
          value: Math.min(Math.max(1, activeWeek), Math.max(1, weekCount)),
          title: t('nav.scrubberWeekTitle', { week: activeWeek }),
          jump: (value: number) => {
            const target = weekStartIndices[value - 1] ?? -1;
            if (target >= 0) onScrub?.(target);
          },
        }
      : scrubScale === 'month'
        ? {
            min: 1,
            max: 12,
            value: activeMonth,
            title: t('nav.scrubberMonthTitle', { month: activeMonth }),
            jump: (value: number) => {
              const target = monthStartIndices[value - 1] ?? -1;
              if (target >= 0) onScrub?.(target);
            },
          }
        : {
            min: 0,
            max: Math.max(0, totalCount - 1),
            value: activeIndex,
            title: t('nav.scrubberTitle', { current: activeIndex + 1, total: totalCount }),
            jump: (value: number) => onScrub?.(value),
          };

  return (
    <header className="totw-topbar shrink-0 border-b border-white/10 bg-ink/95 backdrop-blur-md">
      {/* 단일 DOM 반응형 헤더: DOM 순서와 시각적 순서 [연도 선택 -> 월별 이동 -> 스텝퍼 -> 단축키/인덱스] 일치 */}
      <div className="flex flex-wrap items-center xl:min-h-14 xl:flex-nowrap xl:gap-2.5 xl:px-4">
        {/* 1행 (<xl) / 좌측 영역 (xl+): 브랜드 + 연도 선택 + 카테고리 필터 + 연도 소개 */}
        <div className="totw-header-row1 flex min-h-11 w-full flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:min-h-12 sm:gap-3 sm:px-4 xl:h-auto xl:w-auto xl:justify-start xl:gap-2.5 xl:px-0 xl:py-0">
          <div className="flex min-w-0 shrink-0 items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 shrink-0"
              draggable={false}
            />
            <span
              translate="no"
              className="whitespace-nowrap font-display text-sm font-semibold tracking-tight text-paper lg:text-base"
            >
              Turn of the World
            </span>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
            {yearSelect}
            {categorySelect}
            {onOpenIntro && (
              <button
                type="button"
                onClick={onOpenIntro}
                aria-haspopup="dialog"
                aria-label={t('nav.introLabel')}
                title={t('nav.introLabel')}
                className="pressable pressable-sm inline-flex min-h-8 min-w-8 shrink-0 touch-manipulation items-center justify-center rounded-lg bg-panel px-2 py-1 text-sm font-medium text-paper ring-1 ring-outline transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              >
                <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* 2행 (<xl) / 우측 영역 (xl+): 월별 이동 + 이전/다음 스텝퍼 + 단축키 토글 + 인덱스 */}
        <div className="totw-header-row2 flex min-h-10 w-full min-w-0 flex-wrap items-center gap-1.5 border-t border-white/[0.07] px-2 py-1 sm:min-h-11 sm:gap-2.5 sm:px-4 xl:h-auto xl:w-auto xl:flex-1 xl:flex-nowrap xl:gap-2.5 xl:border-t-0 xl:px-0 xl:py-0">
          <nav
            aria-label={t('nav.monthsLabel')}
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
                  aria-label={t('nav.monthJumpLabel', { month: month.month })}
                  aria-current={isActive ? 'date' : undefined}
                  title={
                    disabled
                      ? t('nav.monthEmptyTitle', { month: month.month })
                      : t('nav.monthThemeTitle', { month: month.month, theme: month.themeLine })
                  }
                  onClick={() => {
                    if (startIdx >= 0) onSelectMonth(startIdx);
                  }}
                  className={`relative flex min-h-8 shrink-0 touch-manipulation items-center justify-center gap-1 rounded-full px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-25 pointer-coarse:min-h-11 md:min-w-0 md:px-1.5 ${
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
                  <span className="whitespace-nowrap">{t('nav.monthShort', { month: month.month })}</span>
                </button>
              );
            })}
          </nav>

          <span className="h-4 w-px shrink-0 bg-outline-variant xl:h-5" aria-hidden="true" />
          {stepper}
          {onScrub && totalCount > 1 && (
            <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
              <div
                role="group"
                aria-label={t('nav.scaleLabel')}
                className="hidden items-center gap-0.5 rounded-lg bg-panel p-0.5 ring-1 ring-outline lg:flex"
              >
                {(['event', 'week', 'month'] as const).map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    aria-pressed={scrubScale === scale}
                    onClick={() => setScrubScale(scale)}
                    className={`touch-manipulation rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper pointer-coarse:min-h-11 pointer-coarse:px-2.5 ${
                      scrubScale === scale
                        ? 'bg-paper text-ink'
                        : 'text-paper-dim hover:text-paper'
                    }`}
                  >
                    {scale === 'event'
                      ? t('nav.scaleEvent')
                      : scale === 'week'
                        ? t('nav.scaleWeek')
                        : t('nav.scaleMonth')}
                  </button>
                ))}
              </div>
              <input
                type="range"
                min={scrubRange.min}
                max={scrubRange.max}
                value={scrubRange.value}
                onChange={(e) => scrubRange.jump(Number(e.currentTarget.value))}
                aria-label={t('nav.scrubberLabel')}
                aria-valuetext={scrubRange.title}
                title={scrubRange.title}
                className="totw-range h-8 w-24 shrink-0 cursor-pointer accent-[#ee5a36] pointer-coarse:h-11 xl:w-32"
              />
            </div>
          )}
          <span className="h-4 w-px shrink-0 bg-outline-variant xl:h-5" aria-hidden="true" />

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* 자동 재생(슬라이드쇼) 토글 */}
            {onToggleAutoPlay && (
              <button
                type="button"
                onClick={onToggleAutoPlay}
                aria-label={autoPlay ? t('nav.autoPlayPause') : t('nav.autoPlayStart')}
                title={autoPlay ? t('nav.autoPlayPauseTitle') : t('nav.autoPlayStartTitle')}
                disabled={!canStep}
                className={`pressable pressable-sm inline-flex min-h-8 min-w-8 shrink-0 touch-manipulation items-center justify-center rounded-lg px-2 py-1 text-sm font-medium ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30 pointer-coarse:min-h-11 pointer-coarse:min-w-11 ${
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
              aria-label={t('nav.shortcutsToggleLabel')}
              title={shortcutsEnabled ? t('nav.shortcutsOnTitle') : t('nav.shortcutsOffTitle')}
              className={`pressable pressable-sm relative inline-flex min-h-8 min-w-8 shrink-0 touch-manipulation items-center justify-center rounded-lg px-2 py-1 text-sm font-medium ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper pointer-coarse:min-h-11 pointer-coarse:min-w-11 ${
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
                aria-label={t('nav.shareLabel')}
                title={
                  shareMessage ?? (shareUrl ? t('nav.shareTitle') : t('nav.shareUnavailable'))
                }
                className="pressable pressable-sm inline-flex min-h-8 min-w-8 shrink-0 touch-manipulation items-center justify-center rounded-lg bg-panel px-2 py-1 text-sm font-medium text-paper ring-1 ring-outline transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              >
                <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}

            {/* 전체 인덱스 */}
            <button
              type="button"
              onClick={onToggleIndex}
              disabled={totalCount === 0}
              aria-haspopup="dialog"
              aria-expanded={indexOpen}
              aria-label={t('nav.indexTitleShort')}
              title={
                totalCount === 0
                  ? t('nav.indexDisabledTitle')
                  : shortcutsEnabled
                    ? t('nav.indexTitleShortcut')
                    : t('nav.indexTitleShort')
              }
              className={`pressable pressable-sm inline-flex min-h-8 min-w-8 shrink-0 touch-manipulation items-center justify-center rounded-lg px-2 py-1 text-sm font-medium ring-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper pointer-coarse:min-h-11 pointer-coarse:min-w-11 sm:w-auto sm:gap-1.5 sm:px-3 ${
                indexOpen
                  ? 'bg-paper text-ink ring-paper'
                  : 'bg-panel text-paper ring-outline hover:bg-white/10'
              } disabled:cursor-not-allowed disabled:opacity-30`}
            >
              <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t('nav.indexTitleShort')}</span>
            </button>
          </div>
        </div>
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {shareMessage ?? ''}
      </span>
    </header>
  );
});
