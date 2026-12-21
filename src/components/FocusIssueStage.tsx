import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Link2, Maximize2, X } from 'lucide-react';
import { CATEGORY_META } from '../lib/category';
import type { IssueItem, WeekEntry } from '../types/chronicle';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

interface FocusIssueStageProps {
  issue: IssueItem;
  weekEntry: WeekEntry;
  weekAccent: string;
  lightboxOpen: boolean;
  onToggleLightbox: () => void;
  onCloseLightbox: () => void;
  reduceMotion: boolean;
}

export function FocusIssueStage({
  issue,
  weekEntry,
  weekAccent,
  lightboxOpen,
  onToggleLightbox,
  onCloseLightbox,
  reduceMotion,
}: FocusIssueStageProps) {
  const meta = CATEGORY_META[issue.category];
  const image = issue.image;

  return (
    <section
      aria-label="포커스 이슈"
      className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-panel ring-1 ring-white/10 lg:col-span-7 lg:flex-none"
    >
      {/* 고빈도 네비게이션(휠·키보드): 움직임 없이 짧은 크로스페이드만 */}
      <AnimatePresence initial={false}>
        <motion.div
          key={issue.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: reduceMotion ? 0.08 : 0.16, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: reduceMotion ? 0.06 : 0.1, ease: EASE_OUT } }}
          className="absolute inset-0 flex min-h-0 flex-col overflow-hidden"
        >
          {/* 미디어 영역: 모바일 상단 약 52% / 데스크톱 풀블리드 */}
          <div className="relative h-[52%] shrink-0 overflow-hidden lg:absolute lg:inset-0 lg:h-auto">
            <button
              type="button"
              onClick={onToggleLightbox}
              disabled={!image}
              title={image ? '사진 크게 보기 (F)' : undefined}
              className={`block h-full w-full ${image ? 'cursor-zoom-in' : 'cursor-default'}`}
              aria-label={image ? '사진 전체 화면으로 보기' : undefined}
            >
              {image ? (
                <>
                  {image.blurDataUrl && (
                    <img
                      src={image.blurDataUrl}
                      alt=""
                      aria-hidden
                      className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
                      draggable={false}
                    />
                  )}
                  <img
                    src={image.src}
                    alt={image.alt}
                    className="absolute inset-0 h-full w-full object-cover"
                    draggable={false}
                  />
                </>
              ) : (
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${meta.gradient}`}
                  aria-hidden
                >
                  <div className="absolute inset-0 flex flex-col items-start justify-between p-5 lg:p-8">
                    <span className="font-mono text-xs font-semibold tracking-[0.3em] text-white/60">
                      {weekEntry.code} · {meta.label.toUpperCase()}
                    </span>
                    <span className="font-display text-7xl font-bold leading-none text-white/15 lg:text-9xl">
                      {weekEntry.code}
                    </span>
                    <span className="max-w-xs text-xs leading-relaxed text-white/50 lg:hidden">
                      사진 검증 대기 중인 슬롯입니다. 라이선스가 확인된 이미지로 교체됩니다.
                    </span>
                  </div>
                </div>
              )}
            </button>

            {/* 데스크톱 하단 그라데이션 (경계가 보이지 않는 이징 다단 그라데이션) */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-3/4 lg:block"
              style={{
                background:
                  'linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.68) 28%, rgba(0,0,0,0.42) 52%, rgba(0,0,0,0.18) 74%, rgba(0,0,0,0) 100%)',
              }}
              aria-hidden
            />
            {image && (
              <span className="pointer-events-none absolute right-3 top-3 hidden rounded-full bg-black/45 p-2 text-white/85 lg:block">
                <Maximize2 className="h-4 w-4" aria-hidden />
              </span>
            )}
          </div>

          {/* 텍스트 영역: 모바일 하단 카드 / 데스크톱 하단 오버레이 */}
          <div className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-hidden bg-panel p-4 lg:absolute lg:inset-x-0 lg:bottom-0 lg:bg-transparent lg:p-6">
            <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
              <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-paper">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: meta.color }}
                  aria-hidden
                />
                {meta.label}
              </span>
              <span className="text-white/30" aria-hidden>·</span>
              <span className="min-w-0 truncate text-paper-dim lg:text-white/85">
                {issue.region}
              </span>
              <span className="text-white/30" aria-hidden>·</span>
              <span className="shrink-0 font-mono text-paper-dim lg:text-white/80">
                {issue.date}
              </span>
              <span className="hidden text-white/30 lg:inline" aria-hidden>·</span>
              <span
                className="hidden shrink-0 font-mono font-semibold lg:inline"
                style={{ color: weekAccent }}
              >
                {weekEntry.code}
              </span>
              {weekEntry.weekTheme && (
                <>
                  <span className="hidden text-white/30 lg:inline" aria-hidden>·</span>
                  <span className="hidden min-w-0 truncate text-xs text-white/60 lg:inline">
                    {weekEntry.weekTheme}
                  </span>
                </>
              )}
            </div>

            <h2 className="line-clamp-2 shrink-0 font-display text-xl font-bold leading-snug tracking-[-0.02em] text-paper lg:text-[34px] lg:leading-[1.2]">
              {issue.headline}
            </h2>

            <p className="line-clamp-3 max-w-[65ch] shrink-0 text-sm leading-relaxed text-paper-dim lg:text-[15px] lg:leading-[1.6] lg:text-white/85">
              {issue.summary}
            </p>

            {/* Keep reporting sources and image provenance visible in the fixed-height reading area. */}
            <div className="mt-auto flex min-w-0 shrink-0 flex-col gap-2 border-t border-white/10 pt-2 lg:gap-2 lg:border-white/15 lg:pt-3">
              {image && (
                <div className="order-1 flex min-w-0 items-center gap-2 lg:order-2">
                  <p className="min-w-0 flex-1 truncate text-[10px] text-white/60 lg:text-[11px]" title={image.caption}>
                    {image.caption} · {image.credit} · {image.license}
                  </p>
                  <a
                    href={image.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-paper-dim underline underline-offset-2 transition hover:text-white lg:hidden"
                  >
                    원본 <ExternalLink className="h-2.5 w-2.5" aria-hidden />
                  </a>
                </div>
              )}

              <div className="order-2 flex min-w-0 items-start gap-2 lg:order-1 lg:items-center">
                {issue.sources.length > 0 ? (
                  <>
                    <span className="hidden shrink-0 items-center gap-1 text-[11px] font-medium text-paper-dim lg:inline-flex">
                      <Link2 className="h-3 w-3" aria-hidden />
                      출처
                    </span>
                    <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                      {issue.sources.map((source) => (
                        <a
                          key={source.url}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex max-w-[44vw] shrink-0 items-center gap-1 truncate rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-paper ring-1 ring-white/10 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper lg:max-w-[220px] lg:text-[11px]"
                          title={`${source.publisher} — ${source.title}`}
                        >
                          <span className="truncate">{source.publisher}</span>
                          <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" aria-hidden />
                        </a>
                      ))}
                    </div>
                  </>
                ) : (
                  <span className="min-w-0 truncate text-[11px] text-paper-dim/70">
                    출처 검증 대기 중
                  </span>
                )}
                {image && (
                  <a
                    href={image.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="ml-auto hidden shrink-0 items-center gap-1 text-[11px] font-medium text-white/70 transition hover:text-white lg:inline-flex"
                  >
                    원본 사진 <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* 라이트박스 */}
      <AnimatePresence>
        {lightboxOpen && image && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: reduceMotion ? 0.08 : 0.18, ease: EASE_OUT } }}
            exit={{ opacity: 0, transition: { duration: reduceMotion ? 0.06 : 0.12, ease: EASE_OUT } }}
            className="fixed inset-0 z-50 flex flex-col bg-black/92 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="사진 크게 보기"
            onClick={onCloseLightbox}
          >
            <div className="flex h-14 shrink-0 items-center justify-between px-4">
              <span className="truncate font-mono text-xs tracking-widest text-white/60">
                {weekEntry.code} · {meta.label}
              </span>
              <button
                type="button"
                onClick={onCloseLightbox}
                aria-label="닫기 (Esc)"
                className="pressable-sm rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4">
              <motion.img
                src={image.src}
                alt={image.alt}
                initial={reduceMotion ? undefined : { scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="max-h-full max-w-full object-contain"
                onClick={(e) => e.stopPropagation()}
                draggable={false}
              />
            </div>
            <div className="shrink-0 space-y-1 px-4 pb-5 pt-3 text-center">
              <p className="truncate text-sm font-medium text-white" title={image.caption}>
                {image.caption}
              </p>
              <p className="truncate text-xs text-white/55">
                {image.credit} · {image.license}
                {' · '}
                <a
                  href={image.sourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline underline-offset-2 hover:text-white"
                  onClick={(e) => e.stopPropagation()}
                >
                  원본 사진 페이지
                </a>
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
