import { memo, useEffect, useState } from 'react';
import { X } from 'lucide-react';

const TOUR_PREF_KEY = 'totw-pref:onboarding-seen';

const TOUR_STEPS: { title: string; body: string }[] = [
  {
    title: '한 화면에 한 사건씩',
    body: '←/→ 방향키, 마우스 휠, 모바일 스와이프로 전 세계 주요 사건을 날짜순으로 넘겨보세요. ↑/↓로 월을 건너뛰고 Home/End로 처음과 끝으로 이동합니다.',
  },
  {
    title: '월별·전체 연대기 탐색',
    body: '상단 월 버튼으로 바로 이동하고, G 키나 인덱스 버튼으로 1년 전체 사건을 검색·카테고리 필터와 함께 한눈에 볼 수 있습니다.',
  },
  {
    title: '사진 확대와 자동 재생',
    body: 'F 키로 사진을 크게 보고, Space로 슬라이드쇼를 시작할 수 있습니다. 상단 버튼으로 단축키(G, F)를 끌 수도 있습니다.',
  },
];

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

  if (!open) return null;
  const current = TOUR_STEPS[step];
  const isLast = step === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="TOTW 사용 안내"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-2xl border border-white/15 bg-panel/95 p-4 shadow-2xl backdrop-blur-md sm:inset-x-auto sm:right-4 sm:bottom-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] text-paper-dim">
            사용 안내 {step + 1}/{TOUR_STEPS.length}
          </p>
          <h2 className="mt-1 font-display text-base font-bold text-paper">{current.title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-paper-dim">{current.body}</p>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="사용 안내 닫기"
          className="shrink-0 rounded-full bg-white/10 p-1.5 text-paper hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {TOUR_STEPS.map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all ${idx === step ? 'w-4 bg-paper' : 'w-1.5 bg-white/25'}`}
            />
          ))}
        </div>
        <div className="flex items-center gap-2">
          {!isLast && (
            <button
              type="button"
              onClick={close}
              className="rounded-lg px-2 py-1 text-xs font-medium text-paper-dim hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
            >
              건너뛰기
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? close() : setStep((s) => s + 1))}
            className="pressable-sm rounded-lg bg-paper px-3 py-1.5 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
          >
            {isLast ? '시작하기' : '다음'}
          </button>
        </div>
      </div>
    </div>
  );
});
