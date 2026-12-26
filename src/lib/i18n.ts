import ko from './i18n/ko.json';
import { DOCUMENT_LANG } from './lang';

/**
 * UI 문자열 국제화(경량): StoryMapJS의 `xx.json` 로케일 파일 + react-chrono의
 * 보간/폴백 패턴을 차용한 key-value 사전.
 *
 * - 파일: `src/lib/i18n/{locale}.json` (ISO 639-1 파일명, 예: ko.json, en.json)
 * - 보간: `{name}` 토큰을 params로 치환
 * - 폴백: 요청 로케일 → 문서 기본 로케일(ko) → key 문자열 자체
 * - 배열 값 지원(tour.steps 등): 경로 뒤 `.0`, `.1` 또는 배열 반환 헬퍼 사용
 */
export type LocaleMessages = { [key: string]: string | LocaleMessages | LocaleMessages[] };

const REGISTRY: Record<string, LocaleMessages> = {
  ko: ko as LocaleMessages,
};

/** 빌드에 포함된 로케일(현재 한국어 단일, en.json 추가 시 자동 등록) */
export const SUPPORTED_LOCALES = Object.keys(REGISTRY);
export const DEFAULT_LOCALE = DOCUMENT_LANG;

function lookup(messages: LocaleMessages, key: string): unknown {
  const parts = key.split('.');
  let cursor: unknown = messages;
  for (const part of parts) {
    if (cursor && typeof cursor === 'object' && part in (cursor as Record<string, unknown>)) {
      cursor = (cursor as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cursor;
}

export function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/**
 * 번역 문자열 조회. 로케일 → 기본(ko) → key 순으로 폴백하며 `{param}`을 보간한다.
 */
export function t(
  key: string,
  params?: Record<string, string | number>,
  locale: string = DEFAULT_LOCALE,
): string {
  const chain = [locale, DEFAULT_LOCALE].filter((v, i, arr) => v && arr.indexOf(v) === i);
  for (const loc of chain) {
    const messages = REGISTRY[loc];
    if (!messages) continue;
    const value = lookup(messages, key);
    if (typeof value === 'string') return interpolate(value, params);
  }
  return interpolate(key, params);
}

/** 배열 형태 메시지(예: tour.steps) 조회. 없으면 빈 배열. */
export function tList(
  key: string,
  locale: string = DEFAULT_LOCALE,
): Array<{ title: string; body: string }> {
  const chain = [locale, DEFAULT_LOCALE].filter((v, i, arr) => v && arr.indexOf(v) === i);
  for (const loc of chain) {
    const messages = REGISTRY[loc];
    if (!messages) continue;
    const value = lookup(messages, key);
    if (Array.isArray(value)) return value as Array<{ title: string; body: string }>;
  }
  return [];
}

/** 테스트/확장용 로케일 등록 */
export function registerLocale(locale: string, messages: LocaleMessages): void {
  REGISTRY[locale] = messages;
}
