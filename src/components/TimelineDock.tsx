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

      {/* 12개월 점프 (하단): 텍스트 없이 주차 비율 위치의 점으로만 표시 */}
      <nav aria-label="월 이동" className="relative mx-10 mt-0.5 h-6">
        {months.map((m) => {
          const active = current?.month === m.month;
          const monthWeeks = weeks.filter((w) => w.month === m.month);
          const centerWeek = monthWeeks.length
            ? (monthWeeks[0].week + monthWeeks[monthWeeks.length - 1].week) / 2
            : ((m.month - 0.5) / 12) * weeks.length;
          const leftPct =
            weeks.length > 1 ? ((centerWeek - 1) / (weeks.length - 1)) * 100 : 50;
          return (
            <button
              key={m.month}
              type="button"
              onClick={() => onMonthJump(m.month)}
              aria-pressed={active}
              aria-label={`${m.month}월로 이동`}
              title={`${m.title} — ${m.themeLine}`}
              className="absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full transition hover:bg-white/10"
              style={{ left: `${leftPct}%` }}
            >
              <span
                className={`rounded-full transition-all ${
                  active ? 'h-2.5 w-2.5 ring-2 ring-paper/70' : 'h-2 w-2 opacity-70'
                }`}
                style={{ backgroundColor: m.accentColor }}
                aria-hidden
              />
            </button>
          );
        })}
      </nav>
    </footer>
  );
}
