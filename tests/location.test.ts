import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Window } from 'happy-dom';
import { buildRouteUrl, parseCategoryFilter, parseLocation } from '../src/lib/location';
import type { YearIndex } from '../src/types/chronicle';

const globalAny = globalThis as Record<string, unknown>;
const YEARS: YearIndex[] = [
  { year: 2026, weeks: 53 },
  { year: 2027, weeks: 52 },
];

function withUrl<T>(url: string, fn: () => T): T {
  globalAny.window = new Window({ url });
  return fn();
}

describe('parseLocation', () => {
  it('parses canonical month/seq routes', () => {
    const loc = withUrl('https://turn-of-the-world.pages.dev/2026/11/05', () => parseLocation(YEARS));
    assert.deepEqual(loc, { year: 2026, month: 11, seqInMonth: 5, legacyWeek: null });
  });

  it('parses bare year routes used by empty years', () => {
    const loc = withUrl('https://turn-of-the-world.pages.dev/2027', () => parseLocation(YEARS));
    assert.deepEqual(loc, { year: 2027, month: null, seqInMonth: null, legacyWeek: null });
  });

  it('falls back to the first year for unknown bare year paths', () => {
    const loc = withUrl('https://turn-of-the-world.pages.dev/2030', () => parseLocation(YEARS));
    assert.deepEqual(loc, { year: 2026, month: null, seqInMonth: null, legacyWeek: null });
  });

  it('parses legacy week paths and query params', () => {
    const pathLoc = withUrl('https://turn-of-the-world.pages.dev/2026/w52', () => parseLocation(YEARS));
    assert.equal(pathLoc.year, 2026);
    assert.equal(pathLoc.legacyWeek, 52);

    const queryLoc = withUrl('https://turn-of-the-world.pages.dev/?y=2026&w=3', () => parseLocation(YEARS));
    assert.equal(queryLoc.year, 2026);
    assert.equal(queryLoc.legacyWeek, 3);
  });
});

describe('parseCategoryFilter / buildRouteUrl', () => {
  it('reads valid ?cat= values and ignores invalid ones', () => {
    assert.equal(withUrl('https://x.test/2026/01/01?cat=tech', () => parseCategoryFilter()), 'tech');
    assert.equal(withUrl('https://x.test/2026/01/01?cat=unknown', () => parseCategoryFilter()), null);
    assert.equal(withUrl('https://x.test/2026/01/01', () => parseCategoryFilter()), null);
  });

  it('builds route URLs with optional category query', () => {
    assert.equal(buildRouteUrl('/2026/01/01', null), '/2026/01/01');
    assert.equal(buildRouteUrl('/2026/01/01', 'world'), '/2026/01/01?cat=world');
  });
});
