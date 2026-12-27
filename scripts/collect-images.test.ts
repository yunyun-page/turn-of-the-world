import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import type { IssueItem, WeekEntry } from '../src/types/chronicle';
import {
  ALLOWED_IMAGE_HOSTS,
  collectImages,
  createCollectorContext,
  extractKeywordPhrases,
  fetchRetry,
  HostPacer,
  isAllowedHttpsUrl,
  MAX_REDIRECT_HOPS,
  parseCliArgs,
  readResponseBytesWithLimit,
  searchCommons,
  searchNasa,
  searchWikipedia,
  SourceUrlRegistry,
  upgradeHttp,
} from './collect-images';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Creates a valid noisy PNG > 10,000 bytes so it passes MIN_DOWNLOAD_BYTES and sharp decoding. */
let cachedTestPng: Buffer | null = null;
async function getTestPng(): Promise<Buffer> {
  if (cachedTestPng) return cachedTestPng;
  const width = 128;
  const height = 128;
  const raw = Buffer.alloc(width * height * 3);
  for (let i = 0; i < raw.length; i += 1) {
    raw[i] = (i * 73 + (i >> 3) * 19) & 0xff;
  }
  cachedTestPng = await sharp(raw, { raw: { width, height, channels: 3 } })
    .png({ compressionLevel: 0 })
    .toBuffer();
  assert.ok(cachedTestPng.length >= 10_000, `expected test PNG >= 10KB, got ${cachedTestPng.length}`);
  return cachedTestPng;
}

function makeIssue(id: string, headline: string, category: IssueItem['category'] = 'world'): IssueItem {
  return {
    id,
    priority: 'lead',
    category,
    region: 'Global',
    date: '2026-01-01',
    headline,
    summary: `${headline} summary details.`,
    sources: [{ publisher: 'Test', title: headline, url: 'https://example.com/news' }],
  };
}

describe('CLI parsing and URL allowlist', () => {
  it('parses CLI flags including --concurrency without confusing values for year', () => {
    assert.deepEqual(parseCliArgs([]), {
      year: 2026,
      force: false,
      weekFrom: 1,
      weekTo: Number.MAX_SAFE_INTEGER,
      concurrency: 4,
    });
    assert.deepEqual(parseCliArgs(['--concurrency', '6', '--weeks', '2-8', '--force']), {
      year: 2026,
      force: true,
      weekFrom: 2,
      weekTo: 8,
      concurrency: 6,
    });
    assert.deepEqual(parseCliArgs(['2025', '--weeks=1-14', '--concurrency=8']), {
      year: 2025,
      force: false,
      weekFrom: 1,
      weekTo: 14,
      concurrency: 8,
    });
    assert.deepEqual(parseCliArgs(['--weeks', '7']), {
      year: 2026,
      force: false,
      weekFrom: 7,
      weekTo: 7,
      concurrency: 4,
    });
    assert.throws(() => parseCliArgs(['--concurrency', '0']), /Invalid --concurrency/);
    assert.throws(() => parseCliArgs(['1999']), /Invalid year/);
  });

  it('allows only HTTPS URLs on allowlisted hosts including images-api.nasa.gov', () => {
    assert.ok(ALLOWED_IMAGE_HOSTS.has('images-api.nasa.gov'));
    assert.ok(ALLOWED_IMAGE_HOSTS.has('thumb.wikimedia.org'));
    assert.equal(isAllowedHttpsUrl('https://images-api.nasa.gov/search?q=mars'), true);
    assert.equal(isAllowedHttpsUrl('https://upload.wikimedia.org/wikipedia/commons/a.jpg'), true);
    assert.equal(isAllowedHttpsUrl('https://thumb.wikimedia.org/a.jpg'), true);
    assert.equal(isAllowedHttpsUrl('http://upload.wikimedia.org/wikipedia/commons/a.jpg'), false);
    assert.equal(isAllowedHttpsUrl('https://127.0.0.1/secret'), false);
    assert.equal(isAllowedHttpsUrl('http://127.0.0.1:8080/canary'), false);
    assert.equal(isAllowedHttpsUrl('https://evil.example/image.jpg'), false);
    assert.equal(isAllowedHttpsUrl('not-a-url'), false);

    assert.equal(
      upgradeHttp('http://images-assets.nasa.gov/image/a/a.jpg'),
      'https://images-assets.nasa.gov/image/a/a.jpg',
    );
    assert.equal(upgradeHttp('http://127.0.0.1/canary'), 'http://127.0.0.1/canary');
  });
});

describe('SSRF, manual redirect validation, and streaming size limit', () => {
  it('blocks non-HTTPS and non-allowlisted URLs in fetchRetry without invoking fetch', async () => {
    let fetchCalls = 0;
    const ctx = createCollectorContext({
      pacer: new HostPacer({ minIntervalsMs: {} }),
      fetchFn: async () => {
        fetchCalls += 1;
        return new Response('ok');
      },
    });

    await assert.rejects(() => fetchRetry('http://upload.wikimedia.org/a.jpg', ctx), /disallowed URL/);
    await assert.rejects(() => fetchRetry('https://127.0.0.1/internal', ctx), /disallowed URL/);
    await assert.rejects(() => fetchRetry('https://evil.example/x', ctx), /disallowed URL/);
    assert.equal(fetchCalls, 0);
  });

  it('prevents loopback canary hits from disallowed searchNasa item.href and 302 redirects', async () => {
    const hits: string[] = [];
    const server = createServer((req, res) => {
      hits.push(req.url ?? '');
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(['https://images-assets.nasa.gov/image/canary/canary.jpg']));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const port = addr.port;

    try {
      const ctx = createCollectorContext({
        pacer: new HostPacer({ minIntervalsMs: {} }),
        retryBaseMs: 1,
        post429SleepMs: 1,
        warn: () => {},
        fetchFn: async (input, init) => {
          const url = String(input);
          assert.equal(init?.redirect, 'manual', 'fetchRetry must pass redirect: manual');

          if (url.startsWith('https://images-api.nasa.gov/search')) {
            return new Response(
              JSON.stringify({
                collection: {
                  items: [
                    {
                      href: `http://127.0.0.1:${port}/nasa-collection-canary`,
                      data: [{ nasa_id: 'BAD1', title: 'Canary Mars' }],
                    },
                    {
                      href: 'https://images-assets.nasa.gov/image/GOOD1/collection.json',
                      data: [{ nasa_id: 'GOOD1', title: 'Valid Mars Rover' }],
                    },
                  ],
                },
              }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          }

          if (url === 'https://images-assets.nasa.gov/image/GOOD1/collection.json') {
            return new Response(
              JSON.stringify(['http://images-assets.nasa.gov/image/GOOD1/GOOD1~orig.jpg']),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          }

          if (url === 'https://upload.wikimedia.org/redirect-to-loopback') {
            return new Response(null, {
              status: 302,
              headers: { Location: `http://127.0.0.1:${port}/redirect-canary` },
            });
          }

          throw new Error(`unexpected fetch to ${url}`);
        },
      });

      // 1. searchNasa skips disallowed loopback item.href cleanly and falls through to GOOD1
      const nasaResult = await searchNasa('Mars', ctx);
      assert.ok(nasaResult);
      assert.equal(nasaResult.sourceUrl, 'https://images.nasa.gov/details/GOOD1');
      assert.equal(nasaResult.thumbUrl, 'https://images-assets.nasa.gov/image/GOOD1/GOOD1~orig.jpg');

      // 2. fetchRetry rejects 302 redirect to loopback
      await assert.rejects(
        () => fetchRetry('https://upload.wikimedia.org/redirect-to-loopback', ctx),
        /disallowed redirect target/,
      );

      // Core proof verification: 0 hits on /nasa-collection-canary and /redirect-canary
      assert.deepEqual(hits, []);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('returns null when NASA search or collection JSON is malformed', async () => {
    const baseOptions = {
      pacer: new HostPacer({ minIntervalsMs: {} }),
      retryBaseMs: 1,
      post429SleepMs: 1,
      warn: () => {},
    };

    const badSearch = createCollectorContext({
      ...baseOptions,
      fetchFn: async () => new Response('not json', { status: 200 }),
    });
    assert.equal(await searchNasa('Mars', badSearch), null);

    const badCollection = createCollectorContext({
      ...baseOptions,
      fetchFn: async (input) => {
        const url = String(input);
        if (url.startsWith('https://images-api.nasa.gov/search')) {
          return new Response(
            JSON.stringify({
              collection: {
                items: [
                  {
                    href: 'https://images-assets.nasa.gov/image/X/collection.json',
                    data: [{ nasa_id: 'X', title: 'X' }],
                  },
                ],
              },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        if (url === 'https://images-assets.nasa.gov/image/X/collection.json') {
          return new Response('not json', { status: 200 });
        }
        throw new Error(`unexpected fetch to ${url}`);
      },
    });
    assert.equal(await searchNasa('Mars', badCollection), null);
  });

  it('follows allowlisted relative/absolute redirects, enforces hop limit, and preserves 429/5xx retries across hops', async () => {
    const visited: string[] = [];
    let hop2Attempts = 0;

    const ctx = createCollectorContext({
      pacer: new HostPacer({ minIntervalsMs: {} }),
      sleep: async () => {},
      retryBaseMs: 1,
      post429SleepMs: 1,
      warn: () => {},
      fetchFn: async (input) => {
        const url = String(input);
        visited.push(url);
        if (url === 'https://upload.wikimedia.org/start') {
          return new Response(null, { status: 301, headers: { Location: '/relative-hop' } });
        }
        if (url === 'https://upload.wikimedia.org/relative-hop') {
          return new Response(null, { status: 307, headers: { Location: 'https://thumb.wikimedia.org/final' } });
        }
        if (url === 'https://thumb.wikimedia.org/final') {
          hop2Attempts += 1;
          if (hop2Attempts === 1) return new Response('busy', { status: 503 });
          if (hop2Attempts === 2) return new Response('rate limited', { status: 429 });
          return new Response('image-data', { status: 200 });
        }
        if (url === 'https://upload.wikimedia.org/no-location') {
          return new Response(null, { status: 302 });
        }
        if (url.startsWith('https://upload.wikimedia.org/loop/')) {
          const n = Number(url.split('/').pop());
          return new Response(null, { status: 302, headers: { Location: `/loop/${n + 1}` } });
        }
        return new Response('not found', { status: 404 });
      },
    });

    const res = await fetchRetry('https://upload.wikimedia.org/start', ctx);
    assert.equal(res.status, 200);
    assert.equal(await res.text(), 'image-data');
    assert.equal(hop2Attempts, 3);
    assert.deepEqual(visited, [
      'https://upload.wikimedia.org/start',
      'https://upload.wikimedia.org/relative-hop',
      'https://thumb.wikimedia.org/final',
      'https://thumb.wikimedia.org/final',
      'https://thumb.wikimedia.org/final',
    ]);

    await assert.rejects(
      () => fetchRetry('https://upload.wikimedia.org/no-location', ctx),
      /missing Location header/,
    );

    await assert.rejects(
      () => fetchRetry('https://upload.wikimedia.org/loop/0', ctx),
      new RegExp(`too many redirects \\(>${MAX_REDIRECT_HOPS}\\)`),
    );
  });

  it('enforces MAX_DOWNLOAD_BYTES via Content-Length and cancels oversized streams mid-flight', async () => {
    // 1. Early rejection via Content-Length without reading stream
    let streamReadStarted = false;
    const oversizedHeaderRes = new Response(
      new ReadableStream({
        pull() {
          streamReadStarted = true;
        },
      }),
      { headers: { 'content-length': '1024' } },
    );
    await assert.rejects(() => readResponseBytesWithLimit(oversizedHeaderRes, 512), /too large/);
    assert.equal(streamReadStarted, false);

    // 2. Streaming rejection without Content-Length cancels stream early
    let chunksProduced = 0;
    let cancelled = false;
    const streamedRes = new Response(
      new ReadableStream<Uint8Array>({
        pull(controller) {
          chunksProduced += 1;
          if (chunksProduced > 100) {
            controller.close();
            return;
          }
          controller.enqueue(new Uint8Array(256));
        },
        cancel() {
          cancelled = true;
        },
      }),
    );

    await assert.rejects(() => readResponseBytesWithLimit(streamedRes, 600), /too large/);
    assert.equal(cancelled, true);
    assert.ok(chunksProduced <= 4, `expected stream to stop early, produced ${chunksProduced} chunks`);

    // 3. Valid stream within limit succeeds
    const validRes = new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array([1, 2, 3]));
          controller.enqueue(new Uint8Array([4, 5]));
          controller.close();
        },
      }),
    );
    const buf = await readResponseBytesWithLimit(validRes, 10);
    assert.deepEqual([...buf], [1, 2, 3, 4, 5]);
  });
});

describe('Concurrency, in-flight promise caches, atomic reservation, and throttling', () => {
  it('shares a single network request for concurrent cache misses, adds 0ms sleep on hits, and evicts transient errors', async () => {
    let wikiCalls = 0;
    let flakyWikiCalls = 0;
    let commonsCalls = 0;
    let flakyCommonsCalls = 0;
    let sleepCalls = 0;

    const ctx = createCollectorContext({
      pacer: new HostPacer({ minIntervalsMs: {} }),
      sleep: async () => {
        sleepCalls += 1;
      },
      retryBaseMs: 1,
      post429SleepMs: 1,
      cirrusBackoffBaseMs: 1,
      warn: () => {},
      fetchFn: async (input) => {
        const url = String(input);
        if (url.includes('en.wikipedia.org/api/rest_v1/page/summary/Shared_Topic')) {
          wikiCalls += 1;
          await new Promise((r) => setTimeout(r, 15));
          return new Response(JSON.stringify({ type: 'standard' }), { status: 200 });
        }
        if (url.includes('en.wikipedia.org/api/rest_v1/page/summary/Flaky_Topic')) {
          flakyWikiCalls += 1;
          if (flakyWikiCalls <= 6) {
            return new Response('error', { status: 503 });
          }
          return new Response(JSON.stringify({ type: 'standard' }), { status: 200 });
        }
        if (url.includes('commons.wikimedia.org') && url.includes('Shared+Commons')) {
          commonsCalls += 1;
          await new Promise((r) => setTimeout(r, 15));
          return new Response(JSON.stringify({ query: { pages: [] } }), { status: 200 });
        }
        if (url.includes('commons.wikimedia.org') && url.includes('Flaky+Commons')) {
          flakyCommonsCalls += 1;
          if (flakyCommonsCalls <= 7) {
            return new Response(JSON.stringify({ error: { code: 'cirrussearch-too-busy-error' } }), { status: 200 });
          }
          return new Response(JSON.stringify({ query: { pages: [] } }), { status: 200 });
        }
        return new Response('not found', { status: 404 });
      },
    });

    // Concurrent calls for the same phrase share one in-flight request
    await Promise.all([
      searchWikipedia('Shared Topic', ctx),
      searchWikipedia('Shared Topic', ctx),
      searchWikipedia('Shared Topic', ctx),
    ]);
    assert.equal(wikiCalls, 1);

    // Subsequent cache hit adds 0ms sleep and 0 network calls
    const beforeHitSleep = sleepCalls;
    await searchWikipedia('Shared Topic', ctx);
    assert.equal(wikiCalls, 1);
    assert.equal(sleepCalls, beforeHitSleep);

    await Promise.all([
      searchCommons('Shared Commons', ctx),
      searchCommons('Shared Commons', ctx),
    ]);
    assert.equal(commonsCalls, 1);

    // Transient errors are evicted so a subsequent call retries
    const firstFlakyWiki = await searchWikipedia('Flaky Topic', ctx);
    assert.equal(firstFlakyWiki, null);
    assert.equal(ctx.wikipediaCache.has('Flaky Topic'), false);

    const firstFlakyCommons = await searchCommons('Flaky Commons', ctx);
    assert.deepEqual(firstFlakyCommons, []);
    assert.equal(ctx.commonsCache.has('Flaky Commons'), false);
    const secondFlakyCommons = await searchCommons('Flaky Commons', ctx);
    assert.deepEqual(secondFlakyCommons, []);
    assert.equal(ctx.commonsCache.has('Flaky Commons'), true);
  });

  it('prevents duplicate sourceUrl attachment under concurrency and releases reservation on download failure', async () => {
    const png = await getTestPng();
    const tmpDir = mkdtempSync(join(tmpdir(), 'totw-reserve-'));
    const weeksPath = join(tmpDir, 'weeks.json');
    const imagesDir = join(tmpDir, 'images');

    try {
      // Scenario A: two workers compete for the same two Commons candidates
      const sharedUrl1 = 'https://commons.wikimedia.org/wiki/File:Shared1.jpg';
      const sharedUrl2 = 'https://commons.wikimedia.org/wiki/File:Shared2.jpg';

      const weeksA: WeekEntry[] = [
        {
          week: 1,
          code: 'W01',
          month: 1,
          dateRange: '2026.01.01 – 01.04',
          issues: [
            makeIssue('2026-w01-01', 'Alpha Summit opens in Geneva'),
            makeIssue('2026-w01-02', 'Alpha Summit concludes in Geneva'),
          ],
        },
      ];

      const ctxA = createCollectorContext({
        pacer: new HostPacer({ minIntervalsMs: {} }),
        fetchFn: async (input) => {
          const url = String(input);
          if (url.includes('en.wikipedia.org')) return new Response('not found', { status: 404 });
          if (url.includes('commons.wikimedia.org')) {
            return new Response(
              JSON.stringify({
                query: {
                  pages: [
                    {
                      imageinfo: [
                        {
                          thumburl: 'https://upload.wikimedia.org/shared1.png',
                          descriptionurl: sharedUrl1,
                          width: 1600,
                          extmetadata: {
                            LicenseShortName: { value: 'CC BY-SA 4.0' },
                            Artist: { value: 'Alice' },
                            ImageDescription: { value: 'Alpha Summit hall in Geneva' },
                          },
                        },
                      ],
                    },
                    {
                      imageinfo: [
                        {
                          thumburl: 'https://upload.wikimedia.org/shared2.png',
                          descriptionurl: sharedUrl2,
                          width: 1500,
                          extmetadata: {
                            LicenseShortName: { value: 'CC BY-SA 4.0' },
                            Artist: { value: 'Bob' },
                            ImageDescription: { value: 'Alpha Summit delegates in Geneva' },
                          },
                        },
                      ],
                    },
                  ],
                },
              }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          }
          if (url.startsWith('https://upload.wikimedia.org/shared')) {
            await new Promise((r) => setTimeout(r, 20));
            return new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
          }
          return new Response('not found', { status: 404 });
        },
      });

      const resA = await collectImages({
        weeks: weeksA,
        weeksPath,
        imagesDir,
        year: 2026,
        concurrency: 2,
        sharp,
        ctx: ctxA,
        log: () => {},
      });
      assert.equal(resA.attached, 2);
      const urlA1 = weeksA[0].issues[0].image?.sourceUrl;
      const urlA2 = weeksA[0].issues[1].image?.sourceUrl;
      assert.ok(urlA1 && urlA2);
      assert.notEqual(urlA1, urlA2, 'concurrent workers must never attach the same sourceUrl');

      // Scenario B: first download fails -> reservation is released so second issue can attach it
      let downloadAttempts = 0;
      const weeksB: WeekEntry[] = [
        {
          week: 1,
          code: 'W01',
          month: 1,
          dateRange: '2026.01.01 – 01.04',
          issues: [
            makeIssue('2026-w01-03', 'Beta Conference opens in Paris'),
            makeIssue('2026-w01-04', 'Beta Conference wraps in Paris'),
          ],
        },
      ];
      const singleUrl = 'https://commons.wikimedia.org/wiki/File:OnlyOne.jpg';
      const ctxB = createCollectorContext({
        pacer: new HostPacer({ minIntervalsMs: {} }),
        retryBaseMs: 1,
        fetchFn: async (input) => {
          const url = String(input);
          if (url.includes('en.wikipedia.org')) return new Response('not found', { status: 404 });
          if (url.includes('commons.wikimedia.org')) {
            return new Response(
              JSON.stringify({
                query: {
                  pages: [
                    {
                      imageinfo: [
                        {
                          thumburl: 'https://upload.wikimedia.org/onlyone.png',
                          descriptionurl: singleUrl,
                          width: 1600,
                          extmetadata: {
                            LicenseShortName: { value: 'CC BY 4.0' },
                            Artist: { value: 'Carol' },
                            ImageDescription: { value: 'Beta Conference venue in Paris' },
                          },
                        },
                      ],
                    },
                  ],
                },
              }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          }
          if (url === 'https://upload.wikimedia.org/onlyone.png') {
            downloadAttempts += 1;
            if (downloadAttempts === 1) {
              return new Response('not found', { status: 404 });
            }
            return new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
          }
          return new Response('not found', { status: 404 });
        },
      });

      const resB = await collectImages({
        weeks: weeksB,
        weeksPath,
        imagesDir,
        year: 2026,
        concurrency: 1,
        sharp,
        ctx: ctxB,
        log: () => {},
      });
      assert.equal(resB.attached, 1);
      assert.equal(weeksB[0].issues[0].image, undefined);
      assert.equal(weeksB[0].issues[1].image?.sourceUrl, singleUrl);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('pauses queued requests to a throttled host on 429 and cirrussearch-too-busy while other hosts continue', async () => {
    const events: Array<{ host: string; ts: number }> = [];
    const start = Date.now();
    let commonsHitCount = 0;

    const pacer = new HostPacer({ minIntervalsMs: { 'commons.wikimedia.org': 5, 'en.wikipedia.org': 5 } });
    const ctx = createCollectorContext({
      pacer,
      retryBaseMs: 120,
      maxRetryBackoffMs: 120,
      cirrusBackoffBaseMs: 120,
      warn: () => {},
      fetchFn: async (input) => {
        const u = new URL(String(input));
        events.push({ host: u.hostname, ts: Date.now() - start });
        if (u.hostname === 'commons.wikimedia.org') {
          commonsHitCount += 1;
          if (commonsHitCount === 1) {
            return new Response('rate limit', { status: 429 });
          }
          return new Response(JSON.stringify({ query: { pages: [] } }), { status: 200 });
        }
        return new Response(JSON.stringify({ type: 'standard' }), { status: 200 });
      },
    });

    // Launch first Commons request (triggers 429 -> 120ms pause), then queued Commons + Wikipedia requests
    const p1 = fetchRetry('https://commons.wikimedia.org/w/api.php?a=1', ctx);
    await new Promise((r) => setTimeout(r, 20));
    const wikiStart = Date.now();
    const p2 = fetchRetry('https://commons.wikimedia.org/w/api.php?a=2', ctx);
    const pWiki = fetchRetry('https://en.wikipedia.org/api/rest_v1/page/summary/Mars', ctx);

    await pWiki;
    const wikiElapsed = Date.now() - wikiStart;
    await Promise.all([p1, p2]);

    // Wikipedia completed immediately without waiting for Commons' 120ms 429 pause
    assert.ok(wikiElapsed < 80, `expected en.wikipedia.org not blocked by commons 429, took ${wikiElapsed}ms`);
    const commonsTimestamps = events.filter((e) => e.host === 'commons.wikimedia.org').map((e) => e.ts);
    assert.ok(commonsTimestamps.length >= 3);
    assert.ok(
      commonsTimestamps[1] - commonsTimestamps[0] >= 100,
      `expected queued commons request to wait for 429 pause, gap=${commonsTimestamps[1] - commonsTimestamps[0]}ms`,
    );

    // Now test cirrussearch-too-busy-error host pause coordination
    const cirrusEvents: Array<{ host: string; ts: number }> = [];
    const cirrusStart = Date.now();
    let cirrusHits = 0;
    const ctxCirrus = createCollectorContext({
      pacer: new HostPacer({ minIntervalsMs: { 'commons.wikimedia.org': 5, 'en.wikipedia.org': 5 } }),
      cirrusBackoffBaseMs: 120,
      warn: () => {},
      fetchFn: async (input) => {
        const u = new URL(String(input));
        cirrusEvents.push({ host: u.hostname, ts: Date.now() - cirrusStart });
        if (u.hostname === 'commons.wikimedia.org') {
          cirrusHits += 1;
          if (cirrusHits === 1) {
            return new Response(JSON.stringify({ error: { code: 'cirrussearch-too-busy-error' } }), { status: 200 });
          }
          return new Response(JSON.stringify({ query: { pages: [] } }), { status: 200 });
        }
        return new Response(JSON.stringify({ type: 'standard' }), { status: 200 });
      },
    });

    const c1 = searchCommons('Cirrus One', ctxCirrus);
    await new Promise((r) => setTimeout(r, 20));
    const wikiStart2 = Date.now();
    const c2 = searchCommons('Cirrus Two', ctxCirrus);
    const w2 = searchWikipedia('Venus', ctxCirrus);
    await w2;
    const wikiElapsed2 = Date.now() - wikiStart2;
    await Promise.all([c1, c2]);

    assert.ok(wikiElapsed2 < 80, `expected en.wikipedia.org not blocked by cirrussearch pause, took ${wikiElapsed2}ms`);
    const cirrusCommonsTs = cirrusEvents.filter((e) => e.host === 'commons.wikimedia.org').map((e) => e.ts);
    assert.ok(cirrusCommonsTs.length >= 3);
    assert.ok(
      cirrusCommonsTs[1] - cirrusCommonsTs[0] >= 100,
      `expected queued commons search to wait for cirrussearch pause, gap=${cirrusCommonsTs[1] - cirrusCommonsTs[0]}ms`,
    );
  });
});

describe('non-slot issue benchmark and mid-flight interruption safety', () => {
  it('benchmarks all non-slot issues from 2026/weeks.json with 0ms cache-hit sleep and >=2x speedup', async () => {
    const png = await getTestPng();
    const rawWeeks = JSON.parse(
      readFileSync(join(root, 'src', 'data', '2026', 'weeks.json'), 'utf8'),
    ) as WeekEntry[];

    // Strip existing images to simulate a full collection run over all non-slot issues
    const weeks: WeekEntry[] = structuredClone(rawWeeks);
    let nonSlotCount = 0;
    const uniqueWikiPhrases = new Set<string>();
    let totalWikiLookups = 0;
    for (const w of weeks) {
      for (const issue of w.issues) {
        if (issue.id.includes('-slot-')) continue;
        nonSlotCount += 1;
        delete issue.image;
        const phrases = extractKeywordPhrases(issue.headline, issue.summary);
        for (const p of phrases.slice(0, 3)) {
          totalWikiLookups += 1;
          uniqueWikiPhrases.add(p);
        }
      }
    }
    assert.ok(nonSlotCount >= 205, `expected at least 205 non-slot issues, got ${nonSlotCount}`);

    const tmpDir = mkdtempSync(join(tmpdir(), 'totw-bench-'));
    const weeksPath = join(tmpDir, 'weeks.json');
    const imagesDir = join(tmpDir, 'images');

    try {
      // Scale factor 1/50th of real pacing (10ms wiki, 14ms commons, 10ms nasa, 4ms RTT = 200ms real RTT)
      // so the full non-slot benchmark runs in ~2-3s while faithfully reflecting mixed Wikipedia + Commons runs.
      const SCALE = 50;
      const wikiInterval = 500 / SCALE; // 10ms
      const commonsInterval = 700 / SCALE; // 14ms
      const nasaInterval = 500 / SCALE; // 10ms
      const networkRttMs = 200 / SCALE; // 4ms (200ms real HTTPS RTT)

      let wikiNetworkCalls = 0;
      let commonsNetworkCalls = 0;
      let downloadCalls = 0;
      let candidateCounter = 0;
      let wikiPhraseIndex = 0;

      const pacer = new HostPacer({
        minIntervalsMs: {
          'en.wikipedia.org': wikiInterval,
          'commons.wikimedia.org': commonsInterval,
          'images-api.nasa.gov': nasaInterval,
          'images-assets.nasa.gov': nasaInterval,
        },
      });

      const ctx = createCollectorContext({
        pacer,
        fetchFn: async (input) => {
          const url = String(input);
          await new Promise((r) => setTimeout(r, networkRttMs));

          if (url.includes('en.wikipedia.org/api/rest_v1/page/summary/')) {
            wikiNetworkCalls += 1;
            wikiPhraseIndex += 1;
            // ~50% of unique Wikipedia phrases resolve to a standard article with a File: image
            if (wikiPhraseIndex % 2 === 0) {
              return new Response(
                JSON.stringify({
                  type: 'standard',
                  originalimage: { title: `File:Wiki_${wikiPhraseIndex}.jpg` },
                }),
                { status: 200, headers: { 'content-type': 'application/json' } },
              );
            }
            return new Response('not found', { status: 404 });
          }

          if (url.includes('commons.wikimedia.org/w/api.php')) {
            commonsNetworkCalls += 1;
            // Wikipedia imageinfo lookup (action=query&titles=File:...)
            if (url.includes('titles=File')) {
              candidateCounter += 1;
              return new Response(
                JSON.stringify({
                  query: {
                    pages: [
                      {
                        imageinfo: [
                          {
                            thumburl: `https://upload.wikimedia.org/bench-${candidateCounter}.png`,
                            descriptionurl: `https://commons.wikimedia.org/wiki/File:Bench_${candidateCounter}.jpg`,
                            width: 1280,
                            extmetadata: {
                              LicenseShortName: { value: 'CC BY-SA 4.0' },
                              Artist: { value: 'Wiki Author' },
                              ImageDescription: { value: '한국어 캡션 통과' },
                            },
                          },
                        ],
                      },
                    ],
                  },
                }),
                { status: 200, headers: { 'content-type': 'application/json' } },
              );
            }
            // Commons generator=search lookup: return 20 unique candidates per phrase
            const pages = Array.from({ length: 20 }, () => {
              candidateCounter += 1;
              return {
                imageinfo: [
                  {
                    thumburl: `https://upload.wikimedia.org/bench-${candidateCounter}.png`,
                    descriptionurl: `https://commons.wikimedia.org/wiki/File:Bench_${candidateCounter}.jpg`,
                    width: 1600,
                    extmetadata: {
                      LicenseShortName: { value: 'CC BY-SA 4.0' },
                      Artist: { value: 'Commons Author' },
                      ImageDescription: { value: '한국어 캡션 통과' },
                    },
                  },
                ],
              };
            });
            return new Response(JSON.stringify({ query: { pages } }), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          }

          if (url.startsWith('https://upload.wikimedia.org/bench-')) {
            downloadCalls += 1;
            return new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
          }

          return new Response('not found', { status: 404 });
        },
      });

      const t0 = performance.now();
      const result = await collectImages({
        weeks,
        weeksPath,
        imagesDir,
        year: 2026,
        concurrency: 4,
        checkpointBatchSize: 10,
        sharp,
        ctx,
        log: () => {},
      });
      const concurrentMs = performance.now() - t0;

      // Serial baseline at identical 1/50th scale:
      // Unconditional sleeps on every issue (~2.2 wiki*10ms + 0.5 commons*14ms + write 10ms = 39ms/issue)
      // plus sequential network RTTs on uncached requests and downloads.
      const serialBaselineMs =
        nonSlotCount * (2 * wikiInterval + 0.5 * commonsInterval + wikiInterval) +
        (wikiNetworkCalls + commonsNetworkCalls + downloadCalls) * networkRttMs;
      const speedup = serialBaselineMs / concurrentMs;

      assert.equal(result.attempted, nonSlotCount);
      assert.ok(result.attached >= 200, `expected >=200 attached, got ${result.attached}`);
      assert.ok(
        wikiNetworkCalls < totalWikiLookups,
        `expected wiki cache to dedupe requests (${wikiNetworkCalls} < ${totalWikiLookups})`,
      );
      assert.ok(
        wikiNetworkCalls <= uniqueWikiPhrases.size,
        `wiki network calls (${wikiNetworkCalls}) must not exceed unique phrases (${uniqueWikiPhrases.size})`,
      );
      assert.ok(
        speedup >= 2,
        `expected >=2x speedup over serial baseline, got ${speedup.toFixed(2)}x (${concurrentMs.toFixed(0)}ms vs ${serialBaselineMs.toFixed(0)}ms baseline)`,
      );
      assert.ok(result.checkpointsWritten >= 20, `expected batched checkpoints, got ${result.checkpointsWritten}`);

      // Verify saved weeks.json has unique sourceUrls and zero orphaned .webp files (including 240w/640w variants)
      const savedWeeks = JSON.parse(readFileSync(weeksPath, 'utf8')) as WeekEntry[];
      const referencedFiles = new Set<string>();
      const seenSourceUrls = new Set<string>();
      for (const w of savedWeeks) {
        for (const issue of w.issues) {
          if (!issue.image) continue;
          const fileName = issue.image.src.split('/').pop()!;
          referencedFiles.add(fileName);
          referencedFiles.add(fileName.replace(/\.webp$/, '-240w.webp'));
          referencedFiles.add(fileName.replace(/\.webp$/, '-640w.webp'));
          assert.ok(existsSync(join(imagesDir, fileName)), `missing image file ${fileName}`);
          assert.equal(seenSourceUrls.has(issue.image.sourceUrl), false, `duplicate sourceUrl ${issue.image.sourceUrl}`);
          seenSourceUrls.add(issue.image.sourceUrl);
        }
      }
      const diskFiles = readdirSync(imagesDir).filter((f) => f.endsWith('.webp'));
      assert.equal(diskFiles.length, referencedFiles.size, 'zero orphaned .webp files on disk');
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('leaves a valid weeks.json with zero orphaned .webp files when interrupted mid-flight', async () => {
    const png = await getTestPng();
    const tmpDir = mkdtempSync(join(tmpdir(), 'totw-interrupt-'));
    const weeksPath = join(tmpDir, 'weeks.json');
    const imagesDir = join(tmpDir, 'images');

    try {
      const weeks: WeekEntry[] = [
        {
          week: 1,
          code: 'W01',
          month: 1,
          dateRange: '2026.01.01 – 01.04',
          issues: Array.from({ length: 12 }, (_, idx) =>
            makeIssue(`2026-w01-${String(idx + 1).padStart(2, '0')}`, `Topic${idx + 1} Summit opens`),
          ),
        },
      ];

      const abortController = new AbortController();
      let downloads = 0;

      const ctx = createCollectorContext({
        pacer: new HostPacer({ minIntervalsMs: {} }),
        fetchFn: async (input) => {
          const url = String(input);
          if (url.includes('en.wikipedia.org')) return new Response('not found', { status: 404 });
          if (url.includes('commons.wikimedia.org')) {
            const match = url.match(/Topic(\d+)/);
            const n = match?.[1] ?? '0';
            return new Response(
              JSON.stringify({
                query: {
                  pages: [
                    {
                      imageinfo: [
                        {
                          thumburl: `https://upload.wikimedia.org/int-${n}.png`,
                          descriptionurl: `https://commons.wikimedia.org/wiki/File:Int_${n}.jpg`,
                          width: 1600,
                          extmetadata: {
                            LicenseShortName: { value: 'CC BY 4.0' },
                            Artist: { value: 'Author' },
                            ImageDescription: { value: `Topic${n} Summit photo` },
                          },
                        },
                      ],
                    },
                  ],
                },
              }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          }
          if (url.startsWith('https://upload.wikimedia.org/int-')) {
            downloads += 1;
            await new Promise((r) => setTimeout(r, 15));
            if (downloads === 4) {
              abortController.abort();
            }
            return new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
          }
          return new Response('not found', { status: 404 });
        },
      });

      const result = await collectImages({
        weeks,
        weeksPath,
        imagesDir,
        year: 2026,
        concurrency: 4,
        checkpointBatchSize: 10,
        sharp,
        ctx,
        signal: abortController.signal,
        log: () => {},
      });

      assert.equal(result.aborted, true);
      assert.ok(result.attached < 12, 'interrupted run should stop before finishing all issues');

      const diskFiles = readdirSync(imagesDir).filter((f) => f.endsWith('.webp'));
      if (diskFiles.length > 0) {
        assert.ok(existsSync(weeksPath), 'weeks.json must be flushed when .webp files were written');
        const savedWeeks = JSON.parse(readFileSync(weeksPath, 'utf8')) as WeekEntry[];
        const referenced = new Set<string>();
        for (const w of savedWeeks) {
          for (const issue of w.issues) {
            if (issue.image) {
              const fileName = issue.image.src.split('/').pop()!;
              referenced.add(fileName);
              referenced.add(fileName.replace(/\.webp$/, '-240w.webp'));
              referenced.add(fileName.replace(/\.webp$/, '-640w.webp'));
            }
          }
        }
        assert.equal(diskFiles.length, referenced.size, 'every .webp file on disk must be referenced in weeks.json');
        for (const f of diskFiles) {
          assert.ok(referenced.has(f), `orphaned .webp file detected: ${f}`);
        }
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('SourceUrlRegistry', () => {
  it('atomically reserves and releases URLs', () => {
    const reg = new SourceUrlRegistry(['https://commons.wikimedia.org/wiki/File:Existing.jpg']);
    assert.equal(reg.tryReserve('https://commons.wikimedia.org/wiki/File:Existing.jpg'), false);
    assert.equal(reg.tryReserve('https://commons.wikimedia.org/wiki/File:New.jpg'), true);
    assert.equal(reg.tryReserve('https://commons.wikimedia.org/wiki/File:New.jpg'), false);
    reg.release('https://commons.wikimedia.org/wiki/File:New.jpg');
    assert.equal(reg.tryReserve('https://commons.wikimedia.org/wiki/File:New.jpg'), true);
  });
});
