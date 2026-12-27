import type { CategoryId } from '../types/chronicle';
import { t } from './i18n';

export interface CategoryMeta {
  label: string;
  /** 폴백 카드 그라데이션 (Tailwind 정적 클래스 — 동적 조합 금지) */
  gradient: string;
  /** 배지·포인트용 HEX */
  color: string;
}

export const CATEGORY_META: Record<CategoryId, CategoryMeta> = {
  world: { label: t('category.world'), gradient: 'from-sky-900 via-slate-900 to-neutral-950', color: '#38bdf8' },
  tech: { label: t('category.tech'), gradient: 'from-violet-900 via-slate-900 to-neutral-950', color: '#a78bfa' },
  economy: { label: t('category.economy'), gradient: 'from-emerald-900 via-slate-900 to-neutral-950', color: '#34d399' },
  climate: { label: t('category.climate'), gradient: 'from-teal-900 via-slate-900 to-neutral-950', color: '#2dd4bf' },
  culture: { label: t('category.culture'), gradient: 'from-fuchsia-900 via-slate-900 to-neutral-950', color: '#e879f9' },
  sports: { label: t('category.sports'), gradient: 'from-amber-900 via-slate-900 to-neutral-950', color: '#fbbf24' },
};

export const CATEGORY_ORDER: CategoryId[] = [
  'world',
  'tech',
  'economy',
  'climate',
  'culture',
  'sports',
];

export function isCategoryId(value: string | null | undefined): value is CategoryId {
  return Boolean(value && (CATEGORY_ORDER as string[]).includes(value));
}
