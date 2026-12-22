/**
 * `src/data/years.json` 기준으로 `public/sitemap.xml`을 생성한다.
 *
 * Usage: npx tsx scripts/generate-sitemap.ts
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE_URL = 'https://turn-of-the-world.pages.dev';

const years = JSON.parse(
  (await import('node:fs')).readFileSync(join(root, 'src', 'data', 'years.json'), 'utf8'),
) as { year: number; weeks: number }[];

const urls: string[] = [`${SITE_URL}/`];
for (const { year, weeks } of years) {
  for (let w = 1; w <= weeks; w += 1) {
    urls.push(`${SITE_URL}/${year}/w${String(w).padStart(2, '0')}`);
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
