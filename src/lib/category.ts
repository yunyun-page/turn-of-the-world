import type { CategoryId } from '../types/chronicle';

export interface CategoryMeta {
  label: string;
  /** 폴백 카드 그라데이션 (Tailwind 정적 클래스 — 동적 조합 금지) */
  gradient: string;
  /** 배지·포인트용 HEX */
  color: string;
}

export const CATEGORY_META: Record<CategoryId, CategoryMeta> = {
  world: { label: '국제', gradient: 'from-sky-900 via-slate-900 to-neutral-950', color: '#38bdf8' },
  tech: { label: '과학·기술', gradient: 'from-violet-900 via-slate-900 to-neutral-950', color: '#a78bfa' },
  economy: { label: '경제', gradient: 'from-emerald-900 via-slate-900 to-neutral-950', color: '#34d399' },
  climate: { label: '기후·재난', gradient: 'from-teal-900 via-slate-900 to-neutral-950', color: '#2dd4bf' },
  culture: { label: '문화', gradient: 'from-fuchsia-900 via-slate-900 to-neutral-950', color: '#e879f9' },
  sports: { label: '스포츠', gradient: 'from-amber-900 via-slate-900 to-neutral-950', color: '#fbbf24' },
};

export const CATEGORY_ORDER: CategoryId[] = [
  'world',
  'tech',
  'economy',
  'climate',
  'culture',
  'sports',
];
