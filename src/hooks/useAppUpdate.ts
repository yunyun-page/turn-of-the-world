import { useCallback, useEffect, useRef, useState } from 'react';

export type UpdateStatus = 'idle' | 'updating' | 'updated';

const LAST_FORCED_KEY = 'totw:last-forced-build';
const JUST_UPDATED_KEY = 'totw:just-updated';
const POLL_INTERVAL_MS = 60_000;
const MIN_CHECK_GAP_MS = 15_000;
const UPDATE_DELAY_MS = 1_500;
const UPDATED_TOAST_MS = 5_000;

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
 * 새 배포(`/version.json`)를 자동 감지하고, 브라우저 캐시 삭제 후 강제 업데이트를 수행한다.
 * - 업데이트 직전/직후 사용자에게 상태 배너를 표시한다.
 * - `sessionStorage` 기반 루프 방지로 CDN 전파 지연 시 무한 새로고침을 방지한다.
 */
export function useAppUpdate() {
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const pendingBuildRef = useRef<string | null>(null);
  const reloadingRef = useRef(false);
  const lastCheckAtRef = useRef(0);
  const updateTimerRef = useRef<number | null>(null);

  const performForcedReload = useCallback(async (targetBuildId: string) => {
    if (reloadingRef.current) return;
    reloadingRef.current = true;
    if (updateTimerRef.current !== null) {
      window.clearTimeout(updateTimerRef.current);
      updateTimerRef.current = null;
    }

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
    if (target) {
      void performForcedReload(target);
    }
  }, [performForcedReload]);

  const dismissUpdated = useCallback(() => {
    setStatus('idle');
  }, []);

  // 마운트 시 캐시 버스팅 쿼리(`_v`) 정리 및 업데이트 완료 토스트 표시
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

    let timer: number | null = null;
    try {
      if (window.sessionStorage.getItem(JUST_UPDATED_KEY)) {
        window.sessionStorage.removeItem(JUST_UPDATED_KEY);
        setStatus('updated');
        timer = window.setTimeout(() => setStatus('idle'), UPDATED_TOAST_MS);
      }
    } catch {
      // 무시
    }

    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  // 배포 버전 감지 및 청크 로드 실패 대응
  useEffect(() => {
    if (__APP_BUILD_ID__ === 'dev') return;

    const triggerUpdate = (targetBuildId: string, immediate = false) => {
      if (reloadingRef.current || pendingBuildRef.current === targetBuildId) return;
      try {
        if (window.sessionStorage.getItem(LAST_FORCED_KEY) === targetBuildId) return;
      } catch {
        // 무시
      }
      pendingBuildRef.current = targetBuildId;
      setStatus('updating');
      if (immediate) {
        void performForcedReload(targetBuildId);
      } else {
        updateTimerRef.current = window.setTimeout(() => {
          void performForcedReload(targetBuildId);
        }, UPDATE_DELAY_MS);
      }
    };

    const checkForUpdate = async (force = false) => {
      if (reloadingRef.current || pendingBuildRef.current) return;
      const now = Date.now();
      if (!force && now - lastCheckAtRef.current < MIN_CHECK_GAP_MS) return;
      lastCheckAtRef.current = now;

      try {
        const res = await fetch(`/version.json?t=${now}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { buildId?: string };
        if (data.buildId && data.buildId !== __APP_BUILD_ID__) {
          triggerUpdate(data.buildId, false);
        }
      } catch {
        // 오프라인/일시 네트워크 오류 무시
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate(false);
      }
    };
    const onFocus = () => {
      void checkForUpdate(false);
    };
    const onPreloadError = () => {
      triggerUpdate(`chunk-${Date.now()}`, true);
    };

    const initialTimer = window.setTimeout(() => void checkForUpdate(true), 3_000);
    const interval = window.setInterval(() => void checkForUpdate(true), POLL_INTERVAL_MS);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);
    window.addEventListener('vite:preloadError', onPreloadError);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      if (updateTimerRef.current !== null) {
        window.clearTimeout(updateTimerRef.current);
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('vite:preloadError', onPreloadError);
    };
  }, [performForcedReload]);

  return { status, applyUpdateNow, dismissUpdated };
}
