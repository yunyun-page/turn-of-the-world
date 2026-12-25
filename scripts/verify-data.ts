/**
 * 정적 데이터·이미지·배포 자산 무결성 검증 스크립트.
 *
 * Usage: npm run verify-data
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MonthMeta, WeekEntry, YearIndex } from '../src/types/chronicle';
import { getImageVariantSrc, IMAGE_VARIANT_WIDTHS, type ImageVariantWidth } from '../src/lib/responsiveImage';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const VALID_CATEGORIES = new Set(['world', 'tech', 'economy', 'climate', 'culture', 'sports']);
const MAX_IMAGE_BYTES = 300_000;
const MAX_VARIANT_BYTES: Record<ImageVariantWidth, number> = {
  240: 40_000,
  640: 200_000,
};

const errors: string[] = [];

function check(cond: boolean, msg: string) {
  if (!cond) errors.push(msg);
}

// 1. 필수 정적 배포/SEO 파일
for (const rel of ['public/robots.txt', 'public/sitemap.xml', 'public/_headers', 'public/og-image.png', 'public/favicon.svg']) {
  check(existsSync(join(root, rel)), `Missing required static asset: ${rel}`);
}

// 2. years.json 및 각 활성 연도 데이터
const years = JSON.parse(readFileSync(join(root, 'src', 'data', 'years.json'), 'utf8')) as YearIndex[];
check(Array.isArray(years) && years.length > 0, 'years.json must be a non-empty array');

const referencedImages = new Set<string>();
const expectedVariants = new Map<string, ImageVariantWidth>();
const srcCount = new Map<string, number>();
for (const { year, weeks: expectedWeeks } of years) {
  const monthsPath = join(root, 'src', 'data', String(year), 'months.json');
  const weeksPath = join(root, 'src', 'data', String(year), 'weeks.json');
  check(existsSync(monthsPath), `Missing ${monthsPath}`);
  check(existsSync(weeksPath), `Missing ${weeksPath}`);
  if (!existsSync(monthsPath) || !existsSync(weeksPath)) continue;

  const months = JSON.parse(readFileSync(monthsPath, 'utf8')) as MonthMeta[];
  const weeks = JSON.parse(readFileSync(weeksPath, 'utf8')) as WeekEntry[];
  check(months.length === 12, `[${year}] months.json length=${months.length} (expected 12)`);
  check(weeks.length === expectedWeeks, `[${year}] weeks.json length=${weeks.length} (expected ${expectedWeeks})`);

  const seenCodes = new Set<string>();
  const seenIds = new Set<string>();

  for (const w of weeks) {
    check(!seenCodes.has(w.code), `[${year}] duplicate week code: ${w.code}`);
    seenCodes.add(w.code);
    const leads = w.issues.filter((i) => i.priority === 'lead');
    check(w.issues.length === 0 || leads.length === 1, `[${year}] ${w.code} lead count=${leads.length} (expected 1)`);

    for (const issue of w.issues) {
      check(!seenIds.has(issue.id), `[${year}] duplicate issue id: ${issue.id}`);
      seenIds.add(issue.id);
      check(VALID_CATEGORIES.has(issue.category), `[${year}] invalid category ${issue.category} in ${issue.id}`);
      check(!issue.headline.includes('이슈 슬롯'), `[${year}] internal placeholder copy in ${issue.id}`);
      check(!issue.summary.includes('Phase 4 수집 파이프라인'), `[${year}] internal Phase 4 copy in ${issue.id}`);

      for (const s of issue.sources) {
        try {
          const u = new URL(s.url);
          check(u.protocol === 'https:', `[${year}] non-HTTPS source URL in ${issue.id}: ${s.url}`);
        } catch {
          errors.push(`[${year}] invalid source URL in ${issue.id}: ${s.url}`);
        }
      }

      if (issue.image) {
        const img = issue.image;
        check(img.src.startsWith('/images/'), `[${year}] non-local image src in ${issue.id}: ${img.src}`);
        const diskPath = join(root, 'public', img.src.replace(/^\//, ''));
        check(existsSync(diskPath), `[${year}] missing image file for ${issue.id}: ${img.src}`);
        const rel = img.src.replace(/^\//, '');
        referencedImages.add(rel);
        srcCount.set(rel, (srcCount.get(rel) ?? 0) + 1);

        for (const width of IMAGE_VARIANT_WIDTHS) {
          const variantSrc = getImageVariantSrc(img.src, width);
          const variantRel = variantSrc.replace(/^\//, '');
          const variantDiskPath = join(root, 'public', variantRel);
          check(variantRel !== rel, `[${year}] invalid ${width}w variant path for ${issue.id}: ${img.src}`);
          check(existsSync(variantDiskPath), `[${year}] missing ${width}w variant file for ${issue.id}: ${variantSrc}`);
          expectedVariants.set(variantRel, width);
        }

        check(!/\bNC\b|\bND\b|-NC|-ND/i.test(img.license), `[${year}] disallowed license in ${issue.id}: ${img.license}`);
        for (const k of ['alt', 'caption', 'credit', 'license', 'sourceUrl'] as const) {
          check(Boolean(img[k]?.trim()), `[${year}] missing image.${k} in ${issue.id}`);
        }
        try {
          const u = new URL(img.sourceUrl);
          check(u.protocol === 'https:', `[${year}] non-HTTPS image.sourceUrl in ${issue.id}: ${img.sourceUrl}`);
        } catch {
          errors.push(`[${year}] invalid image.sourceUrl in ${issue.id}: ${img.sourceUrl}`);
        }
      }
    }
  }

  // 3. 이미지 파일 크기 / 반응형 변형 / 고아 파일 / 중복 해시 검사
  const imgDir = join(root, 'public', 'images', String(year));
  if (existsSync(imgDir)) {
    const byHashBase = new Map<string, string[]>();
    const byHashVariant = new Map<ImageVariantWidth, Map<string, string[]>>(
      IMAGE_VARIANT_WIDTHS.map((w) => [w, new Map<string, string[]>()]),
    );
    for (const file of readdirSync(imgDir).filter((f) => f.endsWith('.webp')).sort()) {
      const rel = `images/${year}/${file}`;
      const variantWidth = expectedVariants.get(rel);
      const isBase = referencedImages.has(rel);
      check(isBase || variantWidth !== undefined, `Orphaned image file: public/${rel}`);
      const full = join(imgDir, file);
      const size = statSync(full).size;
      check(size > 0, `Empty image file: public/${rel}`);
      const h = createHash('sha256').update(readFileSync(full)).digest('hex');

      if (variantWidth !== undefined) {
        const maxBytes = MAX_VARIANT_BYTES[variantWidth];
        check(
          size <= maxBytes,
          `Variant image (${variantWidth}w) exceeds ${maxBytes}B: public/${rel} (${size}B)`,
        );
        const tierMap = byHashVariant.get(variantWidth)!;
        const list = tierMap.get(h) ?? [];
        list.push(rel);
        tierMap.set(h, list);
      } else {
        check(size <= MAX_IMAGE_BYTES, `Image exceeds ${MAX_IMAGE_BYTES}B: public/${rel} (${size}B)`);
        const list = byHashBase.get(h) ?? [];
        list.push(rel);
        byHashBase.set(h, list);
      }
    }
    for (const [, list] of byHashBase) {
      check(list.length === 1, `Duplicate image files detected: ${list.join(', ')}`);
    }
    for (const [width, tierMap] of byHashVariant) {
      for (const [, list] of tierMap) {
        check(list.length === 1, `Duplicate ${width}w variant image files detected: ${list.join(', ')}`);
      }
    }
  }
}

// 4. 여러 이슈가 같은 사진(src)을 공유하는 중복 사용 검사
for (const [src, count] of srcCount) {
  check(count === 1, `Image src reused by ${count} issues: ${src}`);
}

if (errors.length > 0) {
  console.error(`verify-data FAILED (${errors.length} error(s)):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `verify-data PASSED (${years.length} year(s), ${referencedImages.size} unique image(s), ${expectedVariants.size} responsive variant(s))`,
);
