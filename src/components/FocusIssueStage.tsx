import { useEffect, useRef, useState } from 'react';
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
  const [imgError, setImgError] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setImgError(false);
  }, [issue.id]);

  useEffect(() => {
    if (lightboxOpen) {
      prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      closeBtnRef.current?.focus();
    } else if (prevFocusRef.current) {
      prevFocusRef.current.focus();
      prevFocusRef.current = null;
    }
  }, [lightboxOpen]);

  const showImage = Boolean(image && !imgError);

  return (
    <section
      aria-label="포커스 이슈"
      className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-panel ring-1 ring-white/10 lg:col-span-7 lg:flex-none"
    >
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={issue.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: reduceMotion ? 0.06 : 0.14, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: reduceMotion ? 0.04 : 0.08, ease: EASE_OUT } }}
          className="totw-focus-inner absolute inset-0 flex min-h-0 flex-col overflow-hidden"
        >
          {/* 미디어 영역: 모바일 상단 약 48~52% / 데스크톱 풀블리드 */}
          <div className="totw-focus-media relative h-[48%] shrink-0 overflow-hidden sm:h-[52%] lg:absolute lg:inset-0 lg:h-auto">
            {showImage && image ? (
              <button
                type="button"
                onClick={onToggleLightbox}
                title="사진 크게 보기 (F)"
                className="block h-full w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-paper"
                aria-label="사진 전체 화면으로 보기"
              >
                {image.blurDataUrl && (
                  <img
                    src={image.blurDataUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
                    draggable={false}
                  />
                )}
                <img
                  src={image.src}
                  alt={image.alt}
                  decoding="async"
                  fetchPriority="high"
                  onError={() => setImgError(true)}
                  className="absolute inset-0 h-full w-full object-cover"
                  draggable={false}
                />
              </button>
            ) : (
              <div
                className={`block h-full w-full bg-gradient-to-br ${meta.gradient}`}
              >
                <div className="flex h-full w-full flex-col items-start justify-between p-5 lg:p-8">
                  <span className="font-mono text-xs font-semibold tracking-[0.3em] text-white/60">
                    {weekEntry.code} · {meta.label.toUpperCase()}
                  </span>
                  <span className="font-display text-6xl font-bold leading-none text-white/15 sm:text-7xl lg:text-9xl" aria-hidden="true">
                    {weekEntry.code}
                  </span>
                  <span className="max-w-xs text-xs leading-relaxed text-white/65 lg:hidden">
                    해당 이슈의 공식 자유 라이선스 사진을 준비 중입니다.
                  </span>
                </div>
              </div>
            )}

            {/* 데스크톱 하단 그라데이션 */}
            <div
              className="lead-scrim pointer-events-none absolute inset-x-0 bottom-0 hidden h-3/4 lg:block"
              aria-hidden="true"
            />
            {showImage && (
              <span className="pointer-events-none absolute right-4 top-4 hidden rounded-full bg-ink/75 p-2 text-paper ring-1 ring-outline/60 lg:block" aria-hidden="true">
                <Maximize2 className="h-4 w-4" />
              </span>
            )}
          </div>

          {/* 텍스트 영역: 모바일 하단 카드 / 데스크톱 하단 오버레이 */}
          <div className="totw-focus-body relative flex min-h-0 flex-1 flex-col gap-2 overflow-hidden bg-panel p-4 lg:absolute lg:inset-x-0 lg:bottom-0 lg:bg-transparent lg:p-6">
            <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
              <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-paper">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: meta.color }}
                  aria-hidden="true"
                />
                {meta.label}
              </span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="min-w-0 truncate text-paper-dim lg:text-white/85">
                {issue.region}
              </span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="shrink-0 font-mono text-paper-dim lg:text-white/80">
                {issue.date}
              </span>
              <span className="hidden text-white/30 lg:inline" aria-hidden="true">·</span>
              <span
                className="hidden shrink-0 font-mono font-semibold lg:inline"
                style={{ color: weekAccent }}
              >
                {weekEntry.code}
              </span>
              {weekEntry.weekTheme && (
                <>
                  <span className="hidden text-white/30 lg:inline" aria-hidden="true">·</span>
                  <span className="hidden min-w-0 truncate text-xs text-white/60 lg:inline">
                    {weekEntry.weekTheme}
                  </span>
                </>
              )}
            </div>

            <h1 className="totw-focus-headline line-clamp-2 shrink-0 font-display text-[20px] font-bold leading-[26px] tracking-[-0.02em] text-paper lg:text-4xl lg:leading-[42px]">
              {issue.headline}
            </h1>

            <p className="totw-focus-summary line-clamp-3 max-w-[65ch] shrink-0 text-sm leading-relaxed text-paper-dim lg:text-base lg:leading-6 lg:text-white/85">
              {issue.summary}
            </p>

            {/* 출처 및 사진 라이선스 영역 */}
            <div className="mt-auto flex min-w-0 shrink-0 flex-col gap-2 border-t border-outline-variant pt-2 lg:gap-2 lg:pt-3">
              {showImage && image && (
                <div className="order-1 flex min-w-0 items-center gap-2 lg:order-2">
                  <p className="min-w-0 flex-1 truncate text-[10px] text-white/65 lg:text-[11px]" title={image.caption}>
                    {image.caption} · {image.credit} · {image.license}
                  </p>
                  <a
                    href={image.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex min-h-6 shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-paper-dim underline underline-offset-2 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper lg:hidden"
                  >
                    원본 <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              )}

              <div className="order-2 flex min-w-0 items-start gap-2 lg:order-1 lg:items-center">
                {issue.sources.length > 0 ? (
                  <>
                    <span className="hidden shrink-0 items-center gap-1 text-[11px] font-medium text-paper-dim lg:inline-flex">
                      <Link2 className="h-3 w-3" aria-hidden="true" />
                      출처
                    </span>
                    <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                      {issue.sources.map((source) => (
                        <a
                          key={source.url}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex min-h-6 max-w-[44vw] shrink-0 items-center gap-1 truncate rounded-full bg-raised-panel/90 px-2.5 py-1 text-[11px] font-medium text-paper ring-1 ring-outline-variant transition hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper lg:max-w-[220px] lg:text-[12px]"
                          title={`${source.publisher} — ${source.title}`}
                        >
                          <span className="truncate">{source.publisher}</span>
                          <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </>
                ) : (
                  <span className="min-w-0 truncate text-[11px] text-paper-dim/75">
                    출처 정리 중
                  </span>
                )}
                {showImage && image && (
                  <a
                    href={image.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="ml-auto hidden min-h-6 shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-white/75 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper lg:inline-flex"
                  >
                    원본 사진 <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* 라이트박스 */}
      <AnimatePresence>
        {lightboxOpen && showImage && image && (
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
                ref={closeBtnRef}
                type="button"
                onClick={onCloseLightbox}
                aria-label="닫기 (Esc)"
                className="pressable-sm rounded-full bg-white/10 p-2 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
              >
                <X className="h-5 w-5" aria-hidden="true" />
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
              <p className="truncate text-xs text-white/65">
                {image.credit} · {image.license}
                {' · '}
                <a
                  href={image.sourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="rounded underline underline-offset-2 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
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
