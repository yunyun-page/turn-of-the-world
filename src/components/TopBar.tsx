import { ChevronDown, LayoutGrid, Pause, Play } from 'lucide-react';
import { CATEGORY_META, CATEGORY_ORDER } from '../lib/category';
import type { CategoryId } from '../types/chronicle';
import type { YearIndex } from '../types/chronicle';

export type CategoryFilter = CategoryId | 'all';

interface TopBarProps {
  years: YearIndex[];
  year: number;
  onYearChange: (year: number) => void;
  category: CategoryFilter;
  onCategoryChange: (category: CategoryFilter) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  indexOpen: boolean;
  onToggleIndex: () => void;
}

const selectClass =
  'appearance-none rounded-lg bg-white/5 pl-3 pr-8 py-1.5 text-sm font-medium text-paper outline-none ring-1 ring-white/10 transition hover:bg-white/10 focus:ring-white/30';

export function TopBar({
  years,
  year,
  onYearChange,
  category,
  onCategoryChange,
  isPlaying,
  onTogglePlay,
  indexOpen,
  onToggleIndex,
}: TopBarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-white/10 bg-ink px-3 sm:gap-3 sm:px-4">
      {/* 브랜드 */}
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="inline-flex shrink-0 items-center rounded-md border border-paper/60 px-1.5 py-0.5 font-mono text-xs font-bold tracking-widest text-paper">
          TOTW
        </span>
        <span className="hidden truncate font-display text-base font-semibold tracking-tight text-paper lg:inline">
          Turn of the World
        </span>
      </div>

      {/* 연도 선택기 */}
      <div className="relative shrink-0">
        <select
          aria-label="연도 선택"
          className={selectClass}
          value={year}
          onChange={(e) => onYearChange(Number(e.target.value))}
        >
          {years.map((y) => (
            <option key={y.year} value={y.year} className="bg-panel text-paper">
              {y.year}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-paper-dim"
          aria-hidden
        />
      </div>

      <div className="flex-1" />

      {/* 카테고리 필터 (모바일에서는 숨김 — 데스크톱 헤더 규칙) */}
      <div className="relative hidden shrink-0 md:block">
        <select
          aria-label="카테고리 필터"
          className={selectClass}
          value={category}
          onChange={(e) => onCategoryChange(e.target.value as CategoryFilter)}
        >
          <option value="all" className="bg-panel text-paper">
            전체 카테고리
          </option>
          {CATEGORY_ORDER.map((id) => (
            <option key={id} value={id} className="bg-panel text-paper">
              {CATEGORY_META[id].label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-paper-dim"
          aria-hidden
        />
      </div>

      {/* 자동 재생 */}
      <button
        type="button"
        onClick={onTogglePlay}
        aria-pressed={isPlaying}
        title="자동 재생 (Space)"
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ring-1 transition ${
          isPlaying
            ? 'bg-paper text-ink ring-paper'
            : 'bg-white/5 text-paper ring-white/10 hover:bg-white/10'
        }`}
      >
        {isPlaying ? (
          <Pause className="h-4 w-4" aria-hidden />
        ) : (
          <Play className="h-4 w-4" aria-hidden />
        )}
        <span className="hidden sm:inline">{isPlaying ? '일시정지' : '자동재생'}</span>
      </button>

      {/* 전체 인덱스 */}
      <button
        type="button"
        onClick={onToggleIndex}
        aria-pressed={indexOpen}
        title="전체 주차 인덱스 (G)"
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ring-1 transition ${
          indexOpen
            ? 'bg-paper text-ink ring-paper'
            : 'bg-white/5 text-paper ring-white/10 hover:bg-white/10'
        }`}
      >
        <LayoutGrid className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">인덱스</span>
      </button>
    </header>
  );
}
