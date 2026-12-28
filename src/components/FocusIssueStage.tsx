import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Link2, Maximize2, X } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import { CATEGORY_META } from '../lib/category';
import { formatDateRange } from '../lib/chronicleStream';
import { buildHeroSrcSet, HERO_IMAGE_SIZES } from '../lib/responsiveImage';
import { resolveContentLang } from '../lib/lang';
import { t } from '../lib/i18n';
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

export const FocusIssueStage = memo(function FocusIssueStage({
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
  const [sensitiveRevealed, setSensitiveRevealed] = useState(false);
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
    setSensitiveRevealed(false);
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
  const isSensitive = Boolean(issue.sensitive && image);
  const isSensitiveBlurred = isSensitive && !sensitiveRevealed;
  const isImgLoaded = Boolean(image && loadedSrc === image.src);
  const isLightboxOpen = lightboxOpen && showImage && Boolean(image);
  const displayDate = formatDateRange(issue.date, issue.endDate);
  const imageAltLang = image ? resolveContentLang(image.lang ?? issue.lang, image.alt) : undefined;
  const imageCaptionExplicitLang = image?.lang ?? issue.lang;

  return (
    <section
      aria-label={t('focus.sectionLabel')}
      className="relative flex min-h-0 flex-1 flex-col overflow-x-clip rounded-2xl bg-panel ring-1 ring-outline-variant"
    >
      <div
        key={issue.id}
        style={{ animationDuration: reduceMotion ? '60ms' : '140ms' }}
        className="totw-focus-inner totw-fade-in relative flex min-h-0 flex-1 flex-col lg:min-h-[calc(100dvh-5rem)] lg:justify-between"
      >
        {/* 단일 고가시성 날짜 스탬프 (모바일 미디어 좌상단 오버레이 / 데스크톱 유동 상단 배치) */}
        <div className="pointer-events-none absolute left-3 top-3 z-20 inline-flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-2 rounded-xl bg-ink/85 px-3 py-1.5 shadow-lg backdrop-blur-md ring-1 ring-outline-variant sm:left-5 sm:top-5 sm:max-w-[calc(100%-2.5rem)] sm:gap-2.5 sm:px-3.5 sm:py-2 lg:static lg:ml-5 lg:mt-5 lg:self-start">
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
              {isSensitiveBlurred && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-ink/55 p-4 text-center backdrop-blur-2xl">
                  <p className="text-xs font-semibold text-paper sm:text-sm">{t('focus.sensitiveWarning')}</p>
                  <button
                    type="button"
                    onClick={() => setSensitiveRevealed(true)}
                    className="pressable-sm rounded-lg bg-paper px-3 py-1.5 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-2 focus-visible:ring-offset-ink pointer-coarse:min-h-11"
                  >
                    {t('focus.sensitiveReveal')}
                  </button>
                </div>
              )}
              {isSensitive && sensitiveRevealed && (
                <button
                  type="button"
                  onClick={() => setSensitiveRevealed(false)}
                  className="absolute right-3 top-3 z-20 inline-flex items-center rounded-full bg-ink/80 px-2.5 py-1 text-[11px] font-medium text-paper ring-1 ring-outline backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-2 focus-visible:ring-offset-ink pointer-coarse:min-h-11 pointer-coarse:px-3"
                >
                  {t('focus.sensitiveHide')}
                </button>
              )}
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
                  {t('focus.imagePreparing')}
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
              <LocalizedText
                as="span"
                lang={issue.lang}
                text={issue.region}
                className="min-w-0 break-words text-paper-dim lg:text-white/85"
              >
                {issue.region}
              </LocalizedText>
            </div>

            <LocalizedText
              as="h1"
              lang={issue.lang}
              text={issue.headline}
              className="totw-focus-headline shrink-0 break-words font-display text-xl font-bold leading-[1.3] tracking-[-0.02em] text-paper lg:text-5xl lg:leading-[1.15]"
            >
              {issue.headline}
            </LocalizedText>

            <LocalizedText
              as="p"
              lang={issue.lang}
              text={issue.summary}
              className="totw-focus-summary max-w-[68ch] shrink-0 break-words text-sm leading-relaxed text-paper-dim lg:text-lg lg:leading-relaxed lg:text-white/85"
            >
              {issue.summary}
            </LocalizedText>
          </div>

          {/* 전체 폭 출처 및 사진 라이선스 바 */}
          <div className="mt-auto flex min-w-0 shrink-0 flex-col gap-2 border-t border-outline-variant pt-2 lg:mt-3 lg:gap-2 lg:border-white/15 lg:pt-3">
            {showImage && image && (
              <div className="order-1 flex min-w-0 flex-wrap items-center gap-2 lg:order-2">
                <p className="min-w-0 flex-1 basis-48 break-words text-xs leading-normal text-white/65" title={image.caption}>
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
                  aria-label={t('focus.zoomButtonLabel')}
                  title={t('focus.zoomButtonTitle')}
                  className="pressable-sm inline-flex min-h-7 shrink-0 items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-xs font-medium text-paper ring-1 ring-outline transition hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper pointer-coarse:min-h-11"
                >
                  <Maximize2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{t('focus.zoomButtonText')}</span>
                </button>
                <a
                  href={image.sourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex min-h-7 shrink-0 items-center gap-1 rounded px-1.5 py-1 text-xs font-medium text-paper-dim underline underline-offset-2 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper lg:hidden pointer-coarse:min-h-11"
                >
                  {t('focus.originalLink')} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            )}

            <div className="order-2 flex min-w-0 flex-wrap items-start gap-2 lg:order-1 lg:items-center">
              {issue.sources.length > 0 ? (
                <>
                  <span className="hidden shrink-0 items-center gap-1 text-xs font-medium text-paper-dim lg:inline-flex">
                    <Link2 className="h-3 w-3" aria-hidden="true" />
                    {t('focus.sourcesLabel')}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                    {issue.sources.map((source) => (
                      <a
                        key={source.url}
                        href={source.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex min-h-7 min-w-0 max-w-full items-center gap-1 rounded-full bg-raised-panel/90 px-2.5 py-1 text-xs font-medium leading-snug text-paper ring-1 ring-outline transition hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper pointer-coarse:min-h-11"
                        aria-label={`${source.publisher} — ${source.title}`}
                        title={`${source.publisher} — ${source.title}`}
                      >
                        <span className="min-w-0 break-words">{source.publisher}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </>
              ) : (
                <span className="min-w-0 break-words text-xs text-paper-dim">
                  {t('focus.sourcesPending')}
                </span>
              )}
              {showImage && image && (
                <a
                  href={image.sourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="ml-auto hidden min-h-7 shrink-0 items-center gap-1 rounded px-1.5 py-1 text-xs font-medium text-white/75 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper lg:inline-flex pointer-coarse:min-h-11"
                >
                  {t('focus.originalPhotoLink')} <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
        ariaLabel={t('focus.lightboxLabel')}
        reduceMotion={reduceMotion}
        initialFocusRef={closeBtnRef}
        className="flex flex-col bg-black/92 backdrop-blur-sm"
        onBackdropClick={onCloseLightbox}
      >
        {image && (
          <>
            <div className="flex min-h-14 shrink-0 items-center justify-between gap-2 px-4 py-2">
              <span className="min-w-0 break-words font-mono text-xs tracking-wider text-white/60">
                {displayDate} · {meta.label}
              </span>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onCloseLightbox}
                aria-label={t('focus.lightboxCloseLabel')}
                className="pressable-sm inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-full bg-white/10 p-2 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center px-4">
              {isSensitive && !sensitiveRevealed ? (
                <div className="flex max-w-sm flex-col items-center gap-3 rounded-xl bg-white/5 p-6 text-center ring-1 ring-white/15">
                  <p className="text-sm font-medium text-white">{t('focus.sensitiveWarning')}</p>
                  <button
                    type="button"
                    onClick={() => setSensitiveRevealed(true)}
                    className="min-h-11 rounded-lg bg-paper px-4 py-2 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                  >
                    {t('focus.sensitiveReveal')}
                  </button>
                </div>
              ) : (
                <img
                  src={image.src}
                  alt={image.alt}
                  lang={imageAltLang}
                  className={`max-h-[70dvh] max-w-full object-contain ${reduceMotion ? '' : 'totw-scale-in'}`}
                  draggable={false}
                />
              )}
            </div>
            <div className="shrink-0 space-y-1 px-4 pb-5 pt-3 text-center">
              <LocalizedText
                as="p"
                lang={imageCaptionExplicitLang}
                text={image.caption}
                className="break-words text-sm font-medium leading-relaxed text-white"
                title={image.caption}
              >
                {image.caption}
              </LocalizedText>
              <p className="break-words text-xs leading-relaxed text-white/65">
                {image.credit} · {image.license}
                {' · '}
                <a
                  href={image.sourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="rounded underline underline-offset-2 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
                >
                  {t('focus.lightboxOriginalPage')}
                </a>
              </p>
            </div>
          </>
        )}
      </ModalDialog>
    </section>
  );
});
