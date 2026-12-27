import { useEffect, type MutableRefObject } from 'react';
import { formatDisplayDate, type StreamItem } from '../lib/chronicleStream';
import { t } from '../lib/i18n';
import { buildRouteUrl, SITE_ORIGIN, type InitialLocation } from '../lib/location';
import type { CategoryId } from '../types/chronicle';

export interface UseUrlSyncOptions {
  year: number;
  activeItem: StreamItem | undefined;
  activeMonthItems: StreamItem[] | undefined;
  totalCount: number;
  initialLoc: InitialLocation;
  categoryFilter: CategoryId | null;
  hasSyncedInitialUrl: MutableRefObject<boolean>;
  isPopStateRef: MutableRefObject<boolean>;
}

/**
 * 현재 사건의 canonical URL(`/{year}/{MM}/{NN}`) · 문서 타이틀 · history를 동기화한다.
 * 카테고리 필터는 `?cat=` 쿼리로 함께 유지되며, 빈 연도(데이터 준비 중)에서는 `/{year}`로 이동한다.
 */
export function useUrlSync({
  year,
  activeItem,
  activeMonthItems,
  totalCount,
  initialLoc,
  categoryFilter,
  hasSyncedInitialUrl,
  isPopStateRef,
}: UseUrlSyncOptions): void {
  useEffect(() => {
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');

    if (totalCount === 0) {
      document.title = t('app.emptyYearDocumentTitle', { year });
      if (canonical) canonical.href = `${SITE_ORIGIN}/${year}`;
      const url = buildRouteUrl(`/${year}`, categoryFilter);
      try {
        if (`${window.location.pathname}${window.location.search}` !== url) {
          if (!hasSyncedInitialUrl.current || isPopStateRef.current) {
            window.history.replaceState(null, '', url);
          } else {
            window.history.pushState(null, '', url);
          }
        }
        hasSyncedInitialUrl.current = true;
        isPopStateRef.current = false;
      } catch {
        // history API 제한 환경 무시
      }
      return;
    }

    if (!activeItem || !activeMonthItems) return;
    const monthStr = String(activeItem.month).padStart(2, '0');
    const seqInMonth = Math.max(
      1,
      activeMonthItems.findIndex((it) => it.issue.id === activeItem.issue.id) + 1,
    );
    const path = `/${year}/${monthStr}/${String(seqInMonth).padStart(2, '0')}`;
    const url = buildRouteUrl(path, categoryFilter);
    document.title = t('app.documentTitle', {
      month: activeItem.month,
      date: formatDisplayDate(activeItem.issue.date),
    });

    if (canonical) {
      canonical.href = `${SITE_ORIGIN}${path}`;
    }

    // 초기 레거시 딥링크에서 history를 덮어쓰기 전에만 replace, 이후 이동은 push
    try {
      if (`${window.location.pathname}${window.location.search}` !== url) {
        if (!hasSyncedInitialUrl.current || isPopStateRef.current) {
          window.history.replaceState(null, '', url);
        } else {
          window.history.pushState(null, '', url);
        }
      }
      hasSyncedInitialUrl.current = true;
      isPopStateRef.current = false;
    } catch {
      // history API 제한 환경 무시
    }
  }, [
    year,
    activeItem,
    activeMonthItems,
    totalCount,
    initialLoc,
    categoryFilter,
    hasSyncedInitialUrl,
    isPopStateRef,
  ]);
}
