/**
 * 빌드 산출물 검증 스크립트:
 * - 연도별 경량 nav 매니페스트(< 3 KB), 12개 월별 청크(< 40 KB), 경량 index 매니페스트 생성 확인
 * - 콜드 로드 시 전체 연도 weeks.json 단일 청크가 번들되지 않았는지 검증
 *
 * Usage: npm run verify-build
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IndexManifestItem, YearIndex, YearNavManifest } from '../src/types/chronicle';
import type { StreamItem } from '../src/lib/chronicleStream';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const distAssetsDir = join(root, 'dist', 'assets');

const MAX_NAV_BYTES = 3 * 1024;
const MAX_MONTH_BYTES = 40 * 1024;
const MAX_COLD_BLOCKING_BYTES = 40 * 1024;

const errors: string[] = [];

function check(cond: boolean, msg: string) {
  if (!cond) errors.push(msg);
}

check(existsSync(distAssetsDir), `Missing build assets directory: ${distAssetsDir}`);

if (existsSync(distAssetsDir)) {
  const assetFiles = readdirSync(distAssetsDir);

  // 1. 단일 연도 weeks.json 번들 회귀 방지
  const monolithicWeeksChunks = assetFiles.filter((f) => /^weeks-.*\.js$/i.test(f));
  check(
    monolithicWeeksChunks.length === 0,
    `Monolithic weeks JS chunk detected in dist/assets: ${monolithicWeeksChunks.join(', ')}`,
  );

  for (const jsFile of assetFiles.filter((f) => f.endsWith('.js'))) {
    const fullPath = join(distAssetsDir, jsFile);
    const content = readFileSync(fullPath, 'utf8');
    check(
      !content.includes('weeks.json'),
      `JS bundle references weeks.json directly: dist/assets/${jsFile}`,
    );
    const blurMatches = content.match(/data:image\/(?:jpeg|webp);base64,/g);
    check(
      (blurMatches?.length ?? 0) === 0,
      `JS bundle embeds ${blurMatches?.length ?? 0} blurDataUrl strings (full dataset leak): dist/assets/${jsFile}`,
    );
  }

  // 2. 연도별 파생 JSON 청크 및 크기 예산 검증
  const years = JSON.parse(
    readFileSync(join(root, 'src', 'data', 'years.json'), 'utf8'),
  ) as YearIndex[];

  for (const { year } of years) {
    const navFiles = assetFiles.filter((f) =>
      new RegExp(`^chronicle-${year}-nav-[a-f0-9]{8}\\.json$`).test(f),
    );
    check(navFiles.length === 1, `[${year}] expected 1 nav manifest, found ${navFiles.length}`);

    const indexFiles = assetFiles.filter((f) =>
      new RegExp(`^chronicle-${year}-index-[a-f0-9]{8}\\.json$`).test(f),
    );
    check(indexFiles.length === 1, `[${year}] expected 1 index manifest, found ${indexFiles.length}`);

    if (navFiles.length !== 1 || indexFiles.length !== 1) continue;

    const navPath = join(distAssetsDir, navFiles[0]);
    const navBytes = statSync(navPath).size;
    check(
      navBytes < MAX_NAV_BYTES,
      `[${year}] nav manifest exceeds ${MAX_NAV_BYTES} B: ${navBytes} B (${navFiles[0]})`,
    );

    const nav = JSON.parse(readFileSync(navPath, 'utf8')) as YearNavManifest;
    check(nav.months.length === 12, `[${year}] nav.months length=${nav.months.length} (expected 12)`);
    check(
      nav.monthStartIndices.length === 12,
      `[${year}] nav.monthStartIndices length=${nav.monthStartIndices.length} (expected 12)`,
    );
    check(
      nav.monthCounts.length === 12,
      `[${year}] nav.monthCounts length=${nav.monthCounts.length} (expected 12)`,
    );

    let totalMonthItems = 0;
    let maxMonthBytes = 0;
    for (let m = 1; m <= 12; m += 1) {
      const mm = String(m).padStart(2, '0');
      const monthFiles = assetFiles.filter((f) =>
        new RegExp(`^chronicle-${year}-m${mm}-[a-f0-9]{8}\\.json$`).test(f),
      );
      check(
        monthFiles.length === 1,
        `[${year}] expected 1 chunk for month ${mm}, found ${monthFiles.length}`,
      );
      if (monthFiles.length !== 1) continue;

      const monthPath = join(distAssetsDir, monthFiles[0]);
      const monthBytes = statSync(monthPath).size;
      if (monthBytes > maxMonthBytes) maxMonthBytes = monthBytes;
      check(
        monthBytes < MAX_MONTH_BYTES,
        `[${year}] month ${mm} chunk exceeds ${MAX_MONTH_BYTES} B: ${monthBytes} B (${monthFiles[0]})`,
      );
      check(
        navBytes + monthBytes < MAX_COLD_BLOCKING_BYTES,
        `[${year}] cold blocking transfer (nav + m${mm}) exceeds ${MAX_COLD_BLOCKING_BYTES} B: ${navBytes + monthBytes} B`,
      );

      const items = JSON.parse(readFileSync(monthPath, 'utf8')) as StreamItem[];
      check(
        items.length === nav.monthCounts[m - 1],
        `[${year}] month ${mm} count mismatch: chunk=${items.length}, nav=${nav.monthCounts[m - 1]}`,
      );
      for (const item of items) {
        check(
          !item.issue.id.includes('-slot-'),
          `[${year}] placeholder -slot- leaked into month ${mm}: ${item.issue.id}`,
        );
      }
      totalMonthItems += items.length;
    }

    check(
      totalMonthItems === nav.totalCount,
      `[${year}] sum of monthly items (${totalMonthItems}) !== nav.totalCount (${nav.totalCount})`,
    );

    const indexPath = join(distAssetsDir, indexFiles[0]);
    const indexItems = JSON.parse(readFileSync(indexPath, 'utf8')) as (IndexManifestItem &
      Record<string, unknown>)[];
    check(
      indexItems.length === nav.totalCount,
      `[${year}] index manifest count (${indexItems.length}) !== nav.totalCount (${nav.totalCount})`,
    );
    for (const entry of indexItems) {
      check(!('summary' in entry), `[${year}] index item contains disallowed field 'summary': ${entry.id}`);
      check(!('sources' in entry), `[${year}] index item contains disallowed field 'sources': ${entry.id}`);
      const img = entry.image as Record<string, unknown> | undefined;
      check(
        !img || !('blurDataUrl' in img),
        `[${year}] index item contains disallowed field 'image.blurDataUrl': ${entry.id}`,
      );
    }

    console.log(
      `[${year}] nav=${navBytes}B, maxMonth=${maxMonthBytes}B, maxCold=${navBytes + maxMonthBytes}B, index=${statSync(indexPath).size}B, items=${nav.totalCount}`,
    );
  }
}

if (errors.length > 0) {
  console.error(`verify-build FAILED (${errors.length} error(s)):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('verify-build PASSED');
