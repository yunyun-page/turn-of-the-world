import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { t, tList } from '../src/lib/i18n';

describe('i18n', () => {
  it('resolves nested keys and interpolates parameters', () => {
    assert.equal(t('nav.monthShort', { month: 3 }), '3월');
    assert.equal(t('status.announceAnnouncement', {
      month: 12,
      date: '2026.12.22',
      headline: 'Test headline',
      position: 2,
      total: 10,
    }), '12월, 2026.12.22, Test headline, 2/10');
  });

  it('returns the key itself for unknown keys', () => {
    assert.equal(t('missing.key'), 'missing.key');
  });

  it('returns list values for list keys', () => {
    const steps = tList('tour.steps');
    assert.equal(steps.length, 3);
    assert.ok(steps.every((step) => step.title.length > 0 && step.body.length > 0));
  });

  it('exposes translated labels for all categories', () => {
    for (const category of ['world', 'tech', 'economy', 'climate', 'culture', 'sports']) {
      const label = t(`category.${category}`);
      assert.notEqual(label, `category.${category}`);
      assert.ok(label.length > 0);
    }
  });
});
