import { useEffect } from 'react';
import type { StreamItem } from '../lib/chronicleStream';
import { buildHeroSrcSet, HERO_IMAGE_SIZES } from '../lib/responsiveImage';

const MAX_PRELOADED = 250;
const preloaded = new Set<string>();

/**
 * 현재 사건 기준 전후 `radius`건의 이미지를 미리 불러온다 (연속 넘김 깜빡임 방지).
 */
export function useImagePreload(items: StreamItem[], activeIndex: number, radius = 4) {
  useEffect(() => {
    const len = items.length;
    if (len === 0) return;
    for (let offset = -radius; offset <= radius; offset += 1) {
      const idx = ((activeIndex + offset) % len + len) % len;
      const src = items[idx]?.issue.image?.src;
      if (!src || preloaded.has(src)) continue;
      if (preloaded.size >= MAX_PRELOADED) {
        preloaded.clear();
      }
      preloaded.add(src);
      const img = new Image();
      const srcSet = buildHeroSrcSet(src);
      if (srcSet) {
        img.sizes = HERO_IMAGE_SIZES;
        img.srcset = srcSet;
      }
      img.src = src;
    }
  }, [items, activeIndex, radius]);
}
