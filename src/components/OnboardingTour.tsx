import { memo, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { t, tList } from '../lib/i18n';

const TOUR_PREF_KEY = 'totw-pref:onboarding-seen';
const TOUR_STEPS = tList('tour.steps');

function readSeen(): boolean {
  try {
    return window.localStorage.getItem(TOUR_PREF_KEY) === 'true';
  } catch {
    return true;
  }
}

export const OnboardingTour = memo(function OnboardingTour() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (readSeen()) return;
    setOpen(true);
  }, []);

  const close = () => {
    try {
      window.localStorage.setItem(TOUR_PREF_KEY, 'true');
    } catch {
      // localStorage 제한 환경 무시
    }
    setOpen(false);
  };

  // 비모달 안내: Escape로 닫기 (모달 <dialog>가 열려 있으면 그쪽 닫기를 우선)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || TOUR_STEPS.length === 0) return null;
  const safeStep = Math.min(step, TOUR_STEPS.length - 1);
  const current = TOUR_STEPS[safeStep];
  const isLast = safeStep === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={t('tour.label')}
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-h-[calc(100dvh-1.5rem)] max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-panel/95 p-4 shadow-2xl backdrop-blur-md sm:inset-x-auto sm:right-4 sm:bottom-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0" aria-live="polite">
          <p className="font-mono text-[11px] text-paper-dim">
            {t('tour.progress', { step: safeStep + 1, total: TOUR_STEPS.length })}
          </p>
          <h2 className="mt-1 font-display text-base font-bold text-paper">{current.title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-paper-dim">{current.body}</p>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label={t('tour.close')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-paper hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {TOUR_STEPS.map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-[width,background-color] motion-reduce:transition-none ${idx === safeStep ? 'w-4 bg-paper' : 'w-1.5 bg-white/25'}`}
            />
          ))}
        </div>
        <div className="flex items-center gap-2">
          {!isLast && (
            <button
              type="button"
              onClick={close}
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-medium text-paper-dim hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
            >
              {t('tour.skip')}
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? close() : setStep((s) => s + 1))}
            className="pressable-sm inline-flex min-h-11 items-center rounded-lg bg-paper px-4 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
          >
            {isLast ? t('tour.start') : t('tour.next')}
          </button>
        </div>
      </div>
    </div>
  );
});
