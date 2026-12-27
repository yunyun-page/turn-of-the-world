import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDisplayDate, type StreamItem } from '../lib/chronicleStream';
import { t } from '../lib/i18n';
import { buildRouteUrl, SITE_ORIGIN } from '../lib/location';
import type { CategoryId } from '../types/chronicle';

const SHARE_MESSAGE_MS = 2500;

export interface UseShareOptions {
  year: number;
  activeItem: StreamItem | undefined;
  activeMonthItems: StreamItem[] | undefined;
  totalCount: number;
  categoryFilter: CategoryId | null;
}

/**
 * 현재 사건 딥링크 공유(Web Share API → 클립보드 복사 → URL 표시 폴백)를 담당한다.
 * 카테고리 필터가 적용 중이면 공유 URL에도 `?cat=`을 유지한다.
 */
export function useShare({
  year,
  activeItem,
  activeMonthItems,
  totalCount,
  categoryFilter,
}: UseShareOptions) {
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  const shareUrl = useMemo(() => {
    if (!activeItem || !activeMonthItems || totalCount === 0) return null;
    const monthStr = String(activeItem.month).padStart(2, '0');
    const seqInMonth = Math.max(
      1,
      activeMonthItems.findIndex((it) => it.issue.id === activeItem.issue.id) + 1,
    );
    const path = `/${year}/${monthStr}/${String(seqInMonth).padStart(2, '0')}`;
    return `${SITE_ORIGIN}${buildRouteUrl(path, categoryFilter)}`;
  }, [activeItem, activeMonthItems, totalCount, year, categoryFilter]);

  // 공유 안내 메시지는 2.5초 후 자동 해제
  useEffect(() => {
    if (!shareMessage) return;
    const timer = window.setTimeout(() => setShareMessage(null), SHARE_MESSAGE_MS);
    return () => window.clearTimeout(timer);
  }, [shareMessage]);

  const handleShare = useCallback(() => {
    if (!shareUrl) return;
    const title = activeItem
      ? t('app.documentTitle', {
          month: activeItem.month,
          date: formatDisplayDate(activeItem.issue.date),
        })
      : t('app.name');
    const share = async () => {
      try {
        if (typeof navigator.share === 'function') {
          await navigator.share({ title, url: shareUrl });
          setShareMessage(t('status.announceShared'));
          return;
        }
      } catch (err) {
        // 사용자가 공유 시트를 닫은 경우는 조용히 무시
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
      try {
        await navigator.clipboard.writeText(shareUrl);
        setShareMessage(t('status.announceShareCopied'));
      } catch {
        setShareMessage(t('status.announceShareUrl', { url: shareUrl }));
      }
    };
    void share();
  }, [shareUrl, activeItem]);

  return { shareUrl, shareMessage, handleShare };
}
