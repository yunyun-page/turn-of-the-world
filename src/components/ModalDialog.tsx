import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { usePresence } from '../hooks/usePresence';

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
 * - `cancel` 이벤트를 가로채 React `onClose` 및 CSS 퇴장 애니메이션과 동기화한다.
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

  const exitMs = reduceMotion ? 60 : 120;
  const presence = usePresence(open, exitMs);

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
    } else if (!presence.isMounted && dialog.open) {
      finalizeClose();
    }
  }, [open, presence.isMounted, initialFocusRef, finalizeClose]);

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
      // 언마운트 시 close 이벤트 리스너가 제거된 뒤일 수 있어 포커스 복원을 직접 보장
      restoreFocus();
    };
  }, [restoreFocus]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={ariaLabel}
      className="totw-modal-dialog"
    >
      {presence.isMounted && (
        <div
          onAnimationEnd={presence.handleAnimationEnd}
          style={{
            animationDuration: presence.isExiting
              ? `${exitMs}ms`
              : `${reduceMotion ? 80 : 180}ms`,
          }}
          inert={presence.isExiting}
          className={`h-full w-full ${
            presence.isExiting ? 'totw-fade-out pointer-events-none' : 'totw-fade-in'
          } ${className}`}
          onClick={(e) => {
            if (!onBackdropClick) return;
            // 자식 콘텐츠 클릭이 배경 클릭으로 전파돼 의도치 않게 닫히지 않도록 차단
            if (e.target !== e.currentTarget) return;
            onBackdropClick();
          }}
        >
          {children}
        </div>
      )}
    </dialog>
  );
}
