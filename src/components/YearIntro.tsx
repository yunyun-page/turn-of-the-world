import { memo, useRef } from 'react';
import { X } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import { YEAR_INTROS } from '../data/intros';
import { t } from '../lib/i18n';
import type { MonthMeta } from '../types/chronicle';

interface YearIntroProps {
  open: boolean;
  year: number;
  months: MonthMeta[];
  /** 뷰 공간(필터 적용 시 압축된 위치) 기준 월 시작 인덱스 */
  monthStartIndices: number[];
  monthCounts: number[];
  onSelectMonth: (monthStartIndex: number) => void;
  onClose: () => void;
  reduceMotion: boolean;
}

/**
 * 연도 인트로 서사 + 월별 테마 클러스터 + 데이터/사진/서체 크레딧을 보여주는 모달.
 * 월별 테마 항목을 선택하면 해당 월 첫 사건으로 이동한다.
 */
export const YearIntro = memo(function YearIntro({
  open,
  year,
  months,
  monthStartIndices,
  monthCounts,
  onSelectMonth,
  onClose,
  reduceMotion,
}: YearIntroProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const intro = YEAR_INTROS[year];
  const title = intro?.title ?? t('intro.fallbackTitle', { year });

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      ariaLabel={t('intro.label')}
      reduceMotion={reduceMotion}
      initialFocusRef={closeBtnRef}
      className="flex flex-col bg-ink/98 backdrop-blur-md"
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4">
        <div className="flex min-w-0 items-baseline gap-2">
          <h2 className="truncate font-display text-base font-bold text-paper">{title}</h2>
          <span className="hidden shrink-0 font-mono text-xs text-paper-dim sm:inline">{year}</span>
        </div>
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label={t('intro.closeLabel')}
          className="pressable-sm inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-full bg-white/10 p-2 text-paper hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper pointer-coarse:min-h-11 pointer-coarse:min-w-11"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          {intro?.lead && (
            <p className="text-sm leading-relaxed text-paper-dim sm:text-[15px]">{intro.lead}</p>
          )}

          <section aria-labelledby="intro-themes-heading" className="flex flex-col gap-3">
            <h3
              id="intro-themes-heading"
              className="font-mono text-[11px] font-semibold uppercase tracking-wider text-paper-dim"
            >
              {t('intro.themesTitle')}
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {months.map((month) => {
                const count = monthCounts[month.month - 1] ?? 0;
                const startIdx = monthStartIndices[month.month - 1] ?? -1;
                const disabled = count === 0 || startIdx < 0;
                return (
                  <button
                    key={month.month}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onSelectMonth(startIdx);
                      onClose();
                    }}
                    title={
                      disabled
                        ? t('intro.monthThemeDisabled', { month: month.month })
                        : t('intro.monthThemeMeta', { month: month.month, count })
                    }
                    className="flex flex-col gap-1 rounded-xl bg-panel p-3 text-left ring-1 ring-outline-variant transition hover:bg-raised-panel hover:ring-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-paper">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: month.accentColor }}
                          aria-hidden="true"
                        />
                        {t('nav.monthShort', { month: month.month })}
                      </span>
                      <span className="font-mono text-[11px] text-paper-dim">
                        {t('index.monthCount', { count })}
                      </span>
                    </span>
                    <span className="break-words text-xs leading-snug text-paper-dim">{month.themeLine}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section
            aria-labelledby="intro-credits-heading"
            className="flex flex-col gap-2 rounded-xl border border-white/10 bg-panel/60 p-4"
          >
            <h3
              id="intro-credits-heading"
              className="font-mono text-[11px] font-semibold uppercase tracking-wider text-paper-dim"
            >
              {t('intro.creditsTitle')}
            </h3>
            <ul className="flex flex-col gap-1 text-xs leading-relaxed text-paper-dim">
              <li>{t('intro.creditsData')}</li>
              <li>{t('intro.creditsImages')}</li>
              <li>{t('intro.creditsFonts')}</li>
            </ul>
          </section>
        </div>
      </div>
    </ModalDialog>
  );
});
