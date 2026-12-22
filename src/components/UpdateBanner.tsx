import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, X } from 'lucide-react';
import type { UpdateStatus } from '../hooks/useAppUpdate';

interface UpdateBannerProps {
  status: UpdateStatus;
  onApplyNow: () => void;
  onDismiss: () => void;
  reduceMotion: boolean;
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export function UpdateBanner({
  status,
  onApplyNow,
  onDismiss,
  reduceMotion,
}: UpdateBannerProps) {
  return (
    <AnimatePresence>
      {status !== 'idle' && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: reduceMotion ? 0 : -10 }}
          animate={{ opacity: 1, y: 0, transition: { duration: reduceMotion ? 0.08 : 0.2, ease: EASE_OUT } }}
          exit={{ opacity: 0, y: reduceMotion ? 0 : -8, transition: { duration: reduceMotion ? 0.06 : 0.14, ease: EASE_OUT } }}
          className="fixed left-1/2 top-24 z-50 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2.5 rounded-full bg-raised-panel/95 px-4 py-2 text-xs text-paper shadow-2xl backdrop-blur-md ring-1 ring-white/15 sm:text-sm xl:top-16"
        >
          {status === 'updating' ? (
            <>
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 text-[#ee5a36] ${reduceMotion ? '' : 'animate-spin'}`}
                aria-hidden="true"
              />
              <span className="truncate font-medium">
                새 버전이 감지되었습니다. 캐시를 삭제하고 업데이트합니다…
              </span>
              <button
                type="button"
                onClick={onApplyNow}
                className="shrink-0 rounded-full bg-paper px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
              >
                지금 적용
              </button>
            </>
          ) : (
            <>
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#34d399]" aria-hidden="true" />
              <span className="truncate font-medium">최신 버전으로 업데이트되었습니다</span>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="업데이트 안내 닫기"
                className="shrink-0 rounded-full p-1 text-paper-dim transition hover:bg-white/10 hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paper"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
