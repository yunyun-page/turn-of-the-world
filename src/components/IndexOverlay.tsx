import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { CATEGORY_META } from '../lib/category';
import type { MonthMeta, WeekEntry } from '../types/chronicle';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

interface IndexOverlayProps {
  open: boolean;
  weeks: WeekEntry[];
  months: MonthMeta[];
  currentWeek: number;
  onSelectWeek: (week: number) => void;
  onClose: () => void;
  reduceMotion: boolean;
}

export function IndexOverlay({
  open,
  weeks,
  months,
  currentWeek,
  onSelectWeek,
  onClose,
  reduceMotion,
}: IndexOverlayProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      closeBtnRef.current?.focus();
    } else if (prevFocusRef.current) {
      prevFocusRef.current.focus();
      prevFocusRef.current = null;
    }
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: reduceMotion ? 0.08 : 0.18, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: reduceMotion ? 0.06 : 0.12, ease: EASE_OUT } }}
          className="fixed inset-0 z-40 flex flex-col bg-ink/97 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="전체 주차 인덱스"
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
            <div className="flex min-w-0 items-baseline gap-2">
              <h2 className="font-display text-base font-bold text-paper">전체 주차 인덱스</h2>
              <span className="hidden truncate text-xs text-paper-dim sm:inline">
                {weeks.length}주 · 주차 카드를 선택하면 해당 주로 이동합니다
              </span>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="닫기 (Esc)"
              className="pressable-sm shrink-0 rounded-full bg-white/10 p-2 text-paper hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div
            data-overlay-scroll
            className="thin-scroll min-h-0 flex-1 overflow-y-auto p-3 sm:p-4"
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
              {weeks.map((w) => {
                const lead =
                  w.issues.find((i) => i.priority === 'lead') ?? w.issues[0];
                const monthMeta = months[w.month - 1];
                const active = w.week === currentWeek;
                return (
                  <button
                    key={w.week}
                    type="button"
                    onClick={() => onSelectWeek(w.week)}
                    aria-current={active ? 'true' : undefined}
                    className={`card-in pressable-sm hover-lift flex flex-col gap-1 rounded-xl bg-panel p-3 text-left ring-1 hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper ${
                      active ? 'ring-2' : 'ring-white/10 hover:ring-white/30'
                    }`}
                    style={{
                      animationDelay: reduceMotion ? undefined : `${Math.min(w.week - 1, 10) * 28}ms`,
                      ...(active ? { ['--tw-ring-color' as string]: monthMeta?.accentColor } : {}),
                    }}
                  >
                    <span className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-paper">{w.code}</span>
                      {lead && (
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: CATEGORY_META[lead.category].color }}
                          title={CATEGORY_META[lead.category].label}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className="truncate font-mono text-[10px] text-paper-dim">
                      {w.dateRange}
                    </span>
                    <span className="line-clamp-2 min-h-10 text-xs leading-snug text-paper/85">
                      {lead?.headline ?? w.weekTheme ?? ''}
                    </span>
                    {active && (
                      <span
                        className="mt-auto text-[10px] font-bold"
                        style={{ color: monthMeta?.accentColor }}
                      >
                        현재 주차
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="shrink-0 border-t border-white/10 px-4 py-2 text-center text-[11px] text-paper-dim">
            사건 요약 출처: Wikipedia Current events (CC BY-SA 4.0) · 사진 출처: Wikimedia Commons / NASA Image Library (각 카드에 저작자·라이선스 표기)
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
