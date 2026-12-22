import { useCallback, useState } from 'react';
import type { MonthMeta, WeekEntry } from '../types/chronicle';

interface TimelineDockProps {
  year: number;
  months: MonthMeta[];
  weeks: WeekEntry[];
  week: number;
  monthStarts: number[];
  onWeekChange: (week: number) => void;
}

export function TimelineDock({
  year,
  months,
  weeks,
  week,
  monthStarts,
  onWeekChange,
}: TimelineDockProps) {
  const [hoverWeek, setHoverWeek] = useState<number | null>(null);
  const current = weeks[week - 1];
  const currentMonthMeta = months[(current?.month ?? 1) - 1];
  const accent = currentMonthMeta?.accentColor ?? '#e8e3d8';
  const preview = hoverWeek !== null ? weeks[hoverWeek - 1] : null;
  const previewLead = preview?.issues.find((i) => i.priority === 'lead') ?? preview?.issues[0];
  const activeMonth = current?.month ?? 1;

  const updateHover = useCallback(
    (e: React.MouseEvent<HTMLInputElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width === 0) return;
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      setHoverWeek(Math.min(weeks.length, 1 + Math.round(ratio * (weeks.length - 1))));
    },
    [weeks.length],
  );

  const fillPct = weeks.length > 1 ? ((week - 1) / (weeks.length - 1)) * 100 : 0;
  const previewPct =
    hoverWeek !== null && weeks.length > 1 ? ((hoverWeek - 1) / (weeks.length - 1)) * 100 : 0;

  return (
    <footer className="totw-dock flex h-20 shrink-0 flex-col justify-center gap-1 border-t border-white/10 bg-ink px-3 py-1.5 sm:px-4">
      {/* 월 챕터 네비게이션 */}
      <nav
        aria-label="월별 이동"
        className="totw-dock-months grid shrink-0 grid-cols-12 gap-1"
      >
        {months.map((month) => {
          const isActive = month.month === activeMonth;
          const firstWeek = monthStarts[month.month - 1] ?? 1;
          return (
            <button
              key={`${year}-${month.month}`}
              type="button"
              aria-label={`${month.month}월 첫 주로 이동`}
              aria-current={isActive ? 'date' : undefined}
              title={`${month.month}월 · ${month.themeLine}`}
              onClick={() => {
                setHoverWeek(null);
                onWeekChange(firstWeek);
              }}
              className={`pressable-sm flex h-7 min-w-0 items-center justify-center gap-1 rounded-control px-0.5 font-mono text-[10px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:text-[11px] ${
                isActive
                  ? 'bg-raised-panel font-semibold ring-1 ring-outline'
                  : 'text-paper-dim hover:bg-panel hover:text-paper'
              }`}
              style={
                isActive
                  ? {
                      color: month.accentColor,
                      ['--tw-ring-color' as string]: `${month.accentColor}66`,
                    }
                  : undefined
              }
            >
              <span
                className="hidden h-1 w-1 shrink-0 rounded-full opacity-60 sm:block"
                style={{ backgroundColor: month.accentColor }}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{month.month}월</span>
              <span className="sm:hidden">{month.month}</span>
            </button>
          );
        })}
      </nav>

      {/* 주차 스크러버 */}
      <div className="flex items-center gap-2">
        <span className="w-8 shrink-0 text-center font-mono text-[10px] text-paper-dim">
          W01
        </span>
        <div className="relative flex min-w-0 flex-1 items-center">
          {/* 호버/포커스 시에만 월 버튼 위쪽에 툴팁 표시 (라벨·월 버튼과 완전 분리) */}
          {preview && (
            <div
              className="pointer-events-none absolute bottom-full z-30 mb-10 hidden -translate-x-1/2 sm:block"
              style={{
                left: `clamp(120px, ${previewPct}%, calc(100% - 120px))`,
              }}
            >
              <span className="block max-w-[260px] truncate rounded-control bg-raised-panel px-2.5 py-1 text-center shadow-xl ring-1 ring-outline">
                <span className="font-mono text-[11px] font-bold text-paper">
                  {preview.code}
                </span>{' '}
                <span className="font-mono text-[10px] text-paper-dim">{preview.dateRange}</span>
                {previewLead && (
                  <>
                    <span className="mx-1 text-white/30">·</span>
                    <span className="text-[11px] text-paper/85">{previewLead.headline}</span>
                  </>
                )}
              </span>
            </div>
          )}

          <input
            type="range"
            className="totw-range w-full"
            min={1}
            max={weeks.length}
            step={1}
            value={week}
            aria-label="주차 선택"
            aria-valuetext={`${current?.code ?? ''} ${current?.dateRange ?? ''}`}
            style={
              {
                '--accent': accent,
                '--fill': `${fillPct}%`,
              } as React.CSSProperties
            }
            onChange={(e) => onWeekChange(Number(e.target.value))}
            onMouseMove={updateHover}
            onMouseLeave={() => setHoverWeek(null)}
            onFocus={() => setHoverWeek(week)}
            onBlur={() => setHoverWeek(null)}
          />
        </div>
        <span className="w-8 shrink-0 text-center font-mono text-[10px] text-paper-dim">
          W{String(weeks.length).padStart(2, '0')}
        </span>
        <span
          className="w-10 shrink-0 text-right font-mono text-xs font-bold sm:w-14 sm:text-sm"
          style={{ color: accent }}
        >
          {current?.code}
        </span>
      </div>
    </footer>
  );
}
