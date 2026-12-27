/**
 * `src/data/years.json` 기준으로 `public/sitemap.xml`을 생성한다.
 * 실제 이슈가 있는 연도의 canonical 사건 URL(`/{year}/{MM}/{NN}`)만 포함한다
 * (placeholder 슬롯만 있는 연도는 제외).
 *
 * Usage: npx tsx scripts/generate-sitemap.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChronicleStream } from '../src/lib/chronicleStream';
import { SITE_ORIGIN } from '../src/lib/location';
import type { MonthMeta, WeekEntry } from '../src/types/chronicle';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const years = JSON.parse(
  readFileSync(join(root, 'src', 'data', 'years.json'), 'utf8'),
) as { year: number; weeks: number }[];

const urls: string[] = [`${SITE_ORIGIN}/`];
for (const { year } of years) {
  const dataDir = join(root, 'src', 'data', String(year));
  let weeks: WeekEntry[];
  let months: MonthMeta[];
  try {
    weeks = JSON.parse(readFileSync(join(dataDir, 'weeks.json'), 'utf8')) as WeekEntry[];
    months = JSON.parse(readFileSync(join(dataDir, 'months.json'), 'utf8')) as MonthMeta[];
  } catch {
    continue;
  }
  const items = buildChronicleStream(weeks, months);
  if (items.length === 0) continue;
  const seqByMonth = new Map<number, number>();
  for (const item of items) {
    const seq = (seqByMonth.get(item.month) ?? 0) + 1;
    seqByMonth.set(item.month, seq);
    urls.push(
      `${SITE_ORIGIN}/${year}/${String(item.month).padStart(2, '0')}/${String(seq).padStart(2, '0')}`,
    );
  }
}

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map((u) => `  <url><loc>${u}</loc></url>`),
  '</urlset>',
  '',
].join('\n');

const outPath = join(root, 'public', 'sitemap.xml');
writeFileSync(outPath, xml);
console.log(`Generated sitemap with ${urls.length} URLs -> ${outPath}`);
