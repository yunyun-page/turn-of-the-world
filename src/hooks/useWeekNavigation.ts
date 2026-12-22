import { useEffect, useRef } from 'react';

export interface WeekNavigationOptions {
  week: number;
  weekCount: number;
  /** 현재 주의 대표 월 (1~12) */
  month: number;
  /** monthStarts[m - 1] = m월의 첫 주차 번호 */
  monthStarts: number[];
  /** 현재 화면에 보이는 이슈 수 (숫자 키 포커스 범위) */
  visibleIssueCount: number;
  isPlaying: boolean;
  /** 인덱스 오버레이·라이트박스 등 모달이 열려 있으면 휠/스와이프/자동재생을 막는다 */
  isOverlayOpen: boolean;
  onWeekChange: (week: number) => void;
  onSelectIssue: (index: number) => void;
  onTogglePlay: () => void;
  onToggleIndex: () => void;
  onToggleLightbox: () => void;
  onCloseOverlays: () => void;
}

const WHEEL_DEBOUNCE_MS = 250;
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
 * 휠(250ms 디바운스)·키보드·모바일 스와이프·자동 재생을 통합한 주 네비게이션 훅.
 * optsRef를 통해 항상 최신 상태와 콜백을 참조하여 stale closure를 방지한다.
 */
export function useWeekNavigation(opts: WeekNavigationOptions) {
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const lockRef = useRef(0);
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  const goTo = (next: number) => {
    const { week, weekCount, onWeekChange } = optsRef.current;
    const clamped = Math.min(weekCount, Math.max(1, next));
    if (clamped !== week) onWeekChange(clamped);
  };

  // ---- 자동 재생 ----
  useEffect(() => {
    if (!opts.isPlaying || opts.isOverlayOpen) return;
    const id = window.setInterval(() => {
      const { week, weekCount, onWeekChange } = optsRef.current;
      if (weekCount > 0) {
        onWeekChange(week >= weekCount ? 1 : week + 1);
      }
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
          goTo(current.week - 1);
          break;
        case 'ArrowRight':
          e.preventDefault();
          goTo(current.week + 1);
          break;
        case 'ArrowUp': {
          e.preventDefault();
          const target = Math.max(1, current.month - 1);
          goTo(current.monthStarts[target - 1] ?? 1);
          break;
        }
        case 'ArrowDown': {
          e.preventDefault();
          const target = Math.min(12, current.month + 1);
          goTo(current.monthStarts[target - 1] ?? 1);
          break;
        }
        case ' ':
          // 버튼에 포커스가 있으면 네이티브 클릭과 겹치므로 무시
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
        default: {
          const n = Number(e.key);
          if (Number.isInteger(n) && n >= 1 && n <= 4 && n <= current.visibleIssueCount) {
            current.onSelectIssue(n - 1);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // ---- 마우스 휠 (250ms 디바운스) ----
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      const current = optsRef.current;
      if (current.isOverlayOpen) return;
      if (Math.abs(e.deltaY) < 8) return;
      const now = performance.now();
      if (now - lockRef.current < WHEEL_DEBOUNCE_MS) return;
      lockRef.current = now;
      goTo(e.deltaY > 0 ? current.week + 1 : current.week - 1);
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  // ---- 모바일 좌우 스와이프: 이전 주 ↔ 다음 주 ----
  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (optsRef.current.isOverlayOpen) return;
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
      goTo(dx < 0 ? optsRef.current.week + 1 : optsRef.current.week - 1);
    };
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, []);
}
