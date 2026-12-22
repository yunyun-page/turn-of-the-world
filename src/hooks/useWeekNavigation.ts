import { useEffect, useRef } from 'react';

export interface WeekNavigationOptions {
  activeIndex: number;
  totalCount: number;
  /** 현재 사건의 월 (1~12) */
  month: number;
  /** monthStartIndices[m - 1] = m월 첫 사건의 인덱스 (없으면 -1) */
  monthStartIndices: number[];
  isPlaying: boolean;
  /** 인덱스 오버레이·라이트박스 등 모달이 열려 있으면 휠/스와이프/자동재생을 막는다 */
  isOverlayOpen: boolean;
  onIndexChange: (index: number) => void;
  onTogglePlay: () => void;
  onToggleIndex: () => void;
  onToggleLightbox: () => void;
  onCloseOverlays: () => void;
}

const WHEEL_DEBOUNCE_MS = 180;
const AUTOPLAY_MS = 4500;
const SWIPE_THRESHOLD = 50;

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'SELECT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable
  );
}

/**
 * 휠(오버레이 내부 제외, 180ms 디바운스)·키보드·모바일 스와이프·자동 재생을 통합한 풀스크린 연속 네비게이션 훅.
 */
export function useWeekNavigation(opts: WeekNavigationOptions) {
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const lockRef = useRef(0);
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  const goStep = (delta: number) => {
    const { activeIndex, totalCount, onIndexChange } = optsRef.current;
    if (totalCount <= 0) return;
    const next = ((activeIndex + delta) % totalCount + totalCount) % totalCount;
    onIndexChange(next);
  };

  const jumpMonth = (delta: number) => {
    const { month, monthStartIndices, onIndexChange } = optsRef.current;
    for (let step = 1; step <= 12; step += 1) {
      const m = ((month - 1 + delta * step) % 12 + 12) % 12;
      const targetIdx = monthStartIndices[m];
      if (targetIdx !== undefined && targetIdx >= 0) {
        onIndexChange(targetIdx);
        return;
      }
    }
  };

  // ---- 자동 재생 ----
  useEffect(() => {
    if (!opts.isPlaying || opts.isOverlayOpen) return;
    const id = window.setInterval(() => {
      goStep(1);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [opts.isPlaying, opts.isOverlayOpen]);

  // ---- 키보드 ----
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const current = optsRef.current;
      if (e.key === 'Escape') {
        current.onCloseOverlays();
        return;
      }
      if (isInteractiveTarget(e.target)) return;

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          goStep(-1);
          break;
        case 'ArrowRight':
          e.preventDefault();
          goStep(1);
          break;
        case 'ArrowUp':
          e.preventDefault();
          jumpMonth(-1);
          break;
        case 'ArrowDown':
          e.preventDefault();
          jumpMonth(1);
          break;
        case ' ':
          if (e.target instanceof HTMLElement && e.target.tagName === 'BUTTON') break;
          e.preventDefault();
          current.onTogglePlay();
          break;
        case 'g':
        case 'G':
          current.onToggleIndex();
          break;
        case 'f':
        case 'F':
          current.onToggleLightbox();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // ---- 마우스 휠 (우측 연속 피드·오버레이 내부 스크롤은 그대로 허용) ----
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      const current = optsRef.current;
      if (current.isOverlayOpen) return;
      if (
        e.target instanceof Element &&
        e.target.closest('[data-overlay-scroll], [data-month-scroll]')
      ) {
        return;
      }
      if (Math.abs(e.deltaY) < 8) return;
      const now = performance.now();
      if (now - lockRef.current < WHEEL_DEBOUNCE_MS) return;
      lockRef.current = now;
      goStep(e.deltaY > 0 ? 1 : -1);
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  // ---- 모바일 좌우 스와이프: 이전 사건 ↔ 다음 사건 ----
  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (optsRef.current.isOverlayOpen) return;
      if (
        e.target instanceof Element &&
        e.target.closest('[data-overlay-scroll], [data-month-scroll]')
      ) {
        return;
      }
      const t = e.touches[0];
      touchRef.current = { x: t.clientX, y: t.clientY };
    };
    const onTouchEnd = (e: TouchEvent) => {
      const start = touchRef.current;
      touchRef.current = null;
      if (!start || optsRef.current.isOverlayOpen) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return;
      goStep(dx < 0 ? 1 : -1);
    };
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, []);
}
