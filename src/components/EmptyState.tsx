import { memo } from 'react';
import { t } from '../lib/i18n';

interface EmptyStateProps {
  year: number;
}

export const EmptyState = memo(function EmptyState({ year }: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="font-display text-2xl font-bold text-paper">
        {t('status.emptyYearTitle', { year })}
      </h1>
      <p className="max-w-md text-sm text-paper-dim">{t('status.emptyYearBody')}</p>
    </div>
  );
});

interface FilterEmptyStateProps {
  categoryLabel: string;
  onClear: () => void;
}

export const FilterEmptyState = memo(function FilterEmptyState({
  categoryLabel,
  onClear,
}: FilterEmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="font-display text-2xl font-bold text-paper">
        {t('status.filterEmptyTitle', { category: categoryLabel })}
      </h1>
      <p className="max-w-md text-sm text-paper-dim">{t('status.filterEmptyBody')}</p>
      <button
        type="button"
        onClick={onClear}
        className="rounded-lg bg-paper px-4 py-2 text-sm font-semibold text-ink hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
      >
        {t('index.clearFilters')}
      </button>
    </div>
  );
});
