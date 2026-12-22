import { useCallback, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
  const activeMonth = current?.month ?? 1;
  const preview = hoverWeek !== null ? weeks[hoverWeek - 1] : null;
  const previewLead = preview?.issues.find((i) => i.priority === 'lead') ?? preview?.issues[0];

  const monthSpans = useMemo(() => {
    const counts = new Map<number, number>();
    for (const w of weeks) {
      counts.set(w.month, (counts.get(w.month) ?? 0) + 1);
    }
    return months.map((m) => ({
      ...m,
      span: Math.max(1, counts.get(m.month) ?? 4),
    }));
  }, [months, weeks]);

  const monthStartSet = useMemo(() => new Set(monthStarts), [monthStarts]);

  const updateHover = useCallback(
    (e: React.MouseEvent<HTMLInputElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width === 0 || weeks.length === 0) return;
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const idx = Math.min(weeks.length - 1, Math.floor(ratio * weeks.length));
      setHoverWeek(idx + 1);
    },
    [weeks.length],
  );

  const playheadPct = weeks.length > 0 ? ((week - 0.5) / weeks.length) * 100 : 0;
  const hoverPct =
    hoverWeek !== null && weeks.length > 0 ? ((hoverWeek - 0.5) / weeks.length) * 100 : 0;
  const shortRange = current ? current.dateRange.replace(/^\d{4}\./, '') : '';

  const canPrev = week > 1;
  const canNext = week < weeks.length;

  return (
    <footer className="totw-dock flex h-20 shrink-0 items-center border-t border-outline-variant bg-ink px-3 sm:gap-3 sm:px-4">
      {/* 데스크톱 좌측: 이전/다음 주차 스텝퍼 + 아카이브 리드아웃 */}
      <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
        <button
          type="button"
          onClick={() => onWeekChange(week - 1)}
          disabled={!canPrev}
          aria-label="이전 주"
          title="이전 주 (←)"
          className="pressable-sm inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.04] text-paper ring-1 ring-white/10 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex min-w-[104px] flex-col items-center justify-center px-1.5">
          <div className="flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            />
            <span className="font-mono text-sm font-semibold leading-none tracking-wide text-paper">
              {current?.code}
            </span>
          </div>
          <span className="mt-1 whitespace-nowrap font-mono text-[10px] leading-none text-paper-dim">
            {shortRange}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onWeekChange(week + 1)}
          disabled={!canNext}
          aria-label="다음 주"
          title="다음 주 (→)"
          className="pressable-sm inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.04] text-paper ring-1 ring-white/10 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="ml-1.5 h-8 w-px bg-outline-variant" aria-hidden="true" />
      </div>

      {/* 메인 인스트루먼트: 월 비례 챕터 스트립 + 53주 눈금 룰러 */}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        {/* 데스크톱: 주차 수에 비례해 아래 눈금과 정확히 맞물리는 12개월 스트립 */}
        <nav
          aria-label="월별 이동"
          className="totw-dock-months hidden h-7 shrink-0 sm:grid"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, weeks.length)}, minmax(0, 1fr))` }}
        >
          {monthSpans.map((month, idx) => {
            const isActive = month.month === activeMonth;
            const firstWeek = monthStarts[month.month - 1] ?? 1;
            return (
              <button
                key={`${year}-d-${month.month}`}
                type="button"
                aria-label={`${month.month}월 첫 주로 이동`}
                aria-current={isActive ? 'date' : undefined}
                title={`${month.month}월 · ${month.themeLine}`}
                onClick={() => {
                  setHoverWeek(null);
                  onWeekChange(firstWeek);
                }}
                style={{ gridColumn: `span ${month.span} / span ${month.span}` }}
                className={`pressable-sm relative flex h-full min-w-0 items-center justify-center px-0.5 font-mono text-[11px] transition focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-paper ${
                  idx > 0 ? 'border-l border-white/[0.08]' : ''
                } ${
                  isActive
                    ? 'bg-white/[0.06] font-semibold text-paper'
                    : 'text-paper-dim hover:bg-white/[0.03] hover:text-paper'
                }`}
              >
                <span className="truncate">{month.month}월</span>
                {isActive && (
                  <span
                    className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-[#ee5a36]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* 모바일: 균등 12개월 스트립 (터치 타겟 최소 25x28px 보장) */}
        <nav
          aria-label="월별 이동"
          className="totw-dock-months grid h-7 shrink-0 grid-cols-12 sm:hidden"
        >
          {months.map((month, idx) => {
            const isActive = month.month === activeMonth;
            const firstWeek = monthStarts[month.month - 1] ?? 1;
            return (
              <button
                key={`${year}-m-${month.month}`}
                type="button"
                aria-label={`${month.month}월 첫 주로 이동`}
                aria-current={isActive ? 'date' : undefined}
                onClick={() => {
                  setHoverWeek(null);
                  onWeekChange(firstWeek);
                }}
                className={`pressable-sm relative flex h-7 min-w-0 items-center justify-center font-mono text-[11px] transition focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-paper ${
                  idx > 0 ? 'border-l border-white/[0.06]' : ''
                } ${
                  isActive
                    ? 'bg-white/[0.06] font-semibold text-paper'
                    : 'text-paper-dim hover:text-paper'
                }`}
              >
                {month.month}
                {isActive && (
                  <span
                    className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-[#ee5a36]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* 하단: 53주 눈금 룰러 (모바일에서는 스텝퍼·현재 주차 코드 통합) */}
        <div className="flex h-7 items-center gap-1.5 sm:block">
          <button
            type="button"
            onClick={() => onWeekChange(week - 1)}
            disabled={!canPrev}
            aria-label="이전 주"
            className="pressable-sm inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/[0.04] text-paper ring-1 ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:opacity-30 sm:hidden"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <div className="totw-ruler-wrap relative flex h-7 min-w-0 flex-1 items-center">
            {/* 호버/포커스 시에만 도크 전체 위쪽에 프리뷰 칩 표시 */}
            {preview && (
              <div
                className="pointer-events-none absolute bottom-full z-30 mb-9 hidden -translate-x-1/2 sm:block"
                style={{
                  left: `clamp(130px, ${hoverPct}%, calc(100% - 130px))`,
                }}
              >
                <span className="flex max-w-[300px] items-center gap-1.5 truncate rounded-lg bg-raised-panel/95 px-2.5 py-1.5 text-[11px] shadow-2xl ring-1 ring-outline backdrop-blur-md">
                  <span className="shrink-0 font-mono font-bold text-paper">
                    {preview.code}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-paper-dim">
                    {preview.dateRange.replace(/^\d{4}\./, '')}
                  </span>
                  {previewLead && (
                    <span className="truncate text-paper/85">
                      {previewLead.headline}
                    </span>
                  )}
                </span>
              </div>
            )}

            {/* 베이스라인 */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-1 h-px bg-white/12"
              aria-hidden="true"
            />
            {/* 진행 바 */}
            <div
              className="pointer-events-none absolute bottom-1 left-0 h-px bg-paper/55"
              style={{ width: `${playheadPct}%` }}
              aria-hidden="true"
            />

            {/* 53주 눈금 */}
            <div
              className="pointer-events-none absolute inset-0 grid items-end pb-1"
              style={{ gridTemplateColumns: `repeat(${Math.max(1, weeks.length)}, minmax(0, 1fr))` }}
              aria-hidden="true"
            >
              {weeks.map((w) => {
                const isMonthStart = w.week === 1 || monthStartSet.has(w.week);
                const isElapsed = w.week <= week;
                return (
                  <span key={w.week} className="flex h-full items-end justify-center">
                    <span
                      className={`block rounded-full transition-colors ${
                        isMonthStart
                          ? isElapsed
                            ? 'h-3 w-[1.5px] bg-paper/70'
                            : 'h-3 w-[1.5px] bg-white/30'
                          : isElapsed
                            ? 'h-1.5 w-px bg-paper/40'
                            : 'h-1.5 w-px bg-white/18'
                      }`}
                    />
                  </span>
                );
              })}
            </div>

            {/* 호버 고스트 헤어라인 */}
            {hoverWeek !== null && hoverWeek !== week && (
              <div
                className="pointer-events-none absolute bottom-0.5 top-1 w-px -translate-x-1/2 bg-paper/50"
                style={{ left: `${hoverPct}%` }}
                aria-hidden="true"
              />
            )}

            {/* 활성 주차 플레이헤드 니들 + 버밀리온 팁 */}
            <div
              className="pointer-events-none absolute bottom-0 top-0.5 flex -translate-x-1/2 flex-col items-center justify-end"
              style={{ left: `${playheadPct}%` }}
              aria-hidden="true"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#ee5a36] shadow-[0_0_8px_rgba(238,90,54,0.75)]" />
              <span className="mt-0.5 h-4 w-[2px] rounded-full bg-paper" />
            </div>

            {/* 접근성·드래그·키보드용 투명 range 입력 */}
            <input
              type="range"
              className="totw-ruler-input absolute inset-0 h-full w-full"
              min={1}
              max={weeks.length}
              step={1}
              value={week}
              aria-label="주차 선택"
              aria-valuetext={`${current?.code ?? ''} ${current?.dateRange ?? ''}`}
              onChange={(e) => onWeekChange(Number(e.target.value))}
              onMouseMove={updateHover}
              onMouseLeave={() => setHoverWeek(null)}
              onFocus={() => setHoverWeek(week)}
              onBlur={() => setHoverWeek(null)}
            />
          </div>

          <button
            type="button"
            onClick={() => onWeekChange(week + 1)}
            disabled={!canNext}
            aria-label="다음 주"
            className="pressable-sm inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/[0.04] text-paper ring-1 ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:opacity-30 sm:hidden"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <span className="w-9 shrink-0 text-right font-mono text-xs font-semibold text-paper sm:hidden">
            {current?.code}
          </span>
        </div>
      </div>
    </footer>
  );
}
