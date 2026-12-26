import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Link2, Maximize2, X } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import { CATEGORY_META } from '../lib/category';
import { formatDisplayDate } from '../lib/chronicleStream';
import { buildHeroSrcSet, HERO_IMAGE_SIZES } from '../lib/responsiveImage';
import { resolveContentLang } from '../lib/lang';
import type { IssueItem } from '../types/chronicle';
import { LocalizedText } from './LocalizedText';

interface FocusIssueStageProps {
  issue: IssueItem;
  monthLabel: string;
  monthTheme?: string;
  monthAccent: string;
  lightboxOpen: boolean;
  onOpenLightbox?: () => void;
  onCloseLightbox: () => void;
  onHeroReady?: (issueId: string) => void;
  reduceMotion: boolean;
}

export function FocusIssueStage({
  issue,
  monthLabel,
  monthTheme,
  monthAccent,
  lightboxOpen,
  onOpenLightbox,
  onCloseLightbox,
  onHeroReady,
  reduceMotion,
}: FocusIssueStageProps) {
  const meta = CATEGORY_META[issue.category];
  const image = issue.image;
  const [imgError, setImgError] = useState(false);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastReadyIssueIdRef = useRef<string | null>(null);

  const notifyHeroReady = useCallback(
    (issueId: string) => {
      if (lastReadyIssueIdRef.current === issueId) return;
      lastReadyIssueIdRef.current = issueId;
      onHeroReady?.(issueId);
    },
    [onHeroReady],
  );

  useEffect(() => {
    setImgError(false);
  }, [issue.id]);

  useEffect(() => {
    if (!image) {
      notifyHeroReady(issue.id);
    }
  }, [image, issue.id, notifyHeroReady]);

  const handleHeroImgRef = useCallback(
    (el: HTMLImageElement | null) => {
      if (!el || !image) return;
      if (el.complete && el.naturalWidth > 0) {
        setLoadedSrc(image.src);
        notifyHeroReady(issue.id);
      }
    },
    [image, issue.id, notifyHeroReady],
  );

  const showImage = Boolean(image && !imgError);
  const isImgLoaded = Boolean(image && loadedSrc === image.src);
  const isLightboxOpen = lightboxOpen && showImage && Boolean(image);
  const displayDate = formatDisplayDate(issue.date);
  const imageAltLang = image ? resolveContentLang(image.lang ?? issue.lang, image.alt) : undefined;
  const imageCaptionExplicitLang = image?.lang ?? issue.lang;
  const lightboxVisible = Boolean(lightboxOpen && showImage && image);
  const lightboxExitMs = reduceMotion ? 60 : 120;
  const lightboxPresence = usePresence(lightboxVisible, lightboxExitMs);

  return (
    <section
      aria-label="포커스 이슈"
      className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-panel ring-1 ring-outline-variant"
    >
      <div
        key={issue.id}
        style={{ animationDuration: reduceMotion ? '60ms' : '140ms' }}
        className="totw-focus-inner totw-fade-in absolute inset-0 flex min-h-0 flex-col overflow-hidden"
      >
          {/* 단일 고가시성 날짜 스탬프 (데스크톱·모바일 동일 좌상단) */}
          <div className="pointer-events-none absolute left-3 top-3 z-20 inline-flex max-w-[calc(100%-5rem)] items-center gap-2 rounded-xl bg-ink/85 px-3 py-1.5 shadow-lg backdrop-blur-md ring-1 ring-outline-variant sm:left-5 sm:top-5 sm:gap-2.5 sm:px-3.5 sm:py-2">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: monthAccent }}
              aria-hidden="true"
            />
            <span className="shrink-0 font-mono text-sm font-bold tracking-tight text-paper sm:text-xl">
              {displayDate}
            </span>
            {monthTheme && (
              <span className="hidden truncate border-l border-white/15 pl-2.5 text-xs font-medium text-paper-dim md:inline">
                {monthTheme}
              </span>
            )}
          </div>

          {/* 미디어 영역: 모바일 상단 48~52% / 데스크톱 풀블리드 */}
          <div className="totw-focus-media relative h-[48%] shrink-0 overflow-hidden sm:h-[52%] lg:absolute lg:inset-0 lg:h-auto">
            {showImage && image ? (
              <div className="relative h-full w-full">
                {image.blurDataUrl && !isImgLoaded && (
                  <img
                    src={image.blurDataUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
                    draggable={false}
                  />
                )}
                <img
                  ref={handleHeroImgRef}
                  src={image.src}
                  srcSet={buildHeroSrcSet(image.src)}
                  sizes={HERO_IMAGE_SIZES}
                  alt={image.alt}
                  lang={imageAltLang}
                  decoding="async"
                  fetchPriority="high"
                  onLoad={() => {
                    setLoadedSrc(image.src);
                    notifyHeroReady(issue.id);
                  }}
                  onError={() => {
                    setImgError(true);
                    notifyHeroReady(issue.id);
                  }}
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
              className="lead-scrim pointer-events-none absolute inset-x-0 bottom-0 hidden h-3/4 lg:block"
              aria-hidden="true"
            />
          </div>

          {/* 텍스트 영역: 모바일 하단 카드 / 데스크톱 풀스크린 하단 오버레이 */}
          <div className="totw-focus-body relative flex min-h-0 flex-1 flex-col gap-2 overflow-hidden bg-panel p-4 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-0 lg:bg-transparent lg:px-10 lg:pb-7 lg:pt-6">
            <div className="flex min-w-0 max-w-4xl flex-col gap-2 lg:pointer-events-auto lg:gap-2.5">
              <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] lg:text-xs">
                <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-paper">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: meta.color }}
                    aria-hidden="true"
                  />
                  {meta.label}
                </span>
                <span className="text-white/30" aria-hidden="true">·</span>
                <LocalizedText
                  as="span"
                  lang={issue.lang}
                  text={issue.region}
                  className="min-w-0 truncate text-paper-dim lg:text-white/85"
                >
                  {issue.region}
                </LocalizedText>
              </div>

              <LocalizedText
                as="h1"
                lang={issue.lang}
                text={issue.headline}
                className="totw-focus-headline line-clamp-2 shrink-0 font-display text-[20px] font-bold leading-[26px] tracking-[-0.02em] text-paper lg:text-5xl lg:leading-[1.15]"
              >
                {issue.headline}
              </LocalizedText>

              <LocalizedText
                as="p"
                lang={issue.lang}
                text={issue.summary}
                className="totw-focus-summary line-clamp-3 max-w-[68ch] shrink-0 text-sm leading-relaxed text-paper-dim lg:text-lg lg:leading-relaxed lg:text-white/85"
              >
                {issue.summary}
              </LocalizedText>
            </div>

            {/* 전체 폭 출처 및 사진 라이선스 바 */}
            <div className="mt-auto flex min-w-0 shrink-0 flex-col gap-2 border-t border-outline-variant pt-2 lg:pointer-events-auto lg:mt-3 lg:gap-2 lg:border-white/15 lg:pt-3">
              {showImage && image && (
                <div className="order-1 flex min-w-0 items-center gap-2 lg:order-2">
                  <p className="min-w-0 flex-1 truncate text-[10px] text-white/65 lg:text-[11px]" title={image.caption}>
                    <LocalizedText lang={imageCaptionExplicitLang} text={image.caption}>
                      {image.caption}
                    </LocalizedText>
                    {' · '}
                    {image.credit} · {image.license}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenLightbox}
                    aria-haspopup="dialog"
                    aria-expanded={isLightboxOpen}
                    aria-label="사진 크게 보기"
                    title="사진 크게 보기 (F)"
                    className="pressable-sm inline-flex min-h-6 shrink-0 items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-paper ring-1 ring-white/15 transition hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
                  >
                    <Maximize2 className="h-3 w-3" aria-hidden="true" />
                    <span>크게 보기</span>
                  </button>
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
                          className="inline-flex min-h-6 max-w-[44vw] shrink-0 items-center gap-1 truncate rounded-full bg-raised-panel/90 px-2.5 py-1 text-[11px] font-medium text-paper ring-1 ring-outline transition hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper lg:max-w-[260px] lg:text-[12px]"
                          title={`${source.publisher} — ${source.title}`}
                        >
                          <span className="truncate">{source.publisher}</span>
                          <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </>
                ) : (
                  <span className="min-w-0 truncate text-[11px] text-paper-dim">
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
        </div>

      {/* 라이트박스 */}
      <ModalDialog
        open={isLightboxOpen}
        onClose={onCloseLightbox}
        ariaLabel="사진 크게 보기"
        reduceMotion={reduceMotion}
        initialFocusRef={closeBtnRef}
        className="flex flex-col bg-black/92 backdrop-blur-sm"
        onBackdropClick={onCloseLightbox}
      >
        {image && (
          <>
            <div className="flex h-14 shrink-0 items-center justify-between px-4">
              <span className="truncate font-mono text-xs tracking-wider text-white/60">
                {displayDate} · {meta.label}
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
              <img
                src={image.src}
                alt={image.alt}
                lang={imageAltLang}
                className={`max-h-full max-w-full object-contain ${reduceMotion ? '' : 'totw-scale-in'}`}
                onClick={(e) => e.stopPropagation()}
                draggable={false}
              />
            </div>
            <div className="shrink-0 space-y-1 px-4 pb-5 pt-3 text-center">
              <LocalizedText
                as="p"
                lang={imageCaptionExplicitLang}
                text={image.caption}
                className="truncate text-sm font-medium text-white"
                title={image.caption}
              >
                {image.caption}
              </LocalizedText>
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
          </>
        )}
      </ModalDialog>
    </section>
  );
}
