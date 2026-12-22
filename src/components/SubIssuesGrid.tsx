import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CATEGORY_META } from '../lib/category';
import type { IssueItem } from '../types/chronicle';

interface SubIssuesGridProps {
  /** 포커스가 아닌 이슈들 (표시 순서 유지) */
  issues: IssueItem[];
  focusedId: string | null;
  onSelect: (issue: IssueItem) => void;
}

const PAGE_SIZE = 3;

export function SubIssuesGrid({ issues, focusedId, onSelect }: SubIssuesGridProps) {
  const [page, setPage] = useState(0);
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());
  const pageCount = Math.max(1, Math.ceil(issues.length / PAGE_SIZE));

  const issuesKey = issues.map((i) => i.id).join(',');
  useEffect(() => {
    setPage(0);
  }, [issuesKey]);

  const visible = useMemo(
    () => issues.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE),
    [issues, page],
  );

  return (
    <section
      aria-label="서브 이슈"
      className="hidden min-h-0 flex-col overflow-hidden rounded-card bg-panel ring-1 ring-outline-variant lg:col-span-5 lg:flex"
    >
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-outline-variant px-4">
        <span className="text-xs font-semibold text-paper">이번 주 다른 이슈</span>
        <span className="font-mono text-[10px] text-paper-dim">
          {String(issues.length).padStart(2, '0')} STORIES
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
        {visible.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-paper-dim">
            이번 주 서브 이슈가 없습니다.
          </div>
        ) : (
          visible.map((issue, index) => {
            const meta = CATEGORY_META[issue.category];
            const isFocused = issue.id === focusedId;
            const showImg = Boolean(issue.image && !failedImages.has(issue.id));
            return (
              <button
                key={issue.id}
                type="button"
                onClick={() => onSelect(issue)}
                aria-pressed={isFocused}
                className={`pressable group flex min-h-0 flex-1 items-stretch gap-3 overflow-hidden px-4 py-3 text-left transition-colors hover:bg-raised-panel focus-visible:bg-raised-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-paper ${
                  index < visible.length - 1 ? 'border-b border-outline-variant' : ''
                } ${isFocused ? 'bg-raised-panel' : ''}`}
              >
                <span className="relative block w-24 shrink-0 self-stretch overflow-hidden rounded-thumb bg-panel-2 ring-1 ring-outline-variant">
                  {showImg && issue.image ? (
                    <img
                      src={issue.image.src}
                      alt={issue.image.alt}
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setFailedImages((prev) => {
                          const next = new Set(prev);
                          next.add(issue.id);
                          return next;
                        })
                      }
                      className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      draggable={false}
                    />
                  ) : (
                    <span
                      className={`absolute inset-0 bg-gradient-to-br ${meta.gradient}`}
                      aria-hidden="true"
                    >
                      <span className="absolute bottom-1.5 left-2 font-display text-lg font-bold text-white/25">
                        {String(Number(issue.id.split('-').pop()) || 0).padStart(2, '0')}
                      </span>
                    </span>
                  )}
                </span>

                {/* 텍스트 */}
                <span className="flex min-w-0 flex-1 flex-col overflow-hidden">
                  <span className="flex items-center gap-1.5 text-[10px] text-paper-dim sm:text-[11px]">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-paper">{meta.label}</span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className="min-w-0 truncate">{issue.region}</span>
                    <span className="ml-auto shrink-0 font-mono">{issue.date.slice(5)}</span>
                  </span>
                  <span className="mt-1.5 line-clamp-2 font-display text-[15px] font-semibold leading-snug tracking-[-0.02em] text-paper transition group-hover:text-white">
                    {issue.headline}
                  </span>
                  <span className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-paper-dim sm:text-xs">
                    {issue.summary}
                  </span>
                  <span className="mt-auto truncate pt-1.5 font-mono text-[10px] text-paper-dim/75">
                    {issue.image
                      ? `${issue.image.credit} · ${issue.image.license}`
                      : '사진 준비 중'}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* 미니 페이지네이션 (스크롤 없이 페이지 전환) */}
      {issues.length > PAGE_SIZE && (
        <div className="flex shrink-0 items-center justify-center gap-3 border-t border-outline-variant py-1.5">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            aria-label="이전 서브 이슈 페이지"
            className="pressable-sm rounded-full bg-panel p-1.5 text-paper ring-1 ring-outline-variant enabled:hover:bg-raised-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="font-mono text-xs text-paper-dim">
            {page + 1} / {pageCount}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            disabled={page >= pageCount - 1}
            aria-label="다음 서브 이슈 페이지"
            className="pressable-sm rounded-full bg-panel p-1.5 text-paper ring-1 ring-outline-variant enabled:hover:bg-raised-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
