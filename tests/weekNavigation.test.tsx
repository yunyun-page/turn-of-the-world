import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import { useWeekNavigation, type WeekNavigationOptions } from '../src/hooks/useWeekNavigation.ts';

// React 19 act 환경 및 DOM 글로벌 설치 (verify-update-lifecycle.tsx 와 동일 패턴)
const globalAny = globalThis as Record<string, unknown>;
globalAny.IS_REACT_ACT_ENVIRONMENT = true;

const win = new Window({ url: 'https://turn-of-the-world.pages.dev/2026/01/01' });
globalAny.window = win;
globalAny.document = win.document;
globalAny.HTMLElement = win.HTMLElement;
globalAny.Element = win.Element;
globalAny.Node = win.Node;
globalAny.Event = win.Event;
globalAny.KeyboardEvent = win.KeyboardEvent;
globalAny.TouchEvent = win.TouchEvent;
globalAny.WheelEvent = win.WheelEvent;
Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });

let fakeNow = 1_000;
const originalPerformanceNow = performance.now.bind(performance);
performance.now = () => fakeNow;

function dispatchKey(key: string, init: Record<string, unknown> = {}): KeyboardEvent {
  const ev = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  win.dispatchEvent(ev);
  return ev as unknown as KeyboardEvent;
}

function dispatchWheel(deltaY: number, target?: EventTarget): WheelEvent {
  const ev = new win.WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
  if (target) {
    Object.defineProperty(ev, 'target', { value: target, configurable: true });
  }
  // window 리스너로 전달
  win.dispatchEvent(ev);
  return ev as unknown as WheelEvent;
}

function makeTouchEvent(type: string, x: number, y: number): InstanceType<typeof win.Event> {
  const ev = new win.Event(type, { bubbles: true, cancelable: true });
  if (type === 'touchstart') {
    Object.defineProperty(ev, 'touches', { value: [{ clientX: x, clientY: y }], configurable: true });
  } else {
    Object.defineProperty(ev, 'changedTouches', {
      value: [{ clientX: x, clientY: y }],
      configurable: true,
    });
  }
  return ev;
}

interface HarnessResult {
  calls: Array<{ kind: string; value?: number }>;
  setOptions: (patch: Partial<WeekNavigationOptions>) => void;
}

async function mountHook(initial: Partial<WeekNavigationOptions> = {}) {
  const calls: HarnessResult['calls'] = [];
  let latestOptions: WeekNavigationOptions = {
    activeIndex: 2,
    totalCount: 10,
    month: 1,
    monthStartIndices: [0, 3, 5, -1, -1, -1, -1, -1, -1, -1, -1, 8],
    isOverlayOpen: false,
    isIndexOpen: false,
    shortcutsEnabled: true,
    onIndexChange: (index) => calls.push({ kind: 'index', value: index }),
    onToggleIndex: () => calls.push({ kind: 'toggleIndex' }),
    onToggleLightbox: () => calls.push({ kind: 'toggleLightbox' }),
    onCloseOverlays: () => calls.push({ kind: 'closeOverlays' }),
    onToggleAutoPlay: () => calls.push({ kind: 'toggleAutoPlay' }),
    ...initial,
  };

  let root: Root | null = null;
  function Harness() {
    useWeekNavigation(latestOptions);
    return null;
  }

  await act(async () => {
    document.body.innerHTML = '<div id="root"></div>';
    root = createRoot(document.getElementById('root')!);
    root.render(React.createElement(Harness));
  });

  return {
    calls,
    setOptions: async (patch: Partial<WeekNavigationOptions>) => {
      latestOptions = { ...latestOptions, ...patch };
      await act(async () => {
        root!.render(React.createElement(Harness));
      });
    },
    unmount: async () => {
      await act(async () => root!.unmount());
    },
  };
}

test('Home/End jump to first/last event and wrap-safe ArrowLeft/Right step', async () => {
  fakeNow = 1_000;
  const h = await mountHook();
  await act(async () => {
    dispatchKey('Home');
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'index', value: 0 });
  await act(async () => {
    dispatchKey('End');
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'index', value: 9 });
  await act(async () => {
    dispatchKey('ArrowRight');
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'index', value: 3 });
  await act(async () => {
    dispatchKey('ArrowLeft');
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'index', value: 1 });
  await h.unmount();
});

test('ArrowUp/Down jump to adjacent non-empty month start index and skip empty months', async () => {
  fakeNow = 5_000;
  const h = await mountHook({ month: 1, activeIndex: 2 });
  await act(async () => {
    dispatchKey('ArrowDown');
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'index', value: 3 }); // 2월 시작
  await h.setOptions({ month: 3, activeIndex: 6 });
  await act(async () => {
    dispatchKey('ArrowDown');
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'index', value: 8 }); // 4~11월 비어 12월로 점프
  await h.setOptions({ month: 1, activeIndex: 1 });
  await act(async () => {
    dispatchKey('ArrowUp');
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'index', value: 8 }); // 역방향 순환 12월
  await h.unmount();
});

test('Space toggles autoplay while G/F respect shortcutsEnabled and index-open guard', async () => {
  fakeNow = 9_000;
  const h = await mountHook();
  await act(async () => {
    dispatchKey(' ');
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'toggleAutoPlay' });
  await act(async () => {
    dispatchKey('g');
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'toggleIndex' });
  await h.setOptions({ isIndexOpen: true });
  const countBefore = h.calls.length;
  await act(async () => {
    dispatchKey('f');
  });
  assert.equal(h.calls.length, countBefore, 'F must be blocked while index overlay is open');
  await h.setOptions({ isIndexOpen: false, shortcutsEnabled: false });
  await act(async () => {
    dispatchKey('G');
    dispatchKey('F');
  });
  assert.equal(h.calls.length, countBefore, 'G/F must be blocked when shortcuts are disabled');
  await h.unmount();
});

test('Overlay open blocks navigation keys; Escape always closes overlays; modifier keys ignored', async () => {
  fakeNow = 12_000;
  const h = await mountHook();
  await h.setOptions({ isOverlayOpen: true });
  await act(async () => {
    dispatchKey('ArrowRight');
    dispatchKey('Home');
  });
  assert.equal(h.calls.length, 0, 'overlay open must block navigation');
  await act(async () => {
    dispatchKey('Escape');
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'closeOverlays' });
  await h.setOptions({ isOverlayOpen: false });
  await act(async () => {
    dispatchKey('ArrowRight', { ctrlKey: true });
    dispatchKey('ArrowRight', { isComposing: true });
  });
  const afterModifier = h.calls.length;
  // isComposing 은 KeyboardEvent init 으로 전달되지만 happy-dom 에서 무시될 수 있어 ctrlKey 가드만 확정 검증
  await act(async () => {
    dispatchKey('ArrowRight', { ctrlKey: true });
  });
  assert.equal(h.calls.length, afterModifier, 'Ctrl 조합 키는 내비게이션으로 처리하지 않는다');
  await h.unmount();
});

test('Wheel navigation debounces 180ms and ignores small deltas and overlay-scroll targets', async () => {
  fakeNow = 20_000;
  const h = await mountHook();
  await act(async () => {
    dispatchWheel(120);
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'index', value: 3 });
  const afterFirst = h.calls.length;
  fakeNow += 100;
  await act(async () => {
    dispatchWheel(120);
  });
  assert.equal(h.calls.length, afterFirst, 'wheel within 180ms debounce must be ignored');
  fakeNow += 100;
  await act(async () => {
    dispatchWheel(-120);
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'index', value: 1 });
  const afterSecond = h.calls.length;
  fakeNow += 500;
  await act(async () => {
    dispatchWheel(4);
  });
  assert.equal(h.calls.length, afterSecond, 'small delta (<8px) must be ignored');

  // data-month-scroll 내부 휠은 내비게이션에서 제외
  const scroller = document.createElement('div');
  scroller.setAttribute('data-month-scroll', '');
  document.body.appendChild(scroller);
  fakeNow += 500;
  const wheelOnScroller = new win.WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true });
  Object.defineProperty(wheelOnScroller, 'target', { value: scroller, configurable: true });
  await act(async () => {
    win.dispatchEvent(wheelOnScroller);
  });
  assert.equal(h.calls.length, afterSecond, 'wheel over data-month-scroll must not navigate');
  scroller.remove();
  await h.unmount();
});

test('Touch swipe: horizontal ≥50px moves next/prev, short or vertical swipes ignored', async () => {
  fakeNow = 30_000;
  const h = await mountHook();
  await act(async () => {
    win.dispatchEvent(makeTouchEvent('touchstart', 200, 300));
    win.dispatchEvent(makeTouchEvent('touchend', 140, 305));
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'index', value: 3 }, 'left swipe => next');
  await act(async () => {
    win.dispatchEvent(makeTouchEvent('touchstart', 100, 300));
    win.dispatchEvent(makeTouchEvent('touchend', 170, 300));
  });
  assert.deepEqual(h.calls.at(-1), { kind: 'index', value: 1 }, 'right swipe => prev');
  const afterSwipe = h.calls.length;
  await act(async () => {
    win.dispatchEvent(makeTouchEvent('touchstart', 200, 300));
    win.dispatchEvent(makeTouchEvent('touchend', 170, 302));
  });
  assert.equal(h.calls.length, afterSwipe, 'swipe below 50px threshold must be ignored');
  await act(async () => {
    win.dispatchEvent(makeTouchEvent('touchstart', 200, 300));
    win.dispatchEvent(makeTouchEvent('touchend', 140, 200));
  });
  assert.equal(h.calls.length, afterSwipe, 'dominant vertical swipe must be ignored');
  await h.unmount();
});

test('Space on buttons, links, summaries, and role=button keeps native behavior while body toggles autoplay', async () => {
  fakeNow = 35_000;
  const h = await mountHook();
  const targets = [
    document.createElement('button'),
    document.createElement('a'),
    document.createElement('summary'),
    document.createElement('div'),
  ];
  targets[3].setAttribute('role', 'button');
  const child = document.createElement('span');
  targets[0].appendChild(child);

  for (const target of [...targets, child]) {
    if (!target.parentElement) document.body.appendChild(target);
    for (const key of [' ', 'Spacebar']) {
      await act(async () => {
        const ev = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        target.dispatchEvent(ev as unknown as Event);
        assert.equal(ev.defaultPrevented, false, `${target.tagName} Space must not be default-prevented`);
      });
    }
  }
  assert.equal(h.calls.length, 0, 'Space from activation targets must not toggle autoplay');

  await act(async () => {
    const bodyEv = new win.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    document.body.dispatchEvent(bodyEv as unknown as Event);
    assert.equal(bodyEv.defaultPrevented, true, 'Space on body must be default-prevented');
  });
  assert.deepEqual(h.calls, [{ kind: 'toggleAutoPlay' }]);
  for (const target of targets) target.remove();
  await h.unmount();
});

test('Interactive form targets do not trigger keyboard shortcuts', async () => {
  fakeNow = 40_000;
  const h = await mountHook();
  const input = document.createElement('input');
  document.body.appendChild(input);
  await act(async () => {
    const ev = new win.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    input.dispatchEvent(ev as unknown as Event);
  });
  assert.equal(h.calls.length, 0, 'keyboard events originating from inputs must be ignored');
  input.remove();
  await h.unmount();
  performance.now = originalPerformanceNow;
});
