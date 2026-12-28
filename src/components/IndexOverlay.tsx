import {
  forwardRef,
  memo,
  useDeferredValue,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Search, X } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import { CATEGORY_META, CATEGORY_ORDER } from '../lib/category';
import { formatDateRange, formatShortDate } from '../lib/chronicleStream';
import { buildThumbnailSrcSet, getImageVariantSrc, THUMBNAIL_IMAGE_SIZES } from '../lib/responsiveImage';
import { resolveContentLang } from '../lib/lang';
import { t } from '../lib/i18n';
import type { CategoryId, IndexManifestItem, MonthMeta } from '../types/chronicle';
import { LocalizedText } from './LocalizedText';

function highlightMatch(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: ReactNode[] = [];
  let from = 0;
  let idx = lower.indexOf(needle, from);
  let key = 0;
  while (idx >= 0 && key < 40) {
    if (idx > from) parts.push(text.slice(from, idx));
    parts.push(
      <mark key={key} className="rounded-sm bg-[#ee5a36]/35 px-0.5 text-paper">
        {text.slice(idx, idx + needle.length)}
      </mark>,
    );
    key += 1;
    from = idx + needle.length;
    idx = lower.indexOf(needle, from);
  }
  if (from < text.length) parts.push(text.slice(from));
  return parts.length > 0 ? parts : text;
}

interface IndexIssueCardProps {
  item: IndexManifestItem;
  isActive: boolean;
  query?: string;
  reduceMotion?: boolean;
  onSelectIndex: (index: number) => void;
}

const IndexIssueCard = memo(function IndexIssueCard({
  item,
  isActive,
  query = '',
  reduceMotion = false,
  onSelectIndex,
}: IndexIssueCardProps) {
  const meta = CATEGORY_META[item.category];
  const imageSrc = item.image?.src;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgFailed = Boolean(imageSrc && failedSrc === imageSrc);
  const showImg = Boolean(item.image && !imgFailed);

  return (
    <button
      type="button"
      onClick={() => onSelectIndex(item.index)}
      aria-current={isActive ? 'true' : undefined}
      className={`pressable-sm group flex items-stretch gap-3 overflow-hidden rounded-xl bg-panel p-2.5 text-left ring-1 transition hover:bg-raised-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper ${
        isActive ? 'ring-2 ring-[#ee5a36]' : 'ring-outline-variant hover:ring-outline'
      }`}
    >
      <span className="relative block h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-panel-2 ring-1 ring-outline-variant">
        {showImg && item.image ? (
          <img
            src={getImageVariantSrc(item.image.src, 240)}
            srcSet={buildThumbnailSrcSet(item.image.src)}
            sizes={THUMBNAIL_IMAGE_SIZES}
            alt={item.image.alt}
            lang={resolveContentLang(item.image.lang ?? item.lang, item.image.alt)}
            loading="lazy"
            decoding="async"
            onError={() => setFailedSrc(item.image?.src ?? null)}
            className={`h-full w-full object-cover transition duration-300 ${reduceMotion ? '' : 'group-hover:scale-[1.04]'}`}
            draggable={false}
          />
        ) : (
          <span
            className={`block h-full w-full bg-gradient-to-br ${meta.gradient}`}
            aria-hidden="true"
          />
        )}
      </span>

      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <span className="flex items-center gap-1.5 text-[10px] text-paper-dim">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: meta.color }}
            aria-hidden="true"
          />
          <span className="font-medium text-paper">{meta.label}</span>
          <span
            className="ml-auto shrink-0 font-mono"
            title={item.endDate ? formatDateRange(item.date, item.endDate) : undefined}
          >
            {formatShortDate(item.date)}
            {item.endDate && item.endDate > item.date ? ' –' : ''}
          </span>
        </span>
        <LocalizedText
          as="span"
          lang={item.lang}
          text={item.headline}
          className="line-clamp-2 font-display text-[13px] font-semibold leading-snug text-paper/90 group-hover:text-paper"
        >
          {highlightMatch(item.headline, query)}
        </LocalizedText>
      </span>
    </button>
  );
});

function computeGridColumns(): number {
  if (typeof window === 'undefined') return 1;
  const w = window.innerWidth;
  if (w >= 1280) return 4;
  if (w >= 1024) return 3;
  if (w >= 640) return 2;
  return 1;
}

type VirtualRow =
  | { kind: 'header'; key: string; month: MonthMeta; count: number }
  | { kind: 'card'; key: string; items: IndexManifestItem[] };

interface VirtualIndexListProps {
  loading: boolean;
  error: string | null;
  itemsCount: number;
  filteredCount: number;
  filterActive: boolean;
  normalizedQuery: string;
  activeCategory: string | null;
  itemsByMonth: Map<number, IndexManifestItem[]>;
  visibleMonths: MonthMeta[];
  activeId: string | null;
  gridColumns: number;
  reduceMotion: boolean;
  onSelectIndex: (index: number) => void;
  onClearFilters: () => void;
}

export interface VirtualIndexListHandle {
  jumpToMonth: (month: number) => void;
}

const VirtualIndexList = forwardRef<VirtualIndexListHandle, VirtualIndexListProps>(
  function VirtualIndexList(
    {
      loading,
      error,
      itemsCount,
      filteredCount,
      filterActive,
      normalizedQuery,
      activeCategory,
      itemsByMonth,
      visibleMonths,
      activeId,
      gridColumns,
      reduceMotion,
      onSelectIndex,
      onClearFilters,
    },
    ref,
  ) {
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);

    // 월별 카테고리 분포는 nav 매니페스트 예산(≤3072B)을 지키기 위해 인덱스 아이템에서 계산
    const monthCategoryCounts = useMemo(() => {
      const counts: Record<string, Partial<Record<string, number>>> = {};
      for (const [month, monthItems] of itemsByMonth) {
        const bucket = (counts[String(month)] ??= {});
        for (const item of monthItems) {
          bucket[item.category] = (bucket[item.category] ?? 0) + 1;
        }
      }
      return counts;
    }, [itemsByMonth]);

    // 섹션 헤더 + 카드(열 수 단위로 묶음)를 평탄한 가상화 행 목록으로 구성
    const virtualRows = useMemo<VirtualRow[]>(() => {
      const rows: VirtualRow[] = [];
      for (const month of visibleMonths) {
        const monthItems = itemsByMonth.get(month.month) ?? [];
        rows.push({
          kind: 'header',
          key: `h-${month.month}`,
          month,
          count: monthItems.length,
        });
        for (let i = 0; i < monthItems.length; i += gridColumns) {
          rows.push({
            kind: 'card',
            key: `c-${month.month}-${i}`,
            items: monthItems.slice(i, i + gridColumns),
          });
        }
      }
      return rows;
    }, [itemsByMonth, visibleMonths, gridColumns]);

    const rowVirtualizer = useVirtualizer({
      count: virtualRows.length,
      getScrollElement: () => scrollContainerRef.current,
      estimateSize: (index) => {
        const row = virtualRows[index];
        if (!row) return 96;
        return row.kind === 'header' ? 64 : 104;
      },
      overscan: 4,
      // SSR/정적 렌더에서도 첫 화면 행이 렌더되도록 초기 뷰포트 크기 제공
      initialRect: { width: 1000, height: 900 },
    });

    useImperativeHandle(
      ref,
      () => ({
        jumpToMonth: (month: number) => {
          const headerIdx = virtualRows.findIndex(
            (row) => row.kind === 'header' && row.month.month === month,
          );
          if (headerIdx < 0) return;
          rowVirtualizer.scrollToIndex(headerIdx, {
            align: 'start',
            behavior: reduceMotion ? 'auto' : 'smooth',
          });
        },
      }),
      [virtualRows, rowVirtualizer, reduceMotion],
    );

    return (
      <div
        ref={scrollContainerRef}
        data-overlay-scroll
        className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
      >
        {error ? (
          <div role="alert" className="flex h-full items-center justify-center p-6 text-center text-sm text-paper-dim">
            {error}
          </div>
        ) : loading && itemsCount === 0 ? (
          <div className="flex h-full items-center justify-center p-6">
            <div role="status" className="flex flex-col items-center gap-2 text-paper-dim">
              <div aria-hidden="true" className="h-6 w-6 motion-safe:animate-spin rounded-full border-2 border-white/20 border-t-paper" />
              <span className="font-mono text-xs">{t('index.loading')}</span>
            </div>
          </div>
        ) : filterActive && filteredCount === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-paper-dim">
            <p>{t('index.emptyFilter')}</p>
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex min-h-8 items-center rounded-lg bg-panel px-3 text-xs font-medium text-paper ring-1 ring-outline hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
            >
              {t('index.clearFilters')}
            </button>
          </div>
        ) : (
          <div>
            {filterActive && (
              <p className="mb-4 font-mono text-xs text-paper-dim" role="status">
                {activeCategory
                  ? t('index.resultSummaryWithCategory', {
                      category: CATEGORY_META[activeCategory as keyof typeof CATEGORY_META]?.label ?? '',
                      count: filteredCount,
                    })
                  : t('index.resultSummary', { count: filteredCount })}
              </p>
            )}
            <div
              className="relative w-full"
              style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
            >
              {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                const row = virtualRows[virtualRow.index];
                if (!row) return null;
                return (
                  <div
                    key={row.key}
                    data-index={virtualRow.index}
                    ref={rowVirtualizer.measureElement}
                    className="absolute left-0 top-0 w-full"
                    style={{ transform: `translateY(${virtualRow.start}px)` }}
                  >
                    {row.kind === 'header' ? (
                      <section
                        id={`index-month-${row.month.month}`}
                        className="scroll-mt-4 pb-3 pt-4 first:pt-0"
                      >
                        <div className="flex items-baseline justify-between border-b border-outline-variant pb-2">
                          <div className="flex min-w-0 items-baseline gap-2">
                            <h3 className="shrink-0 font-display text-lg font-bold text-paper">
                              {t('index.monthHeading', { month: row.month.month })}
                            </h3>
                            <LocalizedText as="span" lang="en" className="min-w-0 truncate text-xs text-paper-dim">
                              {row.month.title}
                            </LocalizedText>
                            <span className="hidden text-xs text-paper-dim sm:inline">
                              · {row.month.themeLine}
                            </span>
                          </div>
                          <span className="flex shrink-0 items-center gap-2 font-mono text-xs text-paper-dim">
                            {monthCategoryCounts?.[String(row.month.month)] && (
                              <span
                                className="hidden items-center gap-1 sm:inline-flex"
                                aria-hidden="true"
                              >
                                {CATEGORY_ORDER.map((category) => {
                                  const n =
                                    monthCategoryCounts[String(row.month.month)]?.[category] ?? 0;
                                  if (n === 0) return null;
                                  return (
                                    <span
                                      key={category}
                                      title={t('index.categoryCountTitle', {
                                        category: CATEGORY_META[category].label,
                                        count: n,
                                      })}
                                      className="h-1.5 rounded-full"
                                      style={{
                                        width: `${Math.max(6, Math.min(28, n * 3))}px`,
                                        backgroundColor: CATEGORY_META[category].color,
                                      }}
                                    />
                                  );
                                })}
                              </span>
                            )}
                            {t('index.monthCount', { count: row.count })}
                          </span>
                        </div>
                      </section>
                    ) : (
                      <div
                        className="grid gap-3 pb-3"
                        style={{
                          gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))`,
                        }}
                      >
                        {row.items.map((item) => (
                          <IndexIssueCard
                            key={item.id}
                            item={item}
                            isActive={item.id === activeId}
                            query={normalizedQuery}
                            reduceMotion={reduceMotion}
                            onSelectIndex={onSelectIndex}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  },
);

interface IndexOverlayProps {
  open: boolean;
  items: IndexManifestItem[];
  loading?: boolean;
  error?: string | null;
  totalCount?: number;
  monthCounts?: number[];
  months: MonthMeta[];
  activeId: string | null;
  activeMonth: number;
  categoryFilter?: CategoryId | null;
  onCategoryFilterChange?: (category: CategoryId | null) => void;
  onSelectIndex: (index: number) => void;
  onClose: () => void;
  reduceMotion: boolean;
}

function IndexOverlayComponent({
  open,
  items,
  loading = false,
  error = null,
  totalCount,
  monthCounts,
  months,
  activeId,
  activeMonth,
  categoryFilter,
  onCategoryFilterChange,
  onSelectIndex,
  onClose,
  reduceMotion,
}: IndexOverlayProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<VirtualIndexListHandle | null>(null);
  const [query, setQuery] = useState('');
  const [localCategory, setLocalCategory] = useState<CategoryId | null>(null);
  const activeCategory = categoryFilter !== undefined ? categoryFilter : localCategory;
  const setActiveCategory = (category: CategoryId | null) => {
    if (onCategoryFilterChange) onCategoryFilterChange(category);
    if (categoryFilter === undefined) setLocalCategory(category);
  };
  const [gridColumns, setGridColumns] = useState<number>(computeGridColumns);
  const deferredQuery = useDeferredValue(query);
  const normalizedQuery = deferredQuery.trim().toLowerCase();

  useEffect(() => {
    if (!open) {
      setQuery('');
      setLocalCategory(null);
    }
  }, [open]);

  // 반응형 그리드 열 수 추적(가상화 행당 카드 수 계산용)
  useEffect(() => {
    if (!open) return;
    const compute = () => setGridColumns(computeGridColumns());
    compute();
    window.addEventListener('resize', compute);
    return () => window.removeEventListener('resize', compute);
  }, [open]);

  const filteredItems = useMemo(() => {
    const matched: IndexManifestItem[] = [];
    for (const item of items) {
      if (activeCategory && item.category !== activeCategory) continue;
      if (normalizedQuery) {
        const haystack = `${item.headline} ${item.date} ${CATEGORY_META[item.category].label}`.toLowerCase();
        if (!haystack.includes(normalizedQuery)) continue;
      }
      matched.push(item);
    }
    return matched;
  }, [items, normalizedQuery, activeCategory]);

  const itemsByMonth = useMemo(() => {
    const grouped = new Map<number, IndexManifestItem[]>();
    for (const item of filteredItems) {
      const list = grouped.get(item.month);
      if (list) {
        list.push(item);
      } else {
        grouped.set(item.month, [item]);
      }
    }
    return grouped;
  }, [filteredItems]);

  const visibleMonths = useMemo(
    () => months.filter((m) => (itemsByMonth.get(m.month)?.length ?? 0) > 0),
    [months, itemsByMonth],
  );

  const filterActive = Boolean(normalizedQuery || activeCategory);

  const handleSelectIndex = (index: number) => {
    onSelectIndex(index);
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      ariaLabel={t('index.title')}
      reduceMotion={reduceMotion}
      initialFocusRef={closeBtnRef}
      className="flex flex-col bg-ink/98 backdrop-blur-md"
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4">
        <div className="flex min-w-0 items-baseline gap-2">
          <h2 className="font-display text-base font-bold text-paper">{t('index.title')}</h2>
          <span className="hidden truncate font-mono text-xs text-paper-dim sm:inline">
            {t('index.totalCount', { count: totalCount ?? items.length })}
          </span>
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
          <label className="relative flex min-w-0 max-w-xs flex-1 items-center">
            <span className="sr-only">{t('index.searchLabel')}</span>
            <Search
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-paper-dim"
              aria-hidden="true"
            />
            <input
              type="search"
              name="index-search"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('index.searchPlaceholder')}
              className="min-h-8 w-full rounded-lg bg-panel py-1 pl-8 pr-9 text-base text-paper ring-1 ring-outline transition placeholder:text-paper-dim focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper sm:text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={t('index.searchClear')}
                className="absolute right-1 flex h-8 w-8 items-center justify-center rounded-full text-paper-dim hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </label>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={t('index.closeLabel')}
            className="pressable-sm flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-paper hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 월 빠른 이동 스트립 */}
      <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-white/10 px-3 py-2 sm:px-5">
        {months.map((m) => {
          const count = filterActive
            ? (itemsByMonth.get(m.month)?.length ?? 0)
            : monthCounts
              ? (monthCounts[m.month - 1] ?? 0)
              : (itemsByMonth.get(m.month)?.length ?? 0);
          const isCurrent = m.month === activeMonth;
          return (
            <button
              key={m.month}
              type="button"
              disabled={count === 0}
              aria-label={t('nav.monthJumpLabel', { month: m.month })}
              aria-current={isCurrent ? 'true' : undefined}
              onClick={() => listRef.current?.jumpToMonth(m.month)}
              className={`inline-flex min-h-8 shrink-0 items-center rounded-full px-3 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:opacity-30 ${
                isCurrent
                  ? 'bg-paper font-semibold text-ink'
                  : 'text-paper-dim hover:bg-white/10 hover:text-paper'
              }`}
            >
              {t('nav.monthShort', { month: m.month })} <span className="font-mono">{count}</span>
            </button>
          );
        })}
      </div>

      {/* 카테고리 필터 칩 */}
      <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-white/10 px-3 py-2 sm:px-5">
        <span className="mr-1 shrink-0 text-[11px] font-medium text-paper-dim">
          {t('index.categoryLabel')}
        </span>
        <button
          type="button"
          onClick={() => setActiveCategory(null)}
          aria-pressed={activeCategory === null}
          className={`inline-flex min-h-8 shrink-0 items-center rounded-full px-3 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper ${
            activeCategory === null
              ? 'bg-paper font-semibold text-ink'
              : 'text-paper-dim hover:bg-white/10 hover:text-paper'
          }`}
        >
          {t('index.categoryAll')}
        </button>
        {CATEGORY_ORDER.map((category) => {
          const meta = CATEGORY_META[category];
          const isActive = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setActiveCategory(isActive ? null : category)}
              aria-pressed={isActive}
              className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper ${
                isActive
                  ? 'bg-paper font-semibold text-ink'
                  : 'text-paper-dim hover:bg-white/10 hover:text-paper'
              }`}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: meta.color }}
                aria-hidden="true"
              />
              {meta.label}
            </button>
          );
        })}
      </div>

      <VirtualIndexList
        ref={listRef}
        loading={loading}
        error={error}
        itemsCount={items.length}
        filteredCount={filteredItems.length}
        filterActive={filterActive}
        normalizedQuery={normalizedQuery}
        activeCategory={activeCategory}
        itemsByMonth={itemsByMonth}
        visibleMonths={visibleMonths}
        activeId={activeId}
        gridColumns={gridColumns}
        reduceMotion={reduceMotion}
        onSelectIndex={handleSelectIndex}
        onClearFilters={() => {
          setQuery('');
          setActiveCategory(null);
        }}
      />

      <div className="shrink-0 border-t border-white/10 px-4 py-2 text-center text-[11px] text-paper-dim">
        {t('index.footer')}
      </div>
    </ModalDialog>
  );
}

export const IndexOverlay = memo(IndexOverlayComponent, (prev, next) => {
  if (!prev.open && !next.open) return true;
  return (
    prev.open === next.open &&
    prev.items === next.items &&
    prev.loading === next.loading &&
    prev.error === next.error &&
    prev.totalCount === next.totalCount &&
    prev.monthCounts === next.monthCounts &&
    prev.months === next.months &&
    prev.activeId === next.activeId &&
    prev.activeMonth === next.activeMonth &&
    prev.categoryFilter === next.categoryFilter &&
    prev.onCategoryFilterChange === next.onCategoryFilterChange &&
    prev.onSelectIndex === next.onSelectIndex &&
    prev.onClose === next.onClose &&
    prev.reduceMotion === next.reduceMotion
  );
});
