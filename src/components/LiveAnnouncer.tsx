interface LiveAnnouncerProps {
  message: string;
}

/**
 * 페이지 생명주기 동안 언마운트되지 않는 단일 polite 상태 안내 영역 (WCAG 2.2 SC 4.1.3).
 */
export function LiveAnnouncer({ message }: LiveAnnouncerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </div>
  );
}
