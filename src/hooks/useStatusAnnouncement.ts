import { useCallback, useEffect, useRef, useState } from 'react';

export interface AnnounceOptions {
  /** 지정 시 연속 호출을 디바운스해 마지막 메시지만 안내한다 (ms) */
  debounceMs?: number;
}

/**
 * 단일 영구 live region(`LiveAnnouncer`)에 polite 상태 메시지를 전달하는 훅.
 * - 연속 이동 시 이전 타이머를 취소해 마지막 정착 상태만 안내한다.
 * - 동일한 메시지가 연속 요청되면 다음 프레임에 재삽입해 스크린리더 재낭독을 보장한다.
 */
export function useStatusAnnouncement() {
  const [message, setMessage] = useState('');
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastMessageRef = useRef('');

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const commitMessage = useCallback((nextMessage: string) => {
    const trimmed = nextMessage.trim();
    if (!trimmed) return;

    if (lastMessageRef.current === trimmed) {
      setMessage('');
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        lastMessageRef.current = trimmed;
        setMessage(trimmed);
      });
      return;
    }

    lastMessageRef.current = trimmed;
    setMessage(trimmed);
  }, []);

  const announce = useCallback(
    (nextMessage: string, options?: AnnounceOptions) => {
      cancelPending();
      const debounceMs = options?.debounceMs ?? 0;
      if (debounceMs > 0) {
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          commitMessage(nextMessage);
        }, debounceMs);
      } else {
        commitMessage(nextMessage);
      }
    },
    [cancelPending, commitMessage],
  );

  const clear = useCallback(() => {
    cancelPending();
    lastMessageRef.current = '';
    setMessage('');
  }, [cancelPending]);

  useEffect(() => cancelPending, [cancelPending]);

  return { message, announce, clear };
}
