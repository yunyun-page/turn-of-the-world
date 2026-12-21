import { useCallback, useState } from 'react';
import type { MonthMeta, WeekEntry } from '../types/chronicle';

interface TimelineDockProps {
  months: MonthMeta[];
  weeks: WeekEntry[];
  week: number;
  onWeekChange: (week: number) => void;
  onMonthJump: (month: number) => void;
}

export function TimelineDock({
  months,
  weeks,
  week,
  onWeekChange,
  onMonthJump,
}: TimelineDockProps) {
  const [hoverWeek, setHoverWeek] = useState<number | null>(null);
  const current = weeks[week - 1];
  const currentMonthMeta = months[(current?.month ?? 1) - 1];
  const accent = currentMonthMeta?.accentColor ?? '#e8e3d8';
  const previewWeek = hoverWeek ?? week;
  const preview = weeks[previewWeek - 1];
  const previewLead = preview?.issues.find((i) => i.priority === 'lead') ?? preview?.issues[0];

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
    weeks.length > 1 ? ((previewWeek - 1) / (weeks.length - 1)) * 100 : 0;

  return (
    <footer className="flex h-20 shrink-0 flex-col border-t border-white/10 bg-ink px-3 pb-1.5 pt-1 sm:px-4">
      {/* 주차 스크러버 (상단) */}
      <div className="relative flex items-center gap-2 pt-5">
        {/* 호버/현재 주차 툴팁 프리뷰 */}
        {preview && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2"
            style={{
              left: `min(max(${previewPct}%, 124px), calc(100% - 124px))`,
            }}
          >
            <div className="flex max-w-[240px] flex-col items-center">
              <span className="max-w-[240px] truncate rounded-lg bg-panel-2 px-2.5 py-1 text-center shadow-lg ring-1 ring-white/15">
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
          </div>
        )}

        <span className="w-8 shrink-0 text-center font-mono text-[10px] text-paper-dim">
          W01
        </span>
        <input
          type="range"
          className="totw-range min-w-0 flex-1"
          min={1}
          max={weeks.length}
          step={1}
          value={week}
          aria-label="주차 선택"
          aria-valuetext={`${preview?.code ?? ''} ${preview?.dateRange ?? ''}`}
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
        <span className="w-8 shrink-0 text-center font-mono text-[10px] text-paper-dim">
          W{String(weeks.length).padStart(2, '0')}
        </span>
        <span
          className="hidden w-16 shrink-0 text-right font-mono text-sm font-bold sm:block"
          style={{ color: accent }}
        >
          {current?.code}
        </span>
      </div>

      {/* 12개월 점프 (하단) */}
      <nav aria-label="월 이동" className="mt-1 grid grid-cols-12 gap-1">
        {months.map((m) => {
          const active = current?.month === m.month;
          return (
            <button
              key={m.month}
              type="button"
              onClick={() => onMonthJump(m.month)}
              aria-pressed={active}
              title={`${m.title} — ${m.themeLine}`}
              className={`flex items-center justify-center gap-1 rounded-md py-0.5 text-[11px] font-medium transition sm:text-xs ${
                active ? 'font-bold text-ink' : 'text-paper-dim hover:bg-white/5 hover:text-paper'
              }`}
              style={active ? { backgroundColor: m.accentColor } : undefined}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: active ? '#0a0a0b' : m.accentColor }}
                aria-hidden
              />
              <span className="hidden sm:inline">{m.month}월</span>
              <span className="sm:hidden">{m.month}</span>
            </button>
          );
        })}
      </nav>
    </footer>
  );
}
