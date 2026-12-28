import { useEffect, useRef } from 'react';

export interface WeekNavigationOptions {
  activeIndex: number;
  totalCount: number;
  /** 현재 사건의 월 (1~12) */
  month: number;
  /** monthStartIndices[m - 1] = m월 첫 사건의 인덱스 (없으면 -1) */
  monthStartIndices: number[];
  /** 인덱스 오버레이·라이트박스 등 모달이 열려 있으면 휠/스와이프/전역 단축키를 막는다 */
  isOverlayOpen: boolean;
  /** 인덱스 오버레이 열림 여부 (열려 있을 때 F 라이트박스 단축키 차단) */
  isIndexOpen?: boolean;
  /** 단일 키 단축키(G, F) 활성화 여부 (기본값 true) */
  shortcutsEnabled?: boolean;
  onIndexChange: (index: number) => void;
  onToggleIndex: () => void;
  onToggleLightbox: () => void;
  onCloseOverlays: () => void;
  /** Space 자동 재생(슬라이드쇼) 토글 */
  onToggleAutoPlay?: () => void;
}

const WHEEL_DEBOUNCE_MS = 180;
const BOUNDARY_COOLDOWN_MS = 350;
const SCROLL_EPSILON_PX = 2;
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
 * 휠(오버레이 내부 제외, 180ms 디바운스)·키보드·모바일 스와이프를 통합한 풀스크린 연속 네비게이션 훅.
 */
export function useWeekNavigation(opts: WeekNavigationOptions) {
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const lockRef = useRef(0);
  const lastScrollTimeRef = useRef(0);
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

  // ---- 키보드 ----
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const current = optsRef.current;
      if (e.key === 'Escape') {
        current.onCloseOverlays();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (current.isOverlayOpen) return;
      if (isInteractiveTarget(e.target)) return;

      const shortcutsEnabled = current.shortcutsEnabled ?? true;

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
        case 'Home': {
          e.preventDefault();
          const { totalCount, onIndexChange } = optsRef.current;
          if (totalCount > 0) onIndexChange(0);
          break;
        }
        case 'End': {
          e.preventDefault();
          const { totalCount, onIndexChange } = optsRef.current;
          if (totalCount > 0) onIndexChange(totalCount - 1);
          break;
        }
        case 'g':
        case 'G':
          if (!shortcutsEnabled) break;
          current.onToggleIndex();
          break;
        case 'f':
        case 'F':
          if (!shortcutsEnabled || current.isIndexOpen) break;
          current.onToggleLightbox();
          break;
        case ' ':
        case 'Spacebar':
          if (
            e.target instanceof Element &&
            e.target.closest('button, a, summary, [role="button"]')
          ) {
            break;
          }
          e.preventDefault();
          current.onToggleAutoPlay?.();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // ---- 마우스 휠 (문서 세로 스크롤 여유가 있으면 네이티브 스크롤 우선, 경계에서 350ms 쿨다운 후 이동) ----
  useEffect(() => {
    const onScroll = () => {
      lastScrollTimeRef.current = performance.now();
    };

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
      const doc = document.documentElement;
      const maxScrollTop = Math.max(0, doc.scrollHeight - doc.clientHeight);
      const scrollTop = window.scrollY || doc.scrollTop;

      if (maxScrollTop > SCROLL_EPSILON_PX) {
        const canScrollDown = scrollTop < maxScrollTop - SCROLL_EPSILON_PX;
        const canScrollUp = scrollTop > SCROLL_EPSILON_PX;
        if ((e.deltaY > 0 && canScrollDown) || (e.deltaY < 0 && canScrollUp)) {
          lastScrollTimeRef.current = now;
          return;
        }
        if (now - lastScrollTimeRef.current < BOUNDARY_COOLDOWN_MS) {
          return;
        }
      }

      if (now - lockRef.current < WHEEL_DEBOUNCE_MS) return;
      lockRef.current = now;
      goStep(e.deltaY > 0 ? 1 : -1);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onWheel);
    };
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
