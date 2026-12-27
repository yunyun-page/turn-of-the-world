import { useEffect } from 'react';

export const AUTO_PLAY_INTERVAL_MS = 4000;

/**
 * 자동 재생(슬라이드쇼): 오버레이가 닫혀 있을 때만 4초 간격으로 다음 사건으로 이동한다.
 * `onAdvance`가 매 사건마다 새로 생성되므로 이동 직후 타이머가 자연스럽게 리셋된다.
 */
export function useAutoPlay(
  enabled: boolean,
  totalCount: number,
  paused: boolean,
  onAdvance: () => void,
): void {
  useEffect(() => {
    if (!enabled || totalCount <= 1 || paused) return;
    const timer = window.setTimeout(onAdvance, AUTO_PLAY_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [enabled, totalCount, paused, onAdvance]);
}
