import { useEffect } from 'react';
import type { WeekEntry } from '../types/chronicle';

const MAX_PRELOADED = 250;
const preloaded = new Set<string>();

/**
 * 현재 주차 기준 전후 `radius`주 이미지들을 미리 불러온다 (주차 전환 깜빡임 방지).
 */
export function useImagePreload(weeks: WeekEntry[], weekIndex: number, radius = 2) {
  useEffect(() => {
    for (let offset = -radius; offset <= radius; offset += 1) {
      const entry = weeks[weekIndex + offset];
      if (!entry) continue;
      for (const issue of entry.issues) {
        const src = issue.image?.src;
        if (!src || preloaded.has(src)) continue;
        if (preloaded.size >= MAX_PRELOADED) {
          preloaded.clear();
        }
        preloaded.add(src);
        const img = new Image();
        img.src = src;
      }
    }
  }, [weeks, weekIndex, radius]);
}
