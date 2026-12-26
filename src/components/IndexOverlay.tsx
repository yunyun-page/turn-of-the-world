import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { usePresence } from '../hooks/usePresence';
import { CATEGORY_META } from '../lib/category';
import { formatShortDate } from '../lib/chronicleStream';
import { buildThumbnailSrcSet, getImageVariantSrc, THUMBNAIL_IMAGE_SIZES } from '../lib/responsiveImage';
import { resolveContentLang } from '../lib/lang';
import type { IndexManifestItem, MonthMeta } from '../types/chronicle';
import { LocalizedText } from './LocalizedText';

interface IndexIssueCardProps {
  item: IndexManifestItem;
  isActive: boolean;
  onSelectIndex: (index: number) => void;
}

const IndexIssueCard = memo(function IndexIssueCard({
  item,
  isActive,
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
        isActive ? 'ring-2 ring-[#ee5a36]' : 'ring-white/10 hover:ring-white/25'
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
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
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
          <span className="ml-auto shrink-0 font-mono">
            {formatShortDate(item.date)}
          </span>
        </span>
        <LocalizedText
          as="span"
          lang={item.lang}
          text={item.headline}
          className="line-clamp-2 font-display text-[13px] font-semibold leading-snug text-paper/90 group-hover:text-paper"
        >
          {item.headline}
        </LocalizedText>
      </span>
    </button>
  );
});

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
  onSelectIndex: (index: number) => void;
  onClose: () => void;
  reduceMotion: boolean;
}

export const IndexOverlay = memo(function IndexOverlay({
  open,
  items,
  loading = false,
  error = null,
  totalCount,
  monthCounts,
  months,
  activeId,
  activeMonth,
  onSelectIndex,
  onClose,
  reduceMotion,
}: IndexOverlayProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const jumpCleanupRef = useRef<(() => void) | null>(null);

  const itemsByMonth = useMemo(() => {
    const grouped = new Map<number, IndexManifestItem[]>();
    for (const item of items) {
      const list = grouped.get(item.month);
      if (list) {
        list.push(item);
      } else {
        grouped.set(item.month, [item]);
      }
    }
    return grouped;
  }, [items]);

  useEffect(() => {
    if (open) {
      prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      closeBtnRef.current?.focus();
    } else {
      jumpCleanupRef.current?.();
      if (prevFocusRef.current) {
        prevFocusRef.current.focus();
        prevFocusRef.current = null;
      }
    }
  }, [open]);

  const exitMs = reduceMotion ? 60 : 120;
  const presence = usePresence(open, exitMs);

  useEffect(() => () => {
    jumpCleanupRef.current?.();
  }, []);

  const jumpToMonthSection = (month: number) => {
    const container = scrollContainerRef.current;
    const target = container?.querySelector(`#index-month-${month}`);
    if (!container || !target) return;

    jumpCleanupRef.current?.();

    if (reduceMotion) {
      target.scrollIntoView({ behavior: 'auto', block: 'start' });
      return;
    }

    container.classList.add('index-jumping');
    const finish = () => {
      container.classList.remove('index-jumping');
      container.removeEventListener('scrollend', finish);
      window.clearTimeout(timer);
      if (jumpCleanupRef.current === finish) {
        jumpCleanupRef.current = null;
      }
    };
    const timer = window.setTimeout(finish, 2500);
    container.addEventListener('scrollend', finish, { once: true });
    jumpCleanupRef.current = finish;

    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (!presence.isMounted) return null;

  return (
    <div
      onAnimationEnd={presence.handleAnimationEnd}
      style={{
        animationDuration: presence.isExiting
          ? `${exitMs}ms`
          : `${reduceMotion ? 80 : 180}ms`,
      }}
      className={`fixed inset-0 z-40 flex flex-col bg-ink/98 backdrop-blur-md ${
        presence.isExiting ? 'totw-fade-out pointer-events-none' : 'totw-fade-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="전체 연대기 인덱스"
    >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
            <div className="flex min-w-0 items-baseline gap-2">
              <h2 className="font-display text-base font-bold text-paper">전체 연대기 인덱스</h2>
              <span className="hidden truncate font-mono text-xs text-paper-dim sm:inline">
                전체 {totalCount ?? items.length}건
              </span>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="닫기 (Esc)"
              className="pressable-sm shrink-0 rounded-full bg-white/10 p-2 text-paper hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* 월 빠른 이동 스트립 */}
          <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/10 px-3 py-2 sm:px-5">
            {months.map((m) => {
              const count = monthCounts
                ? (monthCounts[m.month - 1] ?? 0)
                : (itemsByMonth.get(m.month)?.length ?? 0);
              const isCurrent = m.month === activeMonth;
              return (
                <button
                  key={m.month}
                  type="button"
                  disabled={count === 0}
                  onClick={() => jumpToMonthSection(m.month)}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:opacity-30 ${
                    isCurrent
                      ? 'bg-paper font-semibold text-ink'
                      : 'text-paper-dim hover:bg-white/10 hover:text-paper'
                  }`}
                >
                  {m.month}월 <span className="font-mono opacity-70">{count}</span>
                </button>
              );
            })}
          </div>

          <div
            ref={scrollContainerRef}
            data-overlay-scroll
            className="thin-scroll min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5"
          >
            {error ? (
              <div className="flex h-full items-center justify-center p-6 text-center text-sm text-paper-dim">
                {error}
              </div>
            ) : loading && items.length === 0 ? (
              <div className="flex h-full items-center justify-center p-6">
                <div className="flex flex-col items-center gap-2 text-paper-dim">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-paper" />
                  <span className="font-mono text-xs">전체 인덱스 불러오는 중…</span>
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                {months.map((m) => {
                  const monthItems = itemsByMonth.get(m.month);
                  if (!monthItems || monthItems.length === 0) return null;
                  return (
                    <section
                      key={m.month}
                      id={`index-month-${m.month}`}
                      className="index-month-section scroll-mt-4"
                    >
                      <div className="mb-3 flex items-baseline justify-between border-b border-outline-variant pb-2">
                        <div className="flex items-baseline gap-2">
                          <h3 className="font-display text-lg font-bold text-paper">
                            {m.month}월
                          </h3>
                          <LocalizedText as="span" lang="en" className="text-xs text-paper-dim">
                            {m.title}
                          </LocalizedText>
                          <span className="hidden text-xs text-paper-dim/70 sm:inline">
                            · {m.themeLine}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-paper-dim">
                          {monthItems.length}건
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {monthItems.map((item) => (
                          <IndexIssueCard
                            key={item.id}
                            item={item}
                            isActive={item.id === activeId}
                            onSelectIndex={onSelectIndex}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-white/10 px-4 py-2 text-center text-[11px] text-paper-dim">
            사건 요약 출처: Wikipedia Current events (CC BY-SA 4.0) · 사진 출처: Wikimedia Commons / NASA Image Library (각 카드에 저작자·라이선스 표기)
          </div>
        </div>
  );
});
