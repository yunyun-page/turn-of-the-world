import { memo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useAppUpdate } from '../hooks/useAppUpdate';

interface UpdateBannerProps {
  accentColor: string;
  reduceMotion: boolean;
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const UpdateBanner = memo(function UpdateBanner({
  accentColor,
  reduceMotion,
}: UpdateBannerProps) {
  const { status, applyUpdateNow, deferUpdate, dismissUpdated } = useAppUpdate();

  return (
    <AnimatePresence>
      {status !== 'idle' && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: reduceMotion ? 0 : -10 }}
          animate={{ opacity: 1, y: 0, transition: { duration: reduceMotion ? 0.08 : 0.2, ease: EASE_OUT } }}
          exit={{ opacity: 0, y: reduceMotion ? 0 : -8, transition: { duration: reduceMotion ? 0.06 : 0.14, ease: EASE_OUT } }}
          className="fixed left-1/2 top-[96px] z-50 flex w-max max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2.5 overflow-hidden rounded-xl bg-ink/88 px-3.5 py-2.5 text-paper shadow-2xl backdrop-blur-md ring-1 ring-white/15 xl:top-[68px]"
        >
          {status === 'available' ? (
            <>
              <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider text-paper">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: accentColor }}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">UPDATE</span>
              </span>
              <span className="hidden h-3.5 w-px shrink-0 bg-outline-variant sm:block" aria-hidden="true" />
              <span className="min-w-0 truncate text-xs font-medium text-paper sm:text-[13px]">
                새 버전이 있습니다
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={applyUpdateNow}
                  className="pressable-sm rounded-lg bg-paper px-2.5 py-1 text-xs font-semibold text-ink transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-1 focus-visible:ring-offset-ink"
                >
                  지금 업데이트
                </button>
                <button
                  type="button"
                  onClick={deferUpdate}
                  className="pressable-sm rounded-lg bg-white/5 px-2.5 py-1 text-xs font-medium text-paper-dim ring-1 ring-white/10 transition hover:bg-white/10 hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper focus-visible:ring-offset-1 focus-visible:ring-offset-ink"
                >
                  나중에
                </button>
              </div>
            </>
          ) : status === 'updating' ? (
            <>
              <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider text-paper">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${reduceMotion ? '' : 'animate-pulse'}`}
                  style={{ backgroundColor: accentColor }}
                  aria-hidden="true"
                />
                UPDATE
              </span>
              <span className="h-3.5 w-px shrink-0 bg-outline-variant" aria-hidden="true" />
              <span className="truncate text-xs font-medium text-paper-dim sm:text-[13px]">
                새 버전 적용 중 · 캐시 정리 후 새로고침합니다
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider text-paper">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: accentColor }}
                  aria-hidden="true"
                />
                UPDATED
              </span>
              <span className="h-3.5 w-px shrink-0 bg-outline-variant" aria-hidden="true" />
              <span className="truncate text-xs font-medium text-paper sm:text-[13px]">
                최신 버전으로 업데이트되었습니다
              </span>
              <button
                type="button"
                onClick={dismissUpdated}
                aria-label="업데이트 안내 닫기"
                className="pressable-sm -mr-1 ml-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-paper-dim transition hover:bg-raised-panel hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
});
