import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPreloadCache,
  getPreloadCandidates,
  resolveEffectiveRadius,
  schedulePreloadQueue,
  type PreloadImageLike,
} from '../src/hooks/useImagePreload.ts';
import { type StreamItem } from '../src/lib/chronicleStream.ts';
import {
  resolveInitialIndexFromNav,
  type InitialLocation,
} from '../src/lib/location.ts';

function makeStreamItems(count: number): StreamItem[] {
  return Array.from({ length: count }, (_, index) => {
    const month = (index % 12) + 1;
    const day = String((index % 28) + 1).padStart(2, '0');
    const monthStr = String(month).padStart(2, '0');
    return {
      index,
      month,
      week: Math.floor(index / 4) + 1,
      issue: {
        id: `2026-item-${index}`,
        priority: 'lead',
        date: `2026-${monthStr}-${day}`,
        headline: `Issue ${index}`,
        summary: `Summary ${index}`,
        category: 'world',
        region: 'Global',
        sources: [],
        image: {
          src: `/images/2026/item-${index}.webp`,
          alt: `Alt ${index}`,
          caption: `Caption ${index}`,
          credit: 'Credit',
          license: 'CC BY 4.0',
          sourceUrl: 'https://example.com',
        },
      },
    };
  });
}

class FakeClock {
  private nextId = 1;
  private timers = new Map<number, { cb: () => void; ms: number }>();
  private idles = new Map<number, () => void>();

  setTimer = (cb: () => void, ms: number): ReturnType<typeof setTimeout> => {
    const id = this.nextId++;
    this.timers.set(id, { cb, ms });
    return id as unknown as ReturnType<typeof setTimeout>;
  };

  clearTimer = (id: ReturnType<typeof setTimeout>) => {
    this.timers.delete(id as unknown as number);
  };

  scheduleIdle = (cb: () => void): (() => void) => {
    const id = this.nextId++;
    this.idles.set(id, cb);
    return () => {
      this.idles.delete(id);
    };
  };

  get pendingTimerCount() {
    return this.timers.size;
  }

  get pendingIdleCount() {
    return this.idles.size;
  }

  flushTimers() {
    const entries = Array.from(this.timers.entries());
    this.timers.clear();
    for (const [, { cb }] of entries) {
      cb();
    }
  }

  flushIdles() {
    const entries = Array.from(this.idles.entries());
    this.idles.clear();
    for (const [, cb] of entries) {
      cb();
    }
  }
}

test('getPreloadCandidates orders by nearest neighbor (+1, -1, +2, -2) and excludes offset 0', () => {
  const items = makeStreamItems(10);
  const candidates = getPreloadCandidates(items, 5, 2);
  assert.deepEqual(candidates, [
    '/images/2026/item-6.webp',
    '/images/2026/item-4.webp',
    '/images/2026/item-7.webp',
    '/images/2026/item-3.webp',
  ]);
  assert.equal(candidates.includes('/images/2026/item-5.webp'), false);
});

test('getPreloadCandidates wraps around stream boundaries without duplicates', () => {
  const items = makeStreamItems(5);
  const candidates = getPreloadCandidates(items, 0, 2);
  assert.deepEqual(candidates, [
    '/images/2026/item-1.webp',
    '/images/2026/item-4.webp',
    '/images/2026/item-2.webp',
    '/images/2026/item-3.webp',
  ]);
});

test('schedulePreloadQueue gates off-screen preloads until heroReady and falls back after timeout', () => {
  const items = makeStreamItems(10);
  const clock = new FakeClock();
  const cache = createPreloadCache(250);
  const inFlight = new Set<string>();
  const started: string[] = [];

  const createImage = (): PreloadImageLike => {
    const img: PreloadImageLike = {
      src: '',
      onload: null,
      onerror: null,
    };
    return new Proxy(img, {
      set(target, prop, value) {
        if (prop === 'src' && typeof value === 'string') {
          started.push(value);
        }
        (target as unknown as Record<PropertyKey, unknown>)[prop] = value;
        return true;
      },
    });
  };

  // heroReady=false: 0 immediate requests, only fallback timer armed
  const cleanup = schedulePreloadQueue(
    items,
    5,
    { heroReady: false, radius: 2, fallbackTimeoutMs: 4000 },
    {
      cache,
      inFlight,
      connection: null,
      createImage,
      scheduleIdle: clock.scheduleIdle,
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
    },
  );

  assert.equal(started.length, 0);
  assert.equal(clock.pendingTimerCount, 1);
  assert.equal(clock.pendingIdleCount, 0);

  // If hero load event never fires, fallback timeout schedules idle preload
  clock.flushTimers();
  assert.equal(started.length, 0);
  assert.equal(clock.pendingIdleCount, 1);

  clock.flushIdles();
  assert.deepEqual(started, [
    '/images/2026/item-6.webp',
    '/images/2026/item-4.webp',
  ]);

  cleanup();
});

test('schedulePreloadQueue enforces maxConcurrency=2 and cancels unstarted queued items on scrub', () => {
  const items = makeStreamItems(10);
  const clock = new FakeClock();
  const cache = createPreloadCache(250);
  const inFlight = new Set<string>();
  const created: PreloadImageLike[] = [];
  const started: string[] = [];

  const createImage = (): PreloadImageLike => {
    const img: PreloadImageLike = {
      src: '',
      onload: null,
      onerror: null,
    };
    const proxy = new Proxy(img, {
      set(target, prop, value) {
        if (prop === 'src' && typeof value === 'string') {
          started.push(value);
        }
        (target as unknown as Record<PropertyKey, unknown>)[prop] = value;
        return true;
      },
    });
    created.push(proxy);
    return proxy;
  };

  const cleanup = schedulePreloadQueue(
    items,
    5,
    { heroReady: true, radius: 2, maxConcurrency: 2, settleDebounceMs: 120 },
    {
      cache,
      inFlight,
      connection: null,
      createImage,
      scheduleIdle: clock.scheduleIdle,
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
    },
  );

  // Before settle debounce finishes, nothing starts
  assert.equal(started.length, 0);
  clock.flushTimers();
  assert.equal(started.length, 0);
  clock.flushIdles();

  // At most 2 concurrent requests start (+1, -1)
  assert.deepEqual(started, [
    '/images/2026/item-6.webp',
    '/images/2026/item-4.webp',
  ]);

  // Completing one image starts the 3rd queued item (+2)
  created[0].onload?.();
  assert.deepEqual(started, [
    '/images/2026/item-6.webp',
    '/images/2026/item-4.webp',
    '/images/2026/item-7.webp',
  ]);

  // Scrubbing triggers cleanup: completing remaining in-flight images must NOT start item-3 (-2)
  cleanup();
  created[1].onload?.();
  created[2].onload?.();
  assert.deepEqual(started, [
    '/images/2026/item-6.webp',
    '/images/2026/item-4.webp',
    '/images/2026/item-7.webp',
  ]);
  assert.equal(inFlight.size, 0);
});

test('createPreloadCache evicts only the oldest entry (FIFO) when exceeding 250 entries', () => {
  const cache = createPreloadCache(250);
  for (let i = 0; i < 250; i += 1) {
    cache.add(`/img-${i}.webp`);
  }
  assert.equal(cache.size(), 250);
  assert.equal(cache.has('/img-0.webp'), true);
  assert.equal(cache.has('/img-1.webp'), true);

  cache.add('/img-250.webp');
  assert.equal(cache.size(), 250);
  assert.equal(cache.has('/img-0.webp'), false);
  assert.equal(cache.has('/img-1.webp'), true);
  assert.equal(cache.has('/img-249.webp'), true);
  assert.equal(cache.has('/img-250.webp'), true);
});

test('resolveEffectiveRadius respects saveData and slow effectiveType values', () => {
  assert.equal(resolveEffectiveRadius(2, { saveData: true, effectiveType: '4g' }), 0);
  assert.equal(resolveEffectiveRadius(2, { saveData: false, effectiveType: 'slow-2g' }), 0);
  assert.equal(resolveEffectiveRadius(2, { saveData: false, effectiveType: '2g' }), 0);
  assert.equal(resolveEffectiveRadius(2, { saveData: false, effectiveType: '3g' }), 1);
  assert.equal(resolveEffectiveRadius(2, { saveData: false, effectiveType: '4g' }), 2);
  assert.equal(resolveEffectiveRadius(2, null), 2);
});

test('resolveInitialIndexFromNav resolves deep links, legacy weeks, and current month landing atomically', () => {
  const items = makeStreamItems(24);
  const nav = {
    months: [],
    totalCount: items.length,
    monthStartIndices: Array.from({ length: 12 }, (_, monthIdx) => monthIdx * 2),
    monthCounts: Array.from({ length: 12 }, () => 2),
    weekToMonth: { '4': 1 },
    weekToIndex: { '4': 12 },
  };
  const at = (loc: InitialLocation, now = new Date('2026-12-24T00:00:00Z')) =>
    resolveInitialIndexFromNav(nav, loc, now);

  // Deep link to month 3, 2nd item in month 3 (monthStartIndices[2] = 4)
  assert.deepEqual(at({ year: 2026, month: 3, seqInMonth: 2, legacyWeek: null }), {
    index: 5,
    month: 3,
  });
  // Out-of-range seq clamps to the last item in the month
  assert.deepEqual(at({ year: 2026, month: 3, seqInMonth: 99, legacyWeek: null }), {
    index: 5,
    month: 3,
  });
  // Legacy week 4 -> weekToIndex 12 in month 1
  assert.deepEqual(at({ year: 2026, month: null, seqInMonth: null, legacyWeek: 4 }), {
    index: 12,
    month: 1,
  });
  // Default landing in December -> first item in month 12 (index 22)
  assert.deepEqual(at({ year: 2026, month: null, seqInMonth: null, legacyWeek: null }), {
    index: 22,
    month: 12,
  });
});
