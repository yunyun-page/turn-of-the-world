import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  reduceMotion: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  className?: string;
  onBackdropClick?: () => void;
  children: ReactNode;
}

/**
 * 네이티브 HTML `<dialog>` + `showModal()` 기반 공용 모달 다이얼로그.
 * - 브라우저 top layer가 배경 랜드마크를 자동으로 inert 처리해 Tab/Shift+Tab 탈출을 차단한다.
 * - `cancel` 이벤트를 가로채 React `onClose` 및 Framer Motion 퇴장 애니메이션과 동기화한다.
 * - 닫힐 때 열기 직전 포커스된 트리거 요소로 포커스를 복원한다.
 */
export function ModalDialog({
  open,
  onClose,
  ariaLabel,
  reduceMotion,
  initialFocusRef,
  className = '',
  onBackdropClick,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const restoreFocus = useCallback(() => {
    const prev = prevFocusRef.current;
    prevFocusRef.current = null;
    if (prev && prev.isConnected) {
      prev.focus();
    }
  }, []);

  const finalizeClose = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    }
    restoreFocus();
  }, [restoreFocus]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        prevFocusRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        dialog.showModal();
      }
      initialFocusRef?.current?.focus();
    } else if (reduceMotion && dialog.open) {
      finalizeClose();
    }
  }, [open, reduceMotion, initialFocusRef, finalizeClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (e: Event) => {
      e.preventDefault();
      onCloseRef.current();
    };

    const handleClose = () => {
      if (openRef.current) {
        onCloseRef.current();
      }
      restoreFocus();
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
    };
  }, [restoreFocus]);

  useEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  const handleExitComplete = useCallback(() => {
    if (!openRef.current) {
      finalizeClose();
    }
  }, [finalizeClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={ariaLabel}
      className="totw-modal-dialog"
    >
      <AnimatePresence onExitComplete={handleExitComplete}>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: reduceMotion ? 0.08 : 0.18, ease: EASE_OUT } }}
            exit={{ opacity: 0, transition: { duration: reduceMotion ? 0.06 : 0.12, ease: EASE_OUT } }}
            className={`h-full w-full ${className}`}
            onClick={onBackdropClick}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}
