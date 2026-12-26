import { useCallback, useEffect, useState, type AnimationEvent } from 'react';

interface PresenceState {
  isMounted: boolean;
  isExiting: boolean;
  handleAnimationEnd: (event: AnimationEvent<HTMLElement>) => void;
}

/**
 * CSS enter/exit 애니메이션을 위해 언마운트를 지연시키는 경량 훅.
 * - `present`가 `false`가 되면 `exitDurationMs` 동안 DOM을 유지한 뒤 정리한다.
 * - `onAnimationEnd`(본인 요소 한정)와 폴백 타이머를 병행해 애니메이션 비활성 환경에서도 안전하게 언마운트한다.
 * - 빠른 열기-닫기-열기 전환 시 이전 타이머를 즉시 취소하고 `isExiting`을 `false`로 되돌린다.
 */
export function usePresence(present: boolean, exitDurationMs: number): PresenceState {
  const [mounted, setMounted] = useState(present);

  useEffect(() => {
    if (present) {
      setMounted(true);
      return;
    }
    if (!mounted) return;

    const timer = window.setTimeout(() => {
      setMounted(false);
    }, exitDurationMs + 30);

    return () => window.clearTimeout(timer);
  }, [present, mounted, exitDurationMs]);

  const isMounted = present || mounted;
  const isExiting = !present && mounted;

  const handleAnimationEnd = useCallback(
    (event: AnimationEvent<HTMLElement>) => {
      if (isExiting && event.target === event.currentTarget) {
        setMounted(false);
      }
    },
    [isExiting],
  );

  return { isMounted, isExiting, handleAnimationEnd };
}
