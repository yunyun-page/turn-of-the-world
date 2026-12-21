import { CATEGORY_META } from '../lib/category';
import type { CategoryId } from '../types/chronicle';

export function CategoryBadge({ category }: { category: CategoryId }) {
  const meta = CATEGORY_META[category];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: meta.color }}
        aria-hidden
      />
      {meta.label}
    </span>
  );
}

export function MetaBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white/85 backdrop-blur-sm">
      {children}
    </span>
  );
}
