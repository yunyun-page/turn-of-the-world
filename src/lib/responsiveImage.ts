export const IMAGE_VARIANT_WIDTHS = [240, 640] as const;
export type ImageVariantWidth = (typeof IMAGE_VARIANT_WIDTHS)[number];

export const IMAGE_FULL_WIDTH = 1280;
export const THUMBNAIL_IMAGE_SIZES = '80px';
export const HERO_IMAGE_SIZES = '100vw';

const WEBP_EXT_RE = /\.webp$/i;
const VARIANT_SUFFIX_RE = /-(?:240|640)w\.webp$/i;

/**
 * Derive the deterministic responsive variant path (e.g. `foo-240w.webp`, `foo-640w.webp`)
 * from a canonical `.webp` image `src`. Returns `src` unchanged if it is not a base `.webp` path.
 */
export function getImageVariantSrc(src: string, width: ImageVariantWidth): string {
  if (!WEBP_EXT_RE.test(src) || VARIANT_SUFFIX_RE.test(src)) {
    return src;
  }
  return src.replace(WEBP_EXT_RE, `-${width}w.webp`);
}

/**
 * Build `srcSet` for 80x64px index thumbnails (240w primary, 640w fallback for ultra-high DPR).
 */
export function buildThumbnailSrcSet(src: string): string | undefined {
  if (!WEBP_EXT_RE.test(src) || VARIANT_SUFFIX_RE.test(src)) {
    return undefined;
  }
  const w240 = getImageVariantSrc(src, 240);
  const w640 = getImageVariantSrc(src, 640);
  return `${w240} 240w, ${w640} 640w`;
}

/**
 * Build `srcSet` for `FocusIssueStage` hero images and `useImagePreload` (640w mobile, 1280w desktop).
 */
export function buildHeroSrcSet(src: string): string | undefined {
  if (!WEBP_EXT_RE.test(src) || VARIANT_SUFFIX_RE.test(src)) {
    return undefined;
  }
  const w640 = getImageVariantSrc(src, 640);
  return `${w640} 640w, ${src} ${IMAGE_FULL_WIDTH}w`;
}
