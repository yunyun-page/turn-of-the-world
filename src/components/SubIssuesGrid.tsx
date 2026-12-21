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
  const pageCount = Math.max(1, Math.ceil(issues.length / PAGE_SIZE));

  // 이슈 목록(주차·필터)이 바뀌면 첫 페이지로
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
      className="hidden min-h-0 flex-col gap-2 overflow-hidden lg:col-span-5 lg:flex"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
        {visible.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-2xl bg-panel p-6 text-center text-sm text-paper-dim ring-1 ring-white/10">
            이번 주 서브 이슈가 없습니다.
          </div>
        ) : (
          visible.map((issue) => {
            const meta = CATEGORY_META[issue.category];
            const isFocused = issue.id === focusedId;
            return (
              <button
                key={issue.id}
                type="button"
                onClick={() => onSelect(issue)}
                aria-pressed={isFocused}
                className={`pressable hover-lift flex min-h-0 flex-1 gap-3 overflow-hidden rounded-2xl bg-panel p-3 text-left ring-1 hover:bg-panel-2 ${
                  isFocused ? 'ring-paper/50' : 'ring-white/10 hover:ring-white/25'
                }`}
              >
                {/* 썸네일 */}
                <span className="relative block w-28 shrink-0 overflow-hidden rounded-xl">
                  {issue.image ? (
                    <img
                      src={issue.image.src}
                      alt={issue.image.alt}
                      className="absolute inset-0 h-full w-full object-cover"
                      draggable={false}
                    />
                  ) : (
                    <span
                      className={`absolute inset-0 bg-gradient-to-br ${meta.gradient}`}
                      aria-hidden
                    >
                      <span className="absolute bottom-1.5 left-2 font-display text-lg font-bold text-white/25">
                        {String(Number(issue.id.split('-').pop()) || 0).padStart(2, '0')}
                      </span>
                    </span>
                  )}
                </span>

                {/* 텍스트 */}
                <span className="flex min-w-0 flex-1 flex-col gap-1 overflow-hidden">
                  <span className="flex items-center gap-2 text-[11px] text-paper-dim">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden
                    />
                    <span className="font-semibold text-paper">{meta.label}</span>
                    <span className="truncate">{issue.region}</span>
                    <span className="ml-auto shrink-0 font-mono">{issue.date.slice(5)}</span>
                  </span>
                  <span className="line-clamp-2 font-display text-[15px] font-semibold leading-snug tracking-[-0.02em] text-paper">
                    {issue.headline}
                  </span>
                  <span className="line-clamp-2 text-xs leading-relaxed text-paper-dim">
                    {issue.summary}
                  </span>
                  <span className="mt-auto truncate text-[11px] text-paper-dim/80">
                    {issue.image
                      ? `${issue.image.credit} · ${issue.image.license}`
                      : '사진 검증 대기 중'}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* 미니 페이지네이션 (스크롤 없이 페이지 전환) */}
      {issues.length > PAGE_SIZE && (
        <div className="flex shrink-0 items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            aria-label="이전 서브 이슈 페이지"
            className="pressable-sm rounded-full bg-white/5 p-1.5 text-paper ring-1 ring-white/10 enabled:hover:bg-white/15 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <span className="font-mono text-xs text-paper-dim">
            {page + 1} / {pageCount}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            disabled={page >= pageCount - 1}
            aria-label="다음 서브 이슈 페이지"
            className="pressable-sm rounded-full bg-white/5 p-1.5 text-paper ring-1 ring-white/10 enabled:hover:bg-white/15 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}
    </section>
  );
}
