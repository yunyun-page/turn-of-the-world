import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { IssueItem, WeekEntry } from '../src/types/chronicle';
import {
  isValidIssueId,
  isValidIsoDate,
  MAX_BLUR_DATA_URL_LENGTH,
  resolveSafeImageOutputPath,
  validateBlurDataUrl,
  validateImageSrc,
  validateIssueDateRange,
} from './lib/validation';
import { verifyData } from './verify-data';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function withTempDir(fn: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'totw-validation-test-'));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function createMinimalFixture(dir: string): void {
  mkdirSync(join(dir, 'public', 'images', '2026'), { recursive: true });
  mkdirSync(join(dir, 'src', 'data', '2026'), { recursive: true });

  for (const rel of [
    'public/robots.txt',
    'public/sitemap.xml',
    'public/_headers',
    'public/og-image.png',
    'public/favicon.svg',
  ]) {
    writeFileSync(join(dir, rel), 'fixture');
  }
  writeFileSync(join(dir, 'package.json'), '{"name":"fixture","type":"module"}');
  writeFileSync(join(dir, 'public', 'images', '2026', '2026-w01-01.webp'), 'RIFF-fake-webp-bytes');
  writeFileSync(join(dir, 'public', 'images', '2026', '2026-w01-01-240w.webp'), 'RIFF-fake-webp-bytes-240w');
  writeFileSync(join(dir, 'public', 'images', '2026', '2026-w01-01-640w.webp'), 'RIFF-fake-webp-bytes-640w');
  writeFileSync(join(dir, 'src', 'data', 'years.json'), JSON.stringify([{ year: 2026, weeks: 1 }]));
  writeFileSync(
    join(dir, 'src', 'data', '2026', 'months.json'),
    JSON.stringify(
      Array.from({ length: 12 }, (_, idx) => ({
        month: idx + 1,
        season: 'winter',
        accentColor: '#ffffff',
        title: `Month ${idx + 1}`,
        themeLine: 'Theme',
      })),
    ),
  );

  const weeks: WeekEntry[] = [
    {
      week: 1,
      code: 'W01',
      month: 1,
      dateRange: '2026.01.01 - 01.04',
      issues: [
        {
          id: '2026-w01-01',
          priority: 'lead',
          category: 'world',
          lang: 'en',
          region: 'Global',
          date: '2026-01-01',
          headline: 'Valid baseline headline',
          summary: 'Valid baseline summary.',
          image: {
            src: '/images/2026/2026-w01-01.webp',
            lang: 'en',
            blurDataUrl: 'data:image/jpeg;base64,AA==',
            alt: 'Baseline alt',
            caption: 'Baseline caption',
            credit: 'Baseline credit',
            license: 'CC BY-SA 4.0',
            sourceUrl: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
          },
          sources: [
            {
              publisher: 'Reuters',
              title: 'Baseline source',
              url: 'https://www.reuters.com/world/example',
            },
          ],
        },
      ],
    },
  ];
  writeFileSync(join(dir, 'src', 'data', '2026', 'weeks.json'), JSON.stringify(weeks, null, 2));
}

function appendIssueToFixture(dir: string, issue: IssueItem): void {
  const weeksPath = join(dir, 'src', 'data', '2026', 'weeks.json');
  const weeks = JSON.parse(readFileSync(weeksPath, 'utf8')) as WeekEntry[];
  weeks[0].issues.push(issue);
  writeFileSync(weeksPath, JSON.stringify(weeks, null, 2));
}

describe('isValidIssueId', () => {
  it('accepts valid issue IDs including slot IDs', () => {
    for (const id of ['2026-w01-01', '2026-w01-99', '2026-w53-slot-1', '2026-w12-special']) {
      assert.equal(isValidIssueId(id), true, `expected ${id} to be valid`);
    }
  });

  it('rejects path traversal, separators, dots, and malformed IDs', () => {
    for (const id of [
      '../../canary-traversal',
      '../escape',
      '2026/w01-01',
      '2026\\w01-01',
      '2026..w01-01',
      '.hidden',
      '-leading-hyphen',
      'trailing-hyphen-',
      '2026-w01-01.webp',
      '2026 w01 01',
      'UPPERCASE-ID',
      '',
      'a'.repeat(65),
    ]) {
      assert.equal(isValidIssueId(id), false, `expected ${id} to be rejected`);
    }
  });
});

describe('validateBlurDataUrl', () => {
  it('accepts valid base64 JPEG data URIs within length bounds', () => {
    assert.equal(validateBlurDataUrl('data:image/jpeg;base64,AA==').ok, true);
    assert.equal(
      validateBlurDataUrl(`data:image/jpeg;base64,${'A'.repeat(500)}`).ok,
      true,
    );
  });

  it('rejects external URLs, non-JPEG data URIs, invalid base64, and oversized payloads', () => {
    const invalidCases = [
      'https://example.invalid/marker.png',
      'http://example.invalid/marker.png',
      'data:image/png;base64,iVBORw0KGgo=',
      'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      'data:image/webp;base64,UklGRg==',
      'data:image/jpeg;base64,',
      'data:image/jpeg;base64,not valid base64!',
      '',
      `data:image/jpeg;base64,${'A'.repeat(MAX_BLUR_DATA_URL_LENGTH)}`,
    ];
    for (const value of invalidCases) {
      assert.equal(validateBlurDataUrl(value).ok, false, `expected ${value.slice(0, 48)} to be rejected`);
    }
  });
});

describe('validateIssueDateRange', () => {
  it('accepts valid dates with optional endDate on or after date within span limit', () => {
    assert.equal(isValidIsoDate('2026-01-01'), true);
    assert.equal(isValidIsoDate('2024-02-29'), true);
    assert.equal(validateIssueDateRange('2026-01-01', undefined).ok, true);
    assert.equal(validateIssueDateRange('2026-01-01', '2026-01-01').ok, true);
    assert.equal(validateIssueDateRange('2026-01-01', '2026-12-31').ok, true);
    assert.equal(validateIssueDateRange('2026-12-01', '2027-01-15').ok, true);
  });

  it('rejects malformed, nonexistent, reversed, and overlong date ranges', () => {
    for (const badDate of ['2026-02-30', '2026-13-01', '2026-1-1', '20260101', '', 20260101, null]) {
      assert.equal(isValidIsoDate(badDate), false, `expected ${String(badDate)} to be rejected`);
      assert.equal(validateIssueDateRange(badDate, undefined).ok, false);
    }
    for (const badEnd of ['2026-02-30', '2026-1-1', '', null]) {
      assert.equal(validateIssueDateRange('2026-01-01', badEnd).ok, false, `expected endDate ${String(badEnd)} to be rejected`);
    }
    assert.equal(validateIssueDateRange('2026-03-10', '2026-03-09').ok, false);
    assert.equal(validateIssueDateRange('2026-01-01', '2027-01-02').ok, false);
  });
});

describe('validateImageSrc', () => {
  it('accepts a canonical .webp file inside public/images/<year>/', () => {
    withTempDir((dir) => {
      createMinimalFixture(dir);
      const res = validateImageSrc(dir, 2026, '/images/2026/2026-w01-01.webp');
      assert.equal(res.ok, true);
      if (res.ok) {
        assert.equal(res.relPath, 'images/2026/2026-w01-01.webp');
      }
    });
  });

  it('rejects path traversal, non-WebP files, wrong year, backslashes, directories, and escaping symlinks', () => {
    withTempDir((dir) => {
      createMinimalFixture(dir);
      mkdirSync(join(dir, 'public', 'images', '2026', 'dir.webp'), { recursive: true });
      writeFileSync(join(dir, 'public', 'images', '2026', 'not-webp.png'), 'png');
      writeFileSync(join(dir, 'outside-secret.webp'), 'secret');
      symlinkSync(
        join(dir, 'outside-secret.webp'),
        join(dir, 'public', 'images', '2026', 'symlink-escape.webp'),
      );

      const invalidSrcs = [
        '/images/../../package.json',
        '/images/../og-image.png',
        '/images/2026/../../../package.json',
        '/images/2026/../2026/2026-w01-01.webp',
        '/images/2026/./2026-w01-01.webp',
        '/images/2026//2026-w01-01.webp',
        '/images/2025/2026-w01-01.webp',
        '/images/2026/not-webp.png',
        '/images/2026\\..\\og-image.png',
        '/images/2026/C:/2026-w01-01.webp',
        '/images/2026/dir.webp',
        '/images/2026/symlink-escape.webp',
        '/images/2026/missing.webp',
        'images/2026/2026-w01-01.webp',
      ];

      for (const src of invalidSrcs) {
        const res = validateImageSrc(dir, 2026, src);
        assert.equal(res.ok, false, `expected ${src} to be rejected`);
      }
    });
  });
});

describe('resolveSafeImageOutputPath', () => {
  it('returns canonical path inside imagesDir for valid issue IDs', () => {
    withTempDir((dir) => {
      const imagesDir = join(dir, 'public', 'images', '2026');
      mkdirSync(imagesDir, { recursive: true });
      const out = resolveSafeImageOutputPath(imagesDir, '2026-w01-01');
      assert.equal(out, resolve(imagesDir, '2026-w01-01.webp'));
    });
  });

  it('throws and refuses to resolve paths outside imagesDir for traversal issue IDs', () => {
    withTempDir((dir) => {
      const imagesDir = join(dir, 'public', 'images', '2026');
      mkdirSync(imagesDir, { recursive: true });
      for (const badId of ['../../canary-traversal', '../outside', 'nested/id', 'a\\b', '..']) {
        assert.throws(() => resolveSafeImageOutputPath(imagesDir, badId));
      }
    });
  });

  it('throws if an existing target path is a symlink escaping imagesDir', () => {
    withTempDir((dir) => {
      const imagesDir = join(dir, 'public', 'images', '2026');
      mkdirSync(imagesDir, { recursive: true });
      const outside = join(dir, 'outside.webp');
      writeFileSync(outside, 'outside');
      symlinkSync(outside, join(imagesDir, '2026-w01-99.webp'));
      assert.throws(() => resolveSafeImageOutputPath(imagesDir, '2026-w01-99'));
    });
  });
});

describe('verifyData integration', () => {
  it('passes on a valid fixture', () => {
    withTempDir((dir) => {
      createMinimalFixture(dir);
      const res = verifyData(dir);
      assert.deepEqual(res.errors, []);
    });
  });

  it('rejects image.src path traversal (/images/../../package.json and /images/../og-image.png)', () => {
    for (const badSrc of ['/images/../../package.json', '/images/../og-image.png']) {
      withTempDir((dir) => {
        createMinimalFixture(dir);
        appendIssueToFixture(dir, {
          id: '2026-w01-99',
          priority: 'sub',
          category: 'world',
          region: 'Global',
          date: '2026-01-02',
          headline: 'Traversal image test',
          summary: 'Testing image.src traversal.',
          image: {
            src: badSrc,
            blurDataUrl: 'data:image/jpeg;base64,AA==',
            alt: 'Alt',
            caption: 'Caption',
            credit: 'Credit',
            license: 'CC BY-SA 4.0',
            sourceUrl: 'https://commons.wikimedia.org/wiki/File:Test.jpg',
          },
          sources: [{ publisher: 'Reuters', title: 'Test', url: 'https://www.reuters.com/test' }],
        });
        const res = verifyData(dir);
        assert.ok(res.errors.length > 0, `expected failure for ${badSrc}`);
        assert.ok(res.errors.some((e) => e.includes('invalid image.src')));
      });
    }
  });

  it('rejects issue.id path traversal (../../canary-traversal)', () => {
    withTempDir((dir) => {
      createMinimalFixture(dir);
      appendIssueToFixture(dir, {
        id: '../../canary-traversal',
        priority: 'sub',
        category: 'world',
        region: 'Global',
        date: '2026-01-02',
        headline: 'Traversal id test',
        summary: 'Testing issue.id traversal.',
        sources: [{ publisher: 'Reuters', title: 'Test', url: 'https://www.reuters.com/test' }],
      });
      const res = verifyData(dir);
      assert.ok(res.errors.length > 0);
      assert.ok(res.errors.some((e) => e.includes('invalid issue id format')));
    });
  });

  it('rejects external and non-JPEG blurDataUrl values', () => {
    for (const badBlur of ['https://example.invalid/marker.png', 'data:image/png;base64,AA==']) {
      withTempDir((dir) => {
        createMinimalFixture(dir);
        writeFileSync(join(dir, 'public', 'images', '2026', '2026-w01-98.webp'), 'RIFF-unique-webp-bytes');
        appendIssueToFixture(dir, {
          id: '2026-w01-98',
          priority: 'sub',
          category: 'world',
          region: 'Global',
          date: '2026-01-02',
          headline: 'Bad blurDataUrl test',
          summary: 'Testing blurDataUrl validation.',
          image: {
            src: '/images/2026/2026-w01-98.webp',
            blurDataUrl: badBlur,
            alt: 'Alt',
            caption: 'Caption',
            credit: 'Credit',
            license: 'CC BY-SA 4.0',
            sourceUrl: 'https://commons.wikimedia.org/wiki/File:Test2.jpg',
          },
          sources: [{ publisher: 'Reuters', title: 'Test', url: 'https://www.reuters.com/test' }],
        });
        const res = verifyData(dir);
        assert.ok(res.errors.length > 0, `expected failure for ${badBlur}`);
        assert.ok(res.errors.some((e) => e.includes('invalid image.blurDataUrl')));
      });
    }
  });

  it('rejects invalid date/endDate ranges and issue.date year mismatches', () => {
    const cases: Array<{ date: string; endDate?: string; expect: string }> = [
      { date: '2026-03-10', endDate: '2026-03-09', expect: 'earlier than date' },
      { date: '2026-02-30', expect: 'invalid date/endDate' },
      { date: '2026-01-05', endDate: '2026-13-01', expect: 'invalid date/endDate' },
      { date: '2025-12-31', expect: 'issue.date year mismatch' },
    ];
    for (const c of cases) {
      withTempDir((dir) => {
        createMinimalFixture(dir);
        appendIssueToFixture(dir, {
          id: '2026-w01-97',
          priority: 'sub',
          category: 'world',
          lang: 'en',
          region: 'Global',
          date: c.date,
          ...(c.endDate ? { endDate: c.endDate } : {}),
          headline: 'Date range validation test',
          summary: 'Testing date range validation.',
          sources: [{ publisher: 'Reuters', title: 'Test', url: 'https://www.reuters.com/test' }],
        });
        const res = verifyData(dir);
        assert.ok(
          res.errors.some((e) => e.includes(c.expect)),
          `expected error containing "${c.expect}" for ${c.date}..${c.endDate ?? ''}, got: ${res.errors.join(' | ')}`,
        );
      });
    }
  });

  it('CLI exits non-zero with verify-data FAILED on isolated repo copy with traversal', () => {
    withTempDir((dir) => {
      createMinimalFixture(dir);
      cpSync(join(REPO_ROOT, 'scripts'), join(dir, 'scripts'), { recursive: true });
      cpSync(join(REPO_ROOT, 'src', 'lib'), join(dir, 'src', 'lib'), { recursive: true });
      cpSync(join(REPO_ROOT, 'src', 'types'), join(dir, 'src', 'types'), { recursive: true });
      appendIssueToFixture(dir, {
        id: '../../canary-traversal',
        priority: 'sub',
        category: 'world',
        lang: 'en',
        region: 'Global',
        date: '2026-01-02',
        headline: 'CLI traversal test',
        summary: 'Testing CLI exit code.',
        sources: [{ publisher: 'Reuters', title: 'Test', url: 'https://www.reuters.com/test' }],
      });

      const tsxCli = join(REPO_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
      const childEnv = { ...process.env };
      delete childEnv.TSX_TSCONFIG_PATH;
      let failed = false;
      try {
        execFileSync(process.execPath, [tsxCli, join(dir, 'scripts', 'verify-data.ts')], {
          cwd: dir,
          env: childEnv,
          encoding: 'utf8',
          stdio: 'pipe',
        });
      } catch (err: unknown) {
        failed = true;
        const e = err as { status?: number; stderr?: string };
        assert.notEqual(e.status, 0);
        assert.match(e.stderr ?? '', /verify-data FAILED/);
      }
      assert.equal(failed, true);
    });
  });
});
