import { useCallback, useEffect, useRef, useState } from 'react';

export type UpdateStatus = 'idle' | 'available' | 'updating' | 'updated';

const LAST_FORCED_KEY = 'totw:last-forced-build';
const JUST_UPDATED_KEY = 'totw:just-updated';
const DEFERRED_BUILD_KEY = 'totw:deferred-build';
const POLL_INTERVAL_MS = 60_000;
const MIN_CHECK_GAP_MS = 15_000;

async function clearClientCaches(): Promise<void> {
  // 1. Cache Storage 삭제
  try {
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // 권한 제한 환경 무시
  }

  // 2. Service Worker 해제
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((reg) => reg.unregister()));
    }
  } catch {
    // 무시
  }

  // 3. 앱 로컬 스토리지 캐시 키 정리
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('totw:')) toRemove.push(key);
    }
    for (const key of toRemove) window.localStorage.removeItem(key);
  } catch {
    // 무시
  }
}

/**
 * 새 배포(`/version.json`)를 감지해 사용자 선택 기반 업데이트 배너를 표시한다.
 * - 탭이 보일 때만 폴링하고, 조건부 요청(`cache: 'no-cache'`)과 동시 요청 가드를 사용한다.
 * - 사용자가 "지금 업데이트"를 선택하거나 치명적 청크 로드 실패(`vite:preloadError`) 시에만 캐시 정리 후 새로고침한다.
 * - `sessionStorage` 기반 루프 방지로 CDN 전파 지연 시 무한 새로고침을 방지한다.
 */
export function useAppUpdate() {
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const pendingBuildRef = useRef<string | null>(null);
  const deferredBuildRef = useRef<string | null>(null);
  const reloadingRef = useRef(false);
  const lastCheckAtRef = useRef(0);
  const inFlightRef = useRef(false);

  const performForcedReload = useCallback(async (targetBuildId: string) => {
    if (reloadingRef.current) return;
    reloadingRef.current = true;

    try {
      window.sessionStorage.setItem(LAST_FORCED_KEY, targetBuildId);
      window.sessionStorage.setItem(JUST_UPDATED_KEY, targetBuildId);
    } catch {
      // sessionStorage 차단 환경 무시
    }

    await clearClientCaches();

    const url = new URL(window.location.href);
    url.searchParams.set('_v', targetBuildId);
    window.location.replace(url.toString());
  }, []);

  const applyUpdateNow = useCallback(() => {
    const target = pendingBuildRef.current;
    if (!target || reloadingRef.current) return;
    setStatus('updating');
    void performForcedReload(target);
  }, [performForcedReload]);

  const deferUpdate = useCallback(() => {
    const target = pendingBuildRef.current;
    if (target) {
      deferredBuildRef.current = target;
      try {
        window.sessionStorage.setItem(DEFERRED_BUILD_KEY, target);
      } catch {
        // sessionStorage 차단 환경에서도 탭 내 메모리 ref로 보류 유지
      }
    }
    pendingBuildRef.current = null;
    setStatus('idle');
  }, []);

  const dismissUpdated = useCallback(() => {
    setStatus('idle');
  }, []);

  // 마운트 시 캐시 버스팅 쿼리(`_v`) 정리 및 업데이트 완료 배너 표시(수동 닫기 전까지 유지)
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('_v')) {
        url.searchParams.delete('_v');
        const next = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState(null, '', next);
      }
    } catch {
      // 무시
    }

    try {
      if (window.sessionStorage.getItem(JUST_UPDATED_KEY)) {
        window.sessionStorage.removeItem(JUST_UPDATED_KEY);
        setStatus('updated');
      }
    } catch {
      // 무시
    }
  }, []);

  // 배포 버전 감지 및 청크 로드 실패 대응
  useEffect(() => {
    if (__APP_BUILD_ID__ === 'dev') return;

    const isDeferredBuild = (buildId: string): boolean => {
      if (deferredBuildRef.current === buildId) return true;
      try {
        return window.sessionStorage.getItem(DEFERRED_BUILD_KEY) === buildId;
      } catch {
        return false;
      }
    };

    const notifyAvailable = (targetBuildId: string) => {
      if (reloadingRef.current || pendingBuildRef.current === targetBuildId) return;
      if (isDeferredBuild(targetBuildId)) return;
      try {
        if (window.sessionStorage.getItem(LAST_FORCED_KEY) === targetBuildId) return;
      } catch {
        // 무시
      }
      pendingBuildRef.current = targetBuildId;
      setStatus('available');
    };

    const checkForUpdate = async (force = false) => {
      if (reloadingRef.current || pendingBuildRef.current || inFlightRef.current) return;
      const now = Date.now();
      if (!force && now - lastCheckAtRef.current < MIN_CHECK_GAP_MS) return;
      lastCheckAtRef.current = now;
      inFlightRef.current = true;

      try {
        const res = await fetch('/version.json', { cache: 'no-cache' });
        if (!res.ok) return;
        const data = (await res.json()) as { buildId?: string };
        if (data.buildId && data.buildId !== __APP_BUILD_ID__) {
          notifyAvailable(data.buildId);
        }
      } catch {
        // 오프라인/일시 네트워크 오류 무시
      } finally {
        inFlightRef.current = false;
      }
    };

    let intervalId: number | null = null;

    const startPolling = () => {
      if (intervalId !== null) return;
      intervalId = window.setInterval(() => {
        void checkForUpdate(false);
      }, POLL_INTERVAL_MS);
    };

    const stopPolling = () => {
      if (intervalId === null) return;
      window.clearInterval(intervalId);
      intervalId = null;
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        startPolling();
        void checkForUpdate(false);
      } else {
        stopPolling();
      }
    };

    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate(false);
      }
    };

    const onPreloadError = () => {
      if (reloadingRef.current) return;
      const targetBuildId = `chunk-${Date.now()}`;
      pendingBuildRef.current = targetBuildId;
      setStatus('updating');
      void performForcedReload(targetBuildId);
    };

    if (document.visibilityState === 'visible') {
      startPolling();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);
    window.addEventListener('vite:preloadError', onPreloadError);

    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('vite:preloadError', onPreloadError);
    };
  }, [performForcedReload]);

  return { status, applyUpdateNow, deferUpdate, dismissUpdated };
}
