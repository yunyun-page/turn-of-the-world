/**
 * 정적 데이터·이미지·배포 자산 무결성 검증 스크립트.
 *
 * Usage: npm run verify-data
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPrimaryLangSubtag, hasHangul, isValidBcp47 } from '../src/lib/lang';
import { isCategoryId } from '../src/lib/category';
import type { MonthMeta, WeekEntry, YearIndex } from '../src/types/chronicle';
import { getImageVariantSrc, IMAGE_VARIANT_WIDTHS, type ImageVariantWidth } from '../src/lib/responsiveImage';
import {
  isValidIssueId,
  isValidIsoDate,
  validateBlurDataUrl,
  validateImageSrc,
  validateIssueDateRange,
} from './lib/validation';

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_IMAGE_BYTES = 300_000;
const MAX_VARIANT_BYTES: Record<ImageVariantWidth, number> = {
  240: 40_000,
  640: 200_000,
};

export interface VerifyDataResult {
  errors: string[];
  yearCount: number;
  uniqueImageCount: number;
  variantCount: number;
}

export function verifyData(root: string = DEFAULT_ROOT): VerifyDataResult {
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
        check(isValidIssueId(issue.id), `[${year}] invalid issue id format: ${String(issue.id)}`);
        check(!seenIds.has(issue.id), `[${year}] duplicate issue id: ${issue.id}`);
        seenIds.add(issue.id);
        check(isCategoryId(issue.category), `[${year}] invalid category ${issue.category} in ${issue.id}`);
        check(
          typeof issue.lang === 'string' && isValidBcp47(issue.lang),
          `[${year}] invalid or missing BCP 47 lang "${issue.lang ?? ''}" in ${issue.id}`,
        );
        if (typeof issue.lang === 'string' && isValidBcp47(issue.lang) && getPrimaryLangSubtag(issue.lang) === 'ko') {
          check(
            hasHangul(`${issue.headline} ${issue.summary}`),
            `[${year}] lang="ko" mismatch (no Hangul characters found) in ${issue.id}`,
          );
        }
        const dateRangeResult = validateIssueDateRange(issue.date, issue.endDate);
        check(
          dateRangeResult.ok,
          `[${year}] invalid date/endDate in ${issue.id}: ${dateRangeResult.ok ? '' : dateRangeResult.reason}`,
        );
        if (isValidIsoDate(issue.date)) {
          check(
            issue.date.slice(0, 4) === String(year),
            `[${year}] issue.date year mismatch in ${issue.id}: ${issue.date}`,
          );
        }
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
          const srcResult = validateImageSrc(root, year, img.src);
          if (!srcResult.ok) {
            errors.push(`[${year}] invalid image.src in ${issue.id}: ${srcResult.reason}`);
          } else {
            referencedImages.add(srcResult.relPath);
            srcCount.set(srcResult.relPath, (srcCount.get(srcResult.relPath) ?? 0) + 1);

            for (const width of IMAGE_VARIANT_WIDTHS) {
              const variantSrc = getImageVariantSrc(img.src, width);
              const variantRel = variantSrc.replace(/^\//, '');
              const variantDiskPath = join(root, 'public', variantRel);
              check(variantRel !== srcResult.relPath, `[${year}] invalid ${width}w variant path for ${issue.id}: ${img.src}`);
              check(existsSync(variantDiskPath), `[${year}] missing ${width}w variant file for ${issue.id}: ${variantSrc}`);
              expectedVariants.set(variantRel, width);
            }
          }

          if (img.blurDataUrl !== undefined) {
            const blurResult = validateBlurDataUrl(img.blurDataUrl);
            if (!blurResult.ok) {
              errors.push(`[${year}] invalid image.blurDataUrl in ${issue.id}: ${blurResult.reason}`);
            }
          }

          check(!/\bNC\b|\bND\b|-NC|-ND/i.test(img.license), `[${year}] disallowed license in ${issue.id}: ${img.license}`);
          check(
            typeof img.lang === 'string' && isValidBcp47(img.lang),
            `[${year}] invalid or missing BCP 47 image.lang "${img.lang ?? ''}" in ${issue.id}`,
          );
          if (typeof img.lang === 'string' && isValidBcp47(img.lang) && getPrimaryLangSubtag(img.lang) === 'ko') {
            check(
              hasHangul(`${img.alt} ${img.caption}`),
              `[${year}] image.lang="ko" mismatch (no Hangul characters found) in ${issue.id}`,
            );
          }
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
      const entries: Array<{
        rel: string;
        full: string;
        size: number;
        variantWidth?: ImageVariantWidth;
      }> = [];
      for (const file of readdirSync(imgDir).filter((f) => f.endsWith('.webp')).sort()) {
        const rel = `images/${year}/${file}`;
        const variantWidth = expectedVariants.get(rel);
        const isBase = referencedImages.has(rel);
        check(isBase || variantWidth !== undefined, `Orphaned image file: public/${rel}`);
        const full = join(imgDir, file);
        const size = statSync(full).size;
        check(size > 0, `Empty image file: public/${rel}`);
        if (variantWidth !== undefined) {
          const maxBytes = MAX_VARIANT_BYTES[variantWidth];
          check(
            size <= maxBytes,
            `Variant image (${variantWidth}w) exceeds ${maxBytes}B: public/${rel} (${size}B)`,
          );
        } else {
          check(size <= MAX_IMAGE_BYTES, `Image exceeds ${MAX_IMAGE_BYTES}B: public/${rel} (${size}B)`);
        }
        entries.push({ rel, full, size, variantWidth });
      }

      // 동일 내용 파일은 크기가 같으므로, 같은 크기 그룹만 해시해 중복을 검사한다.
      const bySizeTier = new Map<string, typeof entries>();
      for (const entry of entries) {
        const key = `${entry.variantWidth ?? 'base'}:${entry.size}`;
        const group = bySizeTier.get(key) ?? [];
        group.push(entry);
        bySizeTier.set(key, group);
      }
      for (const [, group] of bySizeTier) {
        if (group.length < 2) continue;
        const byHash = new Map<string, string[]>();
        for (const entry of group) {
          const h = createHash('sha256').update(readFileSync(entry.full)).digest('hex');
          const list = byHash.get(h) ?? [];
          list.push(entry.rel);
          byHash.set(h, list);
        }
        const variantWidth = group[0].variantWidth;
        const label = variantWidth !== undefined ? `${variantWidth}w variant image` : 'image';
        for (const [, list] of byHash) {
          check(list.length === 1, `Duplicate ${label} files detected: ${list.join(', ')}`);
        }
      }
    }
  }

  // 4. 여러 이슈가 같은 사진(src)을 공유하는 중복 사용 검사
  for (const [src, count] of srcCount) {
    check(count === 1, `Image src reused by ${count} issues: ${src}`);
  }

  // 5. 외부 폰트 스타일시트 비동기 로딩 및 CDN SRI/CORS 검증 (index.html 및 빌드 시 dist/index.html)
  if (existsSync(join(root, 'index.html'))) {
    verifyHtmlExternalStylesheets(root, 'index.html', errors, check);
  }
  if (existsSync(join(root, 'dist', 'index.html'))) {
    verifyHtmlExternalStylesheets(root, 'dist/index.html', errors, check);
  }

  return {
    errors,
    yearCount: years.length,
    uniqueImageCount: referencedImages.size,
    variantCount: expectedVariants.size,
  };
}

const SRI_TOKEN_RE = /^(sha256|sha384|sha512)-[A-Za-z0-9+/=]+$/;
const EXTERNAL_HREF_RE = /^(?:https?:)?\/\//i;

interface ParsedLinkTag {
  attrs: Map<string, string>;
  raw: string;
}

function parseLinkTags(html: string): ParsedLinkTag[] {
  const results: ParsedLinkTag[] = [];
  const tagRe = /<link\b([^>]*?)\/?>/gi;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = tagRe.exec(html)) !== null) {
    const rawAttrs = tagMatch[1];
    const attrs = new Map<string, string>();
    const attrRe = /([a-zA-Z0-9_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = attrRe.exec(rawAttrs)) !== null) {
      const name = attrMatch[1].toLowerCase();
      const value = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';
      attrs.set(name, value);
    }
    results.push({ attrs, raw: tagMatch[0] });
  }
  return results;
}

function verifyHtmlExternalStylesheets(
  rootDir: string,
  relPath: string,
  errors: string[],
  check: (cond: boolean, msg: string) => void,
) {
  const fullPath = join(rootDir, relPath);
  const html = readFileSync(fullPath, 'utf8');

  const withoutNoscript = html.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '');
  const noscriptBlocks = [...html.matchAll(/<noscript\b[^>]*>([\s\S]*?)<\/noscript>/gi)].map((m) => m[1]);
  const noscriptLinks = noscriptBlocks.flatMap((block) => parseLinkTags(block));
  const headLinks = parseLinkTags(withoutNoscript);
  const allLinks = [...headLinks, ...noscriptLinks];

  // 5a. <noscript> 바깥에 렌더링 차단 외부 stylesheet <link> 금지
  for (const link of headLinks) {
    const rel = (link.attrs.get('rel') ?? '').toLowerCase();
    const href = link.attrs.get('href') ?? '';
    if (rel === 'stylesheet' && EXTERNAL_HREF_RE.test(href)) {
      errors.push(`[${relPath}] Render-blocking external stylesheet outside <noscript>: ${href}`);
    }
    // CSP script-src 'self' 위반 방지를 위해 인라인 이벤트 핸들러 금지
    for (const attrName of link.attrs.keys()) {
      if (/^on[a-z]+$/i.test(attrName)) {
        errors.push(`[${relPath}] Disallowed inline event handler "${attrName}" on <link>: ${href}`);
      }
    }
  }

  // 5b. 비동기 폰트 preload 및 <noscript> 폴백 존재 확인
  const hasAsyncPretendard = headLinks.some((link) => {
    const rel = (link.attrs.get('rel') ?? '').toLowerCase();
    const asAttr = (link.attrs.get('as') ?? '').toLowerCase();
    const href = link.attrs.get('href') ?? '';
    return rel === 'preload' && asAttr === 'style' && link.attrs.has('data-async-font') && href.includes('cdn.jsdelivr.net');
  });
  check(hasAsyncPretendard, `[${relPath}] Missing async font preload <link rel="preload" as="style" data-async-font> for cdn.jsdelivr.net`);

  const hasAsyncNotoSerif = headLinks.some((link) => {
    const rel = (link.attrs.get('rel') ?? '').toLowerCase();
    const asAttr = (link.attrs.get('as') ?? '').toLowerCase();
    const href = link.attrs.get('href') ?? '';
    return rel === 'preload' && asAttr === 'style' && link.attrs.has('data-async-font') && href.includes('fonts.googleapis.com');
  });
  check(hasAsyncNotoSerif, `[${relPath}] Missing async font preload <link rel="preload" as="style" data-async-font> for fonts.googleapis.com`);

  const hasNoscriptPretendard = noscriptLinks.some(
    (link) => (link.attrs.get('rel') ?? '').toLowerCase() === 'stylesheet' && (link.attrs.get('href') ?? '').includes('cdn.jsdelivr.net'),
  );
  check(hasNoscriptPretendard, `[${relPath}] Missing <noscript> fallback stylesheet for cdn.jsdelivr.net`);

  const hasNoscriptNotoSerif = noscriptLinks.some(
    (link) => (link.attrs.get('rel') ?? '').toLowerCase() === 'stylesheet' && (link.attrs.get('href') ?? '').includes('fonts.googleapis.com'),
  );
  check(hasNoscriptNotoSerif, `[${relPath}] Missing <noscript> fallback stylesheet for fonts.googleapis.com`);

  // 5c. cdn.jsdelivr.net 정적 스타일시트(preload 및 noscript 포함)에 유효한 SRI integrity와 crossorigin="anonymous" 강제
  for (const link of allLinks) {
    const href = link.attrs.get('href') ?? '';
    if (!href.includes('cdn.jsdelivr.net')) continue;
    const rel = (link.attrs.get('rel') ?? '').toLowerCase();
    const asAttr = (link.attrs.get('as') ?? '').toLowerCase();
    const isStylesheetLink = rel === 'stylesheet' || (rel === 'preload' && asAttr === 'style');
    if (!isStylesheetLink) continue;

    const integrity = (link.attrs.get('integrity') ?? '').trim();
    const hasValidSri = Boolean(integrity) && integrity.split(/\s+/).some((tok) => SRI_TOKEN_RE.test(tok));
    const crossorigin = link.attrs.get('crossorigin')?.toLowerCase();
    const hasAnonymousCors = crossorigin === 'anonymous';

    check(hasValidSri, `[${relPath}] cdn.jsdelivr.net stylesheet link missing valid SRI integrity hash: ${href}`);
    check(hasAnonymousCors, `[${relPath}] cdn.jsdelivr.net stylesheet link missing crossorigin="anonymous": ${href}`);
  }
}

const isMain = Boolean(process.argv[1]) && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const result = verifyData(DEFAULT_ROOT);
  if (result.errors.length > 0) {
    console.error(`verify-data FAILED (${result.errors.length} error(s)):`);
    for (const e of result.errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(
    `verify-data PASSED (${result.yearCount} year(s), ${result.uniqueImageCount} unique image(s), ${result.variantCount} responsive variant(s))`,
  );
}
