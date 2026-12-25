import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Link2, X } from 'lucide-react';
import { CATEGORY_META } from '../lib/category';
import { formatDisplayDate } from '../lib/chronicleStream';
import type { IssueItem } from '../types/chronicle';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

interface FocusIssueStageProps {
  issue: IssueItem;
  monthLabel: string;
  monthTheme?: string;
  monthAccent: string;
  lightboxOpen: boolean;
  onCloseLightbox: () => void;
  reduceMotion: boolean;
}

export function FocusIssueStage({
  issue,
  monthLabel,
  monthTheme,
  monthAccent,
  lightboxOpen,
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
  const displayDate = formatDisplayDate(issue.date);

  return (
    <section
      aria-label="포커스 이슈"
      className="relative flex min-h-0 flex-1 flex-col overflow-x-clip rounded-2xl bg-panel ring-1 ring-white/10"
    >
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={issue.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: reduceMotion ? 0.06 : 0.14, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: reduceMotion ? 0.04 : 0.08, ease: EASE_OUT } }}
          className="totw-focus-inner relative flex min-h-0 flex-1 flex-col lg:min-h-[calc(100dvh-5rem)] lg:justify-between"
        >
          {/* 단일 고가시성 날짜 스탬프 (모바일 미디어 좌상단 오버레이 / 데스크톱 유동 상단 배치) */}
          <div className="pointer-events-none absolute left-3 top-3 z-20 inline-flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-2 rounded-xl bg-ink/75 px-3 py-1.5 shadow-lg backdrop-blur-md ring-1 ring-white/15 sm:left-5 sm:top-5 sm:max-w-[calc(100%-2.5rem)] sm:gap-2.5 sm:px-3.5 sm:py-2 lg:static lg:ml-5 lg:mt-5 lg:self-start">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: monthAccent }}
              aria-hidden="true"
            />
            <span className="shrink-0 font-mono text-sm font-bold tracking-tight text-paper sm:text-xl">
              {displayDate}
            </span>
            {monthTheme && (
              <span className="hidden border-l border-white/15 pl-2.5 text-xs font-medium text-paper-dim md:inline">
                {monthTheme}
              </span>
            )}
          </div>

          {/* 미디어 영역: 모바일 16:10(최대 45dvh) / 데스크톱 풀블리드 배경 레이어 */}
          <div className="totw-focus-media relative aspect-[16/10] w-full max-h-[45dvh] shrink-0 overflow-hidden rounded-t-2xl lg:absolute lg:inset-0 lg:z-0 lg:aspect-auto lg:h-full lg:max-h-none lg:rounded-2xl">
            {showImage && image ? (
              <div className="relative h-full w-full">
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
              </div>
            ) : (
              <div className={`block h-full w-full bg-gradient-to-br ${meta.gradient}`}>
                <div className="flex h-full w-full flex-col items-start justify-between p-5 lg:p-10">
                  <span className="font-mono text-xs font-semibold tracking-[0.18em] text-white/60">
                    {monthLabel} · {meta.label}
                  </span>
                  <span
                    className="font-display text-5xl font-bold leading-none text-white/15 lg:text-8xl"
                    aria-hidden="true"
                  >
                    {monthLabel}
                  </span>
                  <span className="max-w-xs text-xs leading-relaxed text-white/65 lg:hidden">
                    해당 이슈의 공식 자유 라이선스 사진을 준비 중입니다.
                  </span>
                </div>
              </div>
            )}

            <div
              className="lead-scrim pointer-events-none absolute inset-x-0 bottom-0 hidden h-[85%] lg:block"
              aria-hidden="true"
            />
          </div>

          {/* 텍스트 영역: 모바일 하단 카드 / 데스크톱 유동 하단 콘텐츠 */}
          <div className="totw-focus-body relative z-10 flex flex-1 flex-col gap-2 bg-panel p-4 lg:mt-auto lg:flex-none lg:bg-transparent lg:px-10 lg:pb-7 lg:pt-8">
            <div className="flex min-w-0 max-w-4xl flex-col gap-2 lg:gap-2.5">
              <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-normal">
                <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-paper">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: meta.color }}
                    aria-hidden="true"
                  />
                  {meta.label}
                </span>
                <span className="text-white/30" aria-hidden="true">·</span>
                <span className="min-w-0 break-words text-paper-dim lg:text-white/85">
                  {issue.region}
                </span>
              </div>

              <h1 className="totw-focus-headline shrink-0 break-words font-display text-xl font-bold leading-[1.3] tracking-[-0.02em] text-paper lg:text-5xl lg:leading-[1.15]">
                {issue.headline}
              </h1>

              <p className="totw-focus-summary max-w-[68ch] shrink-0 break-words text-sm leading-relaxed text-paper-dim lg:text-lg lg:leading-relaxed lg:text-white/85">
                {issue.summary}
              </p>
            </div>

            {/* 전체 폭 출처 및 사진 라이선스 바 */}
            <div className="mt-auto flex min-w-0 shrink-0 flex-col gap-2 border-t border-outline-variant pt-2 lg:mt-3 lg:gap-2 lg:border-white/15 lg:pt-3">
              {showImage && image && (
                <div className="order-1 flex min-w-0 flex-wrap items-center gap-2 lg:order-2">
                  <p className="min-w-0 flex-1 break-words text-xs leading-normal text-white/65" title={image.caption}>
                    {image.caption} · {image.credit} · {image.license}
                  </p>
                  <a
                    href={image.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex min-h-6 shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-paper-dim underline underline-offset-2 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper lg:hidden"
                  >
                    원본 <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              )}

              <div className="order-2 flex min-w-0 flex-wrap items-start gap-2 lg:order-1 lg:items-center">
                {issue.sources.length > 0 ? (
                  <>
                    <span className="hidden shrink-0 items-center gap-1 text-xs font-medium text-paper-dim lg:inline-flex">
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
                          className="inline-flex min-h-7 max-w-full items-center gap-1 rounded-full bg-raised-panel/90 px-2.5 py-1 text-xs font-medium leading-snug text-paper ring-1 ring-outline-variant transition hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
                          title={`${source.publisher} — ${source.title}`}
                        >
                          <span className="break-words">{source.publisher}</span>
                          <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </>
                ) : (
                  <span className="min-w-0 break-words text-xs text-paper-dim/75">
                    출처 정리 중
                  </span>
                )}
                {showImage && image && (
                  <a
                    href={image.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="ml-auto hidden min-h-6 shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-white/75 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper lg:inline-flex"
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
            className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-black/92 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="사진 크게 보기"
            onClick={onCloseLightbox}
          >
            <div className="flex min-h-14 shrink-0 items-center justify-between gap-2 px-4 py-2">
              <span className="min-w-0 break-words font-mono text-xs tracking-wider text-white/60">
                {displayDate} · {meta.label}
              </span>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onCloseLightbox}
                aria-label="닫기 (Esc)"
                className="pressable-sm shrink-0 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center px-4">
              <motion.img
                src={image.src}
                alt={image.alt}
                initial={reduceMotion ? undefined : { scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="max-h-[70dvh] max-w-full object-contain"
                onClick={(e) => e.stopPropagation()}
                draggable={false}
              />
            </div>
            <div className="shrink-0 space-y-1 px-4 pb-5 pt-3 text-center">
              <p className="break-words text-sm font-medium leading-relaxed text-white" title={image.caption}>
                {image.caption}
              </p>
              <p className="break-words text-xs leading-relaxed text-white/65">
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
