/**
 * WCAG 2.2 SC 3.1.2 (Language of Parts) / Technique H58 helper utilities.
 *
 * Root document language in index.html is "ko". Returning `undefined` when the
 * resolved language matches the document default avoids redundant `lang="ko"`
 * attributes on Korean content.
 */

export const DOCUMENT_LANG = 'ko';

/** Hangul syllables, Jamo, and Compatibility Jamo ranges. */
export const HANGUL_RE = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/;

/** Basic Latin alphabetic characters. */
const LATIN_RE = /[A-Za-z]/;

/**
 * Standard BCP 47 language tag pattern:
 * primary (2-3 letters) + optional script (4 letters) + optional region (2 letters or 3 digits)
 * + optional variant subtags.
 */
const BCP47_RE =
  /^[a-zA-Z]{2,3}(?:-[a-zA-Z]{4})?(?:-(?:[a-zA-Z]{2}|\d{3}))?(?:-(?:[a-zA-Z0-9]{5,8}|\d[a-zA-Z0-9]{3}))*$/;

export function isValidBcp47(tag: string): boolean {
  return BCP47_RE.test(tag.trim());
}

export function hasHangul(text: string): boolean {
  return HANGUL_RE.test(text);
}

export function getPrimaryLangSubtag(tag: string): string {
  return tag.trim().toLowerCase().split('-')[0];
}

/**
 * Heuristic script detector used as a fallback when explicit `lang` metadata is omitted.
 */
export function detectContentLang(text: string | null | undefined): string | undefined {
  if (!text || !text.trim()) return undefined;
  if (HANGUL_RE.test(text)) return 'ko';
  if (LATIN_RE.test(text)) return 'en';
  return undefined;
}

/**
 * Resolves the HTML `lang` attribute value for a piece of content.
 *
 * Returns `undefined` when the resolved language matches `DOCUMENT_LANG` ("ko")
 * so the element inherits `ko` from `<html lang="ko">` without redundant markup.
 */
export function resolveContentLang(
  explicitLang: string | null | undefined,
  text?: string | null,
): string | undefined {
  const trimmed = explicitLang?.trim();
  if (trimmed && isValidBcp47(trimmed)) {
    return getPrimaryLangSubtag(trimmed) === DOCUMENT_LANG ? undefined : trimmed;
  }

  const detected = detectContentLang(text);
  if (!detected || getPrimaryLangSubtag(detected) === DOCUMENT_LANG) {
    return undefined;
  }
  return detected;
}
