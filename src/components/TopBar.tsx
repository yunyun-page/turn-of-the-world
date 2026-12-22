import { ChevronDown, LayoutGrid, Pause, Play } from 'lucide-react';
import { CATEGORY_META, CATEGORY_ORDER } from '../lib/category';
import { formatDisplayDate } from '../lib/chronicleStream';
import type { CategoryId, YearIndex } from '../types/chronicle';

export type CategoryFilter = CategoryId | 'all';

interface TopBarProps {
  years: YearIndex[];
  year: number;
  activeMonth: number;
  activeDate?: string;
  monthTheme?: string;
  monthAccent: string;
  onYearChange: (year: number) => void;
  category: CategoryFilter;
  onCategoryChange: (category: CategoryFilter) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  indexOpen: boolean;
  onToggleIndex: () => void;
}

const selectClass =
  'appearance-none rounded-lg bg-white/5 pl-2.5 pr-7 py-1.5 text-xs font-medium text-paper ring-1 ring-white/10 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:pl-3 sm:pr-8 sm:text-sm';

export function TopBar({
  years,
  year,
  activeMonth,
  activeDate,
  monthTheme,
  monthAccent,
  onYearChange,
  category,
  onCategoryChange,
  isPlaying,
  onTogglePlay,
  indexOpen,
  onToggleIndex,
}: TopBarProps) {
  return (
    <header className="totw-header flex h-14 shrink-0 items-center gap-2 border-b border-white/10 bg-ink px-3 sm:gap-3 sm:px-4">
      {/* 브랜드 */}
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

      {/* 연도 선택기 */}
      <div className="relative shrink-0">
        <select
          aria-label="연도 선택"
          className={selectClass}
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
          className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-paper-dim sm:h-4 sm:w-4"
          aria-hidden="true"
        />
      </div>

      {/* 현재 시점 스탬프 (넓은 데스크톱) */}
      <div className="hidden min-w-0 items-center gap-2 border-l border-white/10 pl-3 xl:flex">
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: monthAccent }}
          aria-hidden="true"
        />
        <span className="shrink-0 text-[11px] font-semibold text-paper">
          {activeMonth}월
        </span>
        {activeDate && (
          <span className="shrink-0 font-mono text-[11px] text-paper-dim">
            {formatDisplayDate(activeDate)}
          </span>
        )}
        {monthTheme && (
          <span className="max-w-52 truncate text-xs text-paper-dim">
            {monthTheme}
          </span>
        )}
      </div>

      <div className="flex-1" />

      {/* 카테고리 필터 (모바일·데스크톱 공통) */}
      <div className="relative shrink-0">
        <select
          aria-label="카테고리 필터"
          className={`${selectClass} max-w-[110px] truncate sm:max-w-none`}
          value={category}
          onChange={(e) => {
            onCategoryChange(e.target.value as CategoryFilter);
            e.currentTarget.blur();
          }}
        >
          <option value="all" className="bg-panel text-paper">
            전체
          </option>
          {CATEGORY_ORDER.map((id) => (
            <option key={id} value={id} className="bg-panel text-paper">
              {CATEGORY_META[id].label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-paper-dim sm:h-4 sm:w-4"
          aria-hidden="true"
        />
      </div>

      {/* 자동 재생 */}
      <button
        type="button"
        onClick={onTogglePlay}
        aria-pressed={isPlaying}
        aria-label={isPlaying ? '자동 재생 일시정지' : '자동 재생 시작'}
        title="자동 재생 (Space)"
        className={`pressable pressable-sm inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-medium ring-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5 ${
          isPlaying
            ? 'bg-paper text-ink ring-paper'
            : 'bg-white/5 text-paper ring-white/10 hover:bg-white/10'
        }`}
      >
        {isPlaying ? (
          <Pause className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Play className="h-4 w-4" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{isPlaying ? '일시정지' : '자동재생'}</span>
      </button>

      {/* 월별 인덱스 */}
      <button
        type="button"
        onClick={onToggleIndex}
        aria-pressed={indexOpen}
        aria-label="월별 인덱스 열기"
        title="월별 인덱스 (G)"
        className={`pressable pressable-sm inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-medium ring-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5 ${
          indexOpen
            ? 'bg-paper text-ink ring-paper'
            : 'bg-white/5 text-paper ring-white/10 hover:bg-white/10'
        }`}
      >
        <LayoutGrid className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">인덱스</span>
      </button>
    </header>
  );
}
