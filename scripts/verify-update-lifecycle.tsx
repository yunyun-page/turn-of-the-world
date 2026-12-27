import assert from 'node:assert/strict';
import React, { memo, useCallback, useMemo, useState } from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';

// Configure happy-dom globals before importing React components that touch window/document
const happyWindow = new Window({ url: 'https://turn-of-the-world.pages.dev/2026/01/01' });

const globalAny = globalThis as Record<string, unknown>;
globalAny.IS_REACT_ACT_ENVIRONMENT = true;
globalAny.__APP_BUILD_ID__ = 'build-1';

// Fake clock & timer scheduler for deterministic lifecycle simulation
let fakeNow = 1_700_000_000_000;
let nextTimerId = 1;

interface ScheduledTimer {
  id: number;
  callback: () => void;
  runAt: number;
  intervalMs: number | null;
}

const timers = new Map<number, ScheduledTimer>();
const realDateNow = Date.now;

Date.now = () => fakeNow;

const fakeSetTimeout = (fn: TimerHandler, delay = 0): number => {
  const id = nextTimerId++;
  timers.set(id, {
    id,
    callback: typeof fn === 'function' ? (fn as () => void) : () => {},
    runAt: fakeNow + Math.max(0, Number(delay) || 0),
    intervalMs: null,
  });
  return id;
};

const fakeClearTimeout = (id?: number) => {
  if (typeof id === 'number') timers.delete(id);
};

const fakeSetInterval = (fn: TimerHandler, delay = 0): number => {
  const id = nextTimerId++;
  const intervalMs = Math.max(1, Number(delay) || 0);
  timers.set(id, {
    id,
    callback: typeof fn === 'function' ? (fn as () => void) : () => {},
    runAt: fakeNow + intervalMs,
    intervalMs,
  });
  return id;
};

const fakeClearInterval = (id?: number) => {
  if (typeof id === 'number') timers.delete(id);
};

async function advanceTime(ms: number): Promise<void> {
  const target = fakeNow + ms;
  while (true) {
    let nextTimer: ScheduledTimer | null = null;
    for (const timer of timers.values()) {
      if (timer.runAt <= target && (!nextTimer || timer.runAt < nextTimer.runAt)) {
        nextTimer = timer;
      }
    }
    if (!nextTimer) break;
    fakeNow = nextTimer.runAt;
    if (nextTimer.intervalMs !== null) {
      nextTimer.runAt = fakeNow + nextTimer.intervalMs;
    } else {
      timers.delete(nextTimer.id);
    }
    await act(async () => {
      nextTimer.callback();
      await Promise.resolve();
    });
  }
  fakeNow = target;
  await act(async () => {
    await Promise.resolve();
  });
}

// Install DOM globals
globalAny.window = happyWindow;
globalAny.document = happyWindow.document;
globalAny.HTMLElement = happyWindow.HTMLElement;
globalAny.Element = happyWindow.Element;
globalAny.Node = happyWindow.Node;
globalAny.Event = happyWindow.Event;
globalAny.CustomEvent = happyWindow.CustomEvent;
globalAny.KeyboardEvent = happyWindow.KeyboardEvent;
globalAny.MouseEvent = happyWindow.MouseEvent;
Object.defineProperty(globalThis, 'navigator', { value: happyWindow.navigator, configurable: true });
globalAny.localStorage = happyWindow.localStorage;
globalAny.sessionStorage = happyWindow.sessionStorage;
globalAny.getComputedStyle = happyWindow.getComputedStyle.bind(happyWindow);
globalAny.requestAnimationFrame = (cb: FrameRequestCallback) =>
  fakeSetTimeout(() => cb(fakeNow), 16);
globalAny.cancelAnimationFrame = (id: number) => fakeClearTimeout(id);

Object.defineProperty(happyWindow, 'setTimeout', { value: fakeSetTimeout, configurable: true });
Object.defineProperty(happyWindow, 'clearTimeout', { value: fakeClearTimeout, configurable: true });
Object.defineProperty(happyWindow, 'setInterval', { value: fakeSetInterval, configurable: true });
Object.defineProperty(happyWindow, 'clearInterval', { value: fakeClearInterval, configurable: true });
Object.defineProperty(happyWindow, 'matchMedia', {
  value: () => ({
    matches: true,
    media: '',
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
  configurable: true,
});

// Track visibilityState and location.replace
let currentVisibility: DocumentVisibilityState = 'visible';
Object.defineProperty(happyWindow.document, 'visibilityState', {
  get: () => currentVisibility,
  configurable: true,
});

const replaceCalls: string[] = [];
const originalLocation = happyWindow.location;
Object.defineProperty(happyWindow, 'location', {
  value: {
    get href() {
      return originalLocation.href;
    },
    get pathname() {
      return originalLocation.pathname;
    },
    get search() {
      return originalLocation.search;
    },
    get hash() {
      return originalLocation.hash;
    },
    replace(url: string) {
      replaceCalls.push(url);
    },
    reload() {},
  },
  configurable: true,
});

function setVisibility(state: DocumentVisibilityState) {
  currentVisibility = state;
  happyWindow.document.dispatchEvent(new happyWindow.Event('visibilitychange'));
}

// Dynamic imports after globals are configured
const { useAppUpdate } = await import('../src/hooks/useAppUpdate');
type UpdateStatus = import('../src/hooks/useAppUpdate').UpdateStatus;
const { UpdateBanner } = await import('../src/components/UpdateBanner');
const { TopBar } = await import('../src/components/TopBar');
const { FocusIssueStage } = await import('../src/components/FocusIssueStage');
const { IndexOverlay } = await import('../src/components/IndexOverlay');
const { buildChronicleStream } = await import('../src/lib/chronicleStream');
import type { IndexManifestItem, MonthMeta, WeekEntry, YearIndex } from '../src/types/chronicle';

const TEST_YEARS: YearIndex[] = [{ year: 2026, weeks: 52 }];

interface FetchRecord {
  url: string;
  init?: RequestInit;
}

function resetEnv() {
  timers.clear();
  replaceCalls.length = 0;
  happyWindow.sessionStorage.clear();
  happyWindow.localStorage.clear();
  currentVisibility = 'visible';
  fakeNow = 1_700_000_000_000;
  globalAny.__APP_BUILD_ID__ = 'build-1';
}

async function mountComponent(element: React.ReactElement): Promise<{ container: HTMLDivElement; root: Root; unmount: () => Promise<void> }> {
  const container = happyWindow.document.createElement('div');
  happyWindow.document.body.appendChild(container);
  const root = createRoot(container as unknown as Element);
  await act(async () => {
    root.render(element);
  });
  return {
    container: container as unknown as HTMLDivElement,
    root,
    unmount: async () => {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

// ============================================================================
// PART 1: useAppUpdate Lifecycle & User-Initiated Update Banner Tests
// ============================================================================

async function testHiddenTabPollingZeroRequests() {
  resetEnv();
  currentVisibility = 'hidden';

  const fetches: FetchRecord[] = [];
  globalAny.fetch = async (url: string, init?: RequestInit) => {
    fetches.push({ url, init });
    return { ok: true, json: async () => ({ buildId: 'build-1' }) };
  };

  function Harness() {
    useAppUpdate();
    return null;
  }

  const { unmount } = await mountComponent(<Harness />);

  // 1 hour idle while hidden + spurious focus while hidden
  await advanceTime(60 * 60 * 1000);
  await act(async () => {
    happyWindow.dispatchEvent(new happyWindow.Event('focus'));
  });
  assert.equal(fetches.length, 0, 'Hidden tab should make 0 requests over 1 hour');

  // Returning to visible triggers 1 immediate check and starts 60s interval
  await act(async () => {
    setVisibility('visible');
    await Promise.resolve();
  });
  assert.equal(fetches.length, 1, 'Becoming visible should trigger 1 check');
  assert.equal(fetches[0].url, '/version.json', 'Fetch URL must not have ?t= cache-buster');
  assert.equal(fetches[0].init?.cache, 'no-cache', 'Fetch must use cache: no-cache');

  // Going hidden again stops polling
  await act(async () => {
    setVisibility('hidden');
  });
  await advanceTime(10 * 60 * 1000);
  assert.equal(fetches.length, 1, 'Going hidden again should pause polling');

  await unmount();
}

async function testColdLoadNoThreeSecondPollAndThrottle() {
  resetEnv();
  currentVisibility = 'visible';

  const fetches: FetchRecord[] = [];
  globalAny.fetch = async (url: string, init?: RequestInit) => {
    fetches.push({ url, init });
    return { ok: true, json: async () => ({ buildId: 'build-1' }) };
  };

  function Harness() {
    useAppUpdate();
    return null;
  }

  const { unmount } = await mountComponent(<Harness />);

  // At 3s and 10s, 0 requests (no cold-load timer)
  await advanceTime(3_000);
  assert.equal(fetches.length, 0, 'Cold load must not poll at 3 seconds');
  await advanceTime(7_000);
  assert.equal(fetches.length, 0, 'Cold load must not poll before 60 seconds');

  // At 55s, user focuses window -> 1st fetch
  await advanceTime(45_000);
  await act(async () => {
    happyWindow.dispatchEvent(new happyWindow.Event('focus'));
    await Promise.resolve();
  });
  assert.equal(fetches.length, 1, 'Focus at 55s should run check');

  // At 60s (5s later), interval fires -> must be throttled by MIN_CHECK_GAP_MS (15s)
  await advanceTime(5_000);
  assert.equal(fetches.length, 1, 'Interval tick 5s after focus must respect MIN_CHECK_GAP_MS');

  // At 120s (65s after last check), next interval fires -> 2nd fetch
  await advanceTime(60_000);
  assert.equal(fetches.length, 2, 'Next interval tick after MIN_CHECK_GAP_MS should fetch');

  await unmount();
}

async function testSingleFlightConcurrencyAndErrorReset() {
  resetEnv();
  currentVisibility = 'visible';

  let inFlightCount = 0;
  let maxConcurrent = 0;
  let totalFetches = 0;
  let resolveFetch: (() => void) | null = null;
  let shouldReject = false;

  globalAny.fetch = async () => {
    totalFetches += 1;
    inFlightCount += 1;
    maxConcurrent = Math.max(maxConcurrent, inFlightCount);
    try {
      await new Promise<void>((resolve, reject) => {
        resolveFetch = () => {
          if (shouldReject) reject(new Error('network timeout'));
          else resolve();
        };
      });
      return { ok: true, json: async () => ({ buildId: 'build-1' }) };
    } finally {
      inFlightCount -= 1;
    }
  };

  function Harness() {
    useAppUpdate();
    return null;
  }

  const { unmount } = await mountComponent(<Harness />);

  // Trigger a slow 20-second request via focus
  await act(async () => {
    happyWindow.dispatchEvent(new happyWindow.Event('focus'));
  });
  assert.equal(totalFetches, 1);

  // Advance 20 seconds (> MIN_CHECK_GAP_MS) while first request is STILL in flight, trigger focus again
  await advanceTime(20_000);
  await act(async () => {
    happyWindow.dispatchEvent(new happyWindow.Event('focus'));
  });
  assert.equal(totalFetches, 1, 'In-flight guard must prevent overlapping fetches');
  assert.equal(maxConcurrent, 1, 'Max concurrent fetches must be 1');

  // Reject the in-flight fetch to verify finally block resets inFlightRef
  shouldReject = true;
  await act(async () => {
    resolveFetch?.();
    await Promise.resolve();
  });

  // Next check after failure should succeed
  shouldReject = false;
  await act(async () => {
    happyWindow.dispatchEvent(new happyWindow.Event('focus'));
  });
  assert.equal(totalFetches, 2, 'inFlightRef must reset in finally after rejection');
  await act(async () => {
    resolveFetch?.();
    await Promise.resolve();
  });

  await unmount();
}

async function testUserInitiatedBannerDeferApplyAndPreloadError() {
  resetEnv();
  currentVisibility = 'visible';

  let serverBuildId = 'build-2';
  globalAny.fetch = async () => ({
    ok: true,
    json: async () => ({ buildId: serverBuildId }),
  });

  let latestHook!: ReturnType<typeof useAppUpdate>;
  function Harness() {
    latestHook = useAppUpdate();
    return null;
  }

  const { unmount } = await mountComponent(<Harness />);

  // Poll detects build-2 -> status becomes 'available', NO forced reload
  await advanceTime(60_000);
  assert.equal(latestHook.status, 'available', 'New buildId should transition to available');
  assert.equal(replaceCalls.length, 0, 'New buildId must not auto-reload');

  // Even after 10 seconds, still no auto-reload
  await advanceTime(10_000);
  assert.equal(latestHook.status, 'available');
  assert.equal(replaceCalls.length, 0);

  // User clicks "나중에" (deferUpdate)
  await act(async () => {
    latestHook.deferUpdate();
  });
  assert.equal(latestHook.status, 'idle', 'deferUpdate should return status to idle');

  // Subsequent 60s poll and focus for same build-2 must NOT reopen banner
  await advanceTime(60_000);
  await act(async () => {
    happyWindow.dispatchEvent(new happyWindow.Event('focus'));
    await Promise.resolve();
  });
  assert.equal(latestHook.status, 'idle', 'Deferred buildId must not re-open banner');

  // Newer build-3 deploys -> banner prompts again
  serverBuildId = 'build-3';
  await advanceTime(60_000);
  assert.equal(latestHook.status, 'available', 'Newer buildId must re-open banner');

  // Simulate sessionStorage throwing (private browsing) when deferring build-3
  const origSetItem = happyWindow.sessionStorage.setItem.bind(happyWindow.sessionStorage);
  const origGetItem = happyWindow.sessionStorage.getItem.bind(happyWindow.sessionStorage);
  happyWindow.sessionStorage.setItem = () => {
    throw new Error('SecurityError');
  };
  happyWindow.sessionStorage.getItem = () => {
    throw new Error('SecurityError');
  };

  await act(async () => {
    latestHook.deferUpdate();
  });
  assert.equal(latestHook.status, 'idle');

  // Poll again for build-3 while sessionStorage throws -> in-memory ref still suppresses it
  await advanceTime(60_000);
  assert.equal(latestHook.status, 'idle', 'In-memory deferredBuildRef must work when sessionStorage throws');

  // Restore sessionStorage, deploy build-4, user clicks "지금 업데이트"
  happyWindow.sessionStorage.setItem = origSetItem;
  happyWindow.sessionStorage.getItem = origGetItem;
  serverBuildId = 'build-4';
  await advanceTime(60_000);
  assert.equal(latestHook.status, 'available');

  await act(async () => {
    latestHook.applyUpdateNow();
    await Promise.resolve();
  });
  assert.equal(latestHook.status, 'updating', 'applyUpdateNow should transition to updating');
  assert.equal(replaceCalls.length, 1, 'applyUpdateNow should trigger reload');
  assert.ok(replaceCalls[0].includes('_v=build-4'), 'Reload URL should include _v=build-4');

  await unmount();

  // Fatal vite:preloadError triggers immediate forced reload
  resetEnv();
  const { unmount: unmountPreload } = await mountComponent(<Harness />);
  await act(async () => {
    happyWindow.dispatchEvent(new happyWindow.Event('vite:preloadError'));
    await Promise.resolve();
  });
  assert.equal(latestHook.status, 'updating', 'vite:preloadError should transition to updating');
  assert.equal(replaceCalls.length, 1, 'vite:preloadError should immediately reload');
  await unmountPreload();

  // 'updated' banner persists beyond 5s until manually dismissed
  resetEnv();
  happyWindow.sessionStorage.setItem('totw:just-updated', 'build-4');
  const { unmount: unmountUpdated } = await mountComponent(<Harness />);
  assert.equal(latestHook.status, 'updated', 'Mount with JUST_UPDATED_KEY should show updated');
  await advanceTime(30_000);
  assert.equal(latestHook.status, 'updated', 'updated status must persist past 5s without auto-dismiss');
  await act(async () => {
    latestHook.dismissUpdated();
  });
  assert.equal(latestHook.status, 'idle', 'dismissUpdated should clear updated status');
  await unmountUpdated();
}

// ============================================================================
// PART 2: Memoization & Render-Count Boundary Regression Tests
// ============================================================================

async function testMemoizedChildBoundaries() {
  resetEnv();
  currentVisibility = 'visible';

  const REACT_MEMO_TYPE = Symbol.for('react.memo');
  assert.equal((UpdateBanner as unknown as { $$typeof: symbol }).$$typeof, REACT_MEMO_TYPE, 'UpdateBanner must be wrapped in React.memo');
  assert.equal((TopBar as unknown as { $$typeof: symbol }).$$typeof, REACT_MEMO_TYPE, 'TopBar must be wrapped in React.memo');
  assert.equal((FocusIssueStage as unknown as { $$typeof: symbol }).$$typeof, REACT_MEMO_TYPE, 'FocusIssueStage must be wrapped in React.memo');
  assert.equal((IndexOverlay as unknown as { $$typeof: symbol }).$$typeof, REACT_MEMO_TYPE, 'IndexOverlay must be wrapped in React.memo');

  const counts = {
    App: 0,
    UpdateBanner: 0,
    TopBar: 0,
    FocusIssueStage: 0,
    IndexOverlay: 0,
  };

  function wrapMemoForCounting<P extends object>(
    memoComp: unknown,
    name: keyof typeof counts,
  ) {
    const m = memoComp as { type: React.FC<P>; compare?: (prev: P, next: P) => boolean };
    const Inner: React.FC<P> = (props) => {
      counts[name] += 1;
      return m.type(props);
    };
    return memo(Inner, m.compare);
  }

  const TrackedUpdateBanner = wrapMemoForCounting<React.ComponentProps<typeof UpdateBanner>>(UpdateBanner, 'UpdateBanner');
  const TrackedTopBar = wrapMemoForCounting<React.ComponentProps<typeof TopBar>>(TopBar, 'TopBar');
  const TrackedFocusIssueStage = wrapMemoForCounting<React.ComponentProps<typeof FocusIssueStage>>(FocusIssueStage, 'FocusIssueStage');
  const TrackedIndexOverlay = wrapMemoForCounting<React.ComponentProps<typeof IndexOverlay>>(IndexOverlay, 'IndexOverlay');

  const months: MonthMeta[] = Array.from({ length: 12 }, (_, idx) => ({
    month: idx + 1,
    season: 'winter',
    title: `${idx + 1}월`,
    themeLine: `${idx + 1}월 테마`,
    accentColor: idx === 0 ? '#ee5a36' : '#3b82f6',
  }));

  const weeks: WeekEntry[] = [
    {
      week: 1,
      code: 'W01',
      month: 1,
      dateRange: '2026.01.01 – 01.07',
      issues: [
        {
          id: '2026-01-01-a',
          priority: 'lead',
          date: '2026-01-01',
          category: 'world',
          region: 'Global',
          headline: 'Issue 1',
          summary: 'Summary 1',
          sources: [],
          image: {
            src: '/images/test-1.webp',
            alt: 'Test 1',
            caption: 'Caption 1',
            credit: 'Credit 1',
            license: 'CC BY 4.0',
            sourceUrl: 'https://example.com/1',
          },
        },
        {
          id: '2026-01-03-b',
          priority: 'sub',
          date: '2026-01-03',
          category: 'tech',
          region: 'Global',
          headline: 'Issue 2',
          summary: 'Summary 2',
          sources: [],
          image: {
            src: '/images/test-2.webp',
            alt: 'Test 2',
            caption: 'Caption 2',
            credit: 'Credit 2',
            license: 'CC BY 4.0',
            sourceUrl: 'https://example.com/2',
          },
        },
      ],
    },
  ];

  const items = buildChronicleStream(weeks, months);
  const monthStartIndices = [0, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1];
  const indexItems: IndexManifestItem[] = items.map((it) => ({
    index: it.index,
    id: it.issue.id,
    month: it.month,
    date: it.issue.date,
    category: it.issue.category,
    lang: it.issue.lang,
    headline: it.issue.headline,
    image: it.issue.image ? { src: it.issue.image.src, alt: it.issue.image.alt, lang: it.issue.image.lang } : undefined,
  }));

  globalAny.fetch = async () => ({
    ok: true,
    json: async () => ({ buildId: 'build-99' }),
  });

  let controls!: {
    toggleLightbox: () => void;
    toggleIndex: () => void;
    stepNext: () => void;
  };

  let setBannerStatus: ((s: unknown) => void) | null = null;

  function UpdateBannerHost() {
    const [st, setSt] = useState<unknown>('idle');
    setBannerStatus = setSt;
    const noop = useCallback(() => {}, []);
    return (
      <TrackedUpdateBanner
        status={st as UpdateStatus}
        accentColor="#ee5a36"
        onApplyUpdate={noop}
        onDeferUpdate={noop}
        onDismiss={noop}
        reduceMotion={true}
      />
    );
  }

  function AppHarness() {
    counts.App += 1;
    const [activeIndex, setActiveIndex] = useState(0);
    const [indexOpen, setIndexOpen] = useState(false);
    const [lightboxOpen, setLightboxOpen] = useState(false);

    const activeItem = items[activeIndex];
    const activeMonth = activeItem.month;
    const activeMonthMeta = months[activeMonth - 1];
    const monthAccent = activeMonthMeta.accentColor;

    const goToIndex = useCallback((next: number) => {
      setActiveIndex(((next % items.length) + items.length) % items.length);
      setLightboxOpen(false);
    }, []);

    const handleStep = useCallback((delta: number) => goToIndex(activeIndex + delta), [goToIndex, activeIndex]);
    const handleYearChange = useCallback(() => {}, []);
    const noop = useCallback(() => {}, []);
    const handleToggleIndex = useCallback(() => setIndexOpen((v) => !v), []);
    const handleCloseIndex = useCallback(() => setIndexOpen(false), []);
    const handleCloseLightbox = useCallback(() => setLightboxOpen(false), []);
    const handleSelectIndex = useCallback((idx: number) => {
      goToIndex(idx);
      setIndexOpen(false);
    }, [goToIndex]);

    controls = useMemo(
      () => ({
        toggleLightbox: () => setLightboxOpen((v) => !v),
        toggleIndex: () => setIndexOpen((v) => !v),
        stepNext: () => setActiveIndex((i) => (i + 1) % items.length),
      }),
      [],
    );

    return (
      <div>
        <UpdateBannerHost />
        <TrackedTopBar
          years={TEST_YEARS}
          year={2026}
          months={months}
          activeMonth={activeMonth}
          monthStartIndices={monthStartIndices}
          activeIndex={activeIndex}
          totalCount={items.length}
          onYearChange={handleYearChange}
          onSelectMonth={goToIndex}
          onStep={handleStep}
          indexOpen={indexOpen}
          onToggleIndex={handleToggleIndex}
          shortcutsEnabled={true}
          onToggleShortcuts={noop}
          reduceMotion={true}
        />
        <TrackedFocusIssueStage
          issue={activeItem.issue}
          monthLabel={`${activeMonth}월`}
          monthTheme={activeMonthMeta.themeLine}
          monthAccent={monthAccent}
          lightboxOpen={lightboxOpen}
          onCloseLightbox={handleCloseLightbox}
          reduceMotion={true}
        />
        <TrackedIndexOverlay
          open={indexOpen}
          items={indexItems}
          months={months}
          activeId={activeItem.issue.id}
          activeMonth={activeMonth}
          onSelectIndex={handleSelectIndex}
          onClose={handleCloseIndex}
          reduceMotion={true}
        />
      </div>
    );
  }

  const { container, unmount } = await mountComponent(<AppHarness />);

  const snapshot = () => ({ ...counts });
  const delta = (before: typeof counts) => ({
    App: counts.App - before.App,
    UpdateBanner: counts.UpdateBanner - before.UpdateBanner,
    TopBar: counts.TopBar - before.TopBar,
    FocusIssueStage: counts.FocusIssueStage - before.FocusIssueStage,
    IndexOverlay: counts.IndexOverlay - before.IndexOverlay,
  });

  // Transition 1: Toggle lightboxOpen -> ONLY FocusIssueStage rerenders
  let before = snapshot();
  await act(async () => {
    controls.toggleLightbox();
  });
  let d = delta(before);
  assert.equal(d.FocusIssueStage, 1, 'Toggling lightboxOpen must rerender FocusIssueStage');
  assert.equal(d.UpdateBanner, 0, 'Toggling lightboxOpen must skip UpdateBanner');
  assert.equal(d.TopBar, 0, 'Toggling lightboxOpen must skip TopBar');
  assert.equal(d.IndexOverlay, 0, 'Toggling lightboxOpen must skip IndexOverlay');

  // Close lightbox again
  await act(async () => {
    controls.toggleLightbox();
  });

  // Transition 2: Toggle indexOpen -> ONLY TopBar and IndexOverlay rerender
  before = snapshot();
  await act(async () => {
    controls.toggleIndex();
  });
  d = delta(before);
  assert.equal(d.TopBar, 1, 'Toggling indexOpen must rerender TopBar');
  assert.equal(d.IndexOverlay, 1, 'Toggling indexOpen must rerender IndexOverlay');
  assert.equal(d.UpdateBanner, 0, 'Toggling indexOpen must skip UpdateBanner');
  assert.equal(d.FocusIssueStage, 0, 'Toggling indexOpen must skip FocusIssueStage');

  // Close index again
  await act(async () => {
    controls.toggleIndex();
  });

  // Transition 3: UpdateBanner status transitions 'idle' -> 'available' -> ONLY UpdateBanner rerenders
  before = snapshot();
  await act(async () => {
    setBannerStatus?.('available');
  });
  d = delta(before);
  assert.ok(d.UpdateBanner >= 1, 'Update status change must rerender UpdateBanner');
  assert.equal(d.App, 0, 'Update status change must NOT rerender App');
  assert.equal(d.TopBar, 0, 'Update status change must NOT rerender TopBar');
  assert.equal(d.FocusIssueStage, 0, 'Update status change must NOT rerender FocusIssueStage');
  assert.equal(d.IndexOverlay, 0, 'Update status change must NOT rerender IndexOverlay');

  // Verify banner buttons are rendered in DOM
  const buttons = Array.from(container.querySelectorAll('button')).map((b) => b.textContent?.trim());
  assert.ok(buttons.includes('지금 업데이트'), 'Available banner must render 지금 업데이트 button');
  assert.ok(buttons.includes('나중에'), 'Available banner must render 나중에 button');

  // Transition 4: Stepping activeIndex within the same month -> skips UpdateBanner and closed IndexOverlay
  before = snapshot();
  await act(async () => {
    controls.stepNext();
  });
  d = delta(before);
  assert.equal(d.TopBar, 1, 'Same-month step must rerender TopBar');
  assert.equal(d.FocusIssueStage, 1, 'Same-month step must rerender FocusIssueStage');
  assert.equal(d.UpdateBanner, 0, 'Same-month step must skip UpdateBanner');
  assert.equal(d.IndexOverlay, 0, 'Same-month step must skip closed IndexOverlay');

  await unmount();
}

// Run all tests
try {
  await testHiddenTabPollingZeroRequests();
  await testColdLoadNoThreeSecondPollAndThrottle();
  await testSingleFlightConcurrencyAndErrorReset();
  await testUserInitiatedBannerDeferApplyAndPreloadError();
  await testMemoizedChildBoundaries();
  console.log('verify-update-lifecycle PASSED (5 test suites)');
} finally {
  Date.now = realDateNow;
}
