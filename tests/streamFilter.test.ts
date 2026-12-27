import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildViewManifest,
  filterIndicesByCategory,
  findNearestFilteredIndex,
} from '../src/lib/streamFilter';
import type { CategoryId, IndexManifestItem, YearNavManifest } from '../src/types/chronicle';

const MONTHS = Array.from({ length: 12 }, (_, idx) => ({
  month: idx + 1,
  season: 'winter' as const,
  accentColor: '#ffffff',
  title: `Month ${idx + 1}`,
  themeLine: 'Theme',
}));

function makeItems(): IndexManifestItem[] {
  const categories: CategoryId[] = ['world', 'tech', 'world', 'climate', 'world', 'tech'];
  const months = [1, 1, 2, 2, 3, 3];
  return categories.map((category, index) => ({
    index,
    id: `2026-w0${index + 1}-01`,
    month: months[index],
    date: `2026-0${months[index]}-0${(index % 2) + 1}`,
    category,
    lang: 'en',
    headline: `Headline ${index}`,
  }));
}

function makeNav(): YearNavManifest {
  return {
    months: MONTHS,
    totalCount: 6,
    monthStartIndices: [0, 2, 4, -1, -1, -1, -1, -1, -1, -1, -1, -1],
    monthCounts: [2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    weekToMonth: { '1': 1, '2': 1, '3': 2, '4': 3 },
    weekToIndex: { '1': 0, '2': 1, '3': 2, '4': 4 },
  };
}

describe('filterIndicesByCategory', () => {
  it('returns null when no category filter is active', () => {
    assert.equal(filterIndicesByCategory(makeItems(), null), null);
  });

  it('returns ascending actual indices matching the category', () => {
    const items = makeItems();
    assert.deepEqual(filterIndicesByCategory(items, 'world'), [0, 2, 4]);
    assert.deepEqual(filterIndicesByCategory(items, 'tech'), [1, 5]);
    assert.deepEqual(filterIndicesByCategory(items, 'sports'), []);
  });
});

describe('buildViewManifest', () => {
  it('passes through the nav manifest when unfiltered', () => {
    const nav = makeNav();
    const view = buildViewManifest(nav, makeItems(), null, 6);
    assert.equal(view.totalCount, 6);
    assert.deepEqual(view.monthStartIndices, nav.monthStartIndices);
    assert.deepEqual(view.monthCounts, nav.monthCounts);
    assert.deepEqual(view.weekStartIndices, [0, 1, 2, 4, -1, -1]);
    assert.notEqual(view.monthStartIndices, nav.monthStartIndices);
  });

  it('compresses month and week start indices into filtered view space', () => {
    const nav = makeNav();
    const items = makeItems();
    const filtered = filterIndicesByCategory(items, 'world')!;
    const view = buildViewManifest(nav, items, filtered, 6);

    assert.equal(view.totalCount, 3);
    assert.deepEqual(view.monthStartIndices.slice(0, 4), [0, 1, 2, -1]);
    assert.deepEqual(view.monthCounts.slice(0, 4), [1, 1, 1, 0]);
    // week1 -> actual[0,1) match 0; week2 -> [1,2) none; week3 -> [2,4) first match 2 -> pos 1; week4 -> [4,6) match 4 -> pos 2
    assert.deepEqual(view.weekStartIndices, [0, -1, 1, 2, -1, -1]);
  });

  it('produces an empty view manifest when no items match the filter', () => {
    const nav = makeNav();
    const items = makeItems();
    const filtered = filterIndicesByCategory(items, 'sports')!;
    const view = buildViewManifest(nav, items, filtered, 6);

    assert.equal(view.totalCount, 0);
    assert.deepEqual(view.monthStartIndices, new Array(12).fill(-1));
    assert.deepEqual(view.monthCounts, new Array(12).fill(0));
    assert.deepEqual(view.weekStartIndices, new Array(6).fill(-1));
  });
});

describe('findNearestFilteredIndex', () => {
  it('finds the exact or next matching index, wrapping to the first', () => {
    const indices = [0, 2, 4];
    assert.equal(findNearestFilteredIndex(indices, 0), 0);
    assert.equal(findNearestFilteredIndex(indices, 1), 2);
    assert.equal(findNearestFilteredIndex(indices, 2), 2);
    assert.equal(findNearestFilteredIndex(indices, 3), 4);
    assert.equal(findNearestFilteredIndex(indices, 4), 4);
    assert.equal(findNearestFilteredIndex(indices, 5), 0);
  });

  it('returns -1 when there are no matching indices', () => {
    assert.equal(findNearestFilteredIndex([], 0), -1);
  });
});
