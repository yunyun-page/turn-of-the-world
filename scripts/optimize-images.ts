/**
 * `public/images/{year}/` 원본 이미지(jpg/png/tif)를 1280px WebP 및 반응형 변형(`-240w.webp`, `-640w.webp`)으로 변환하고,
 * 기존 `{name}.webp` 파일에 대해서도 누락·구버전 반응형 변형을 백필한다. 이미 최신인 파일은 건너뛴다.
 *
 * Usage: npx tsx scripts/optimize-images.ts [year] [--backfill] [--force]
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IMAGE_FULL_WIDTH, IMAGE_VARIANT_WIDTHS } from '../src/lib/responsiveImage';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const year = args.find((a) => !a.startsWith('--'));
const FORCE = args.includes('--force');
const BACKFILL_ONLY = args.includes('--backfill');

const SOURCE_EXT = new Set(['.jpg', '.jpeg', '.png', '.tif', '.tiff']);
const VARIANT_FILE_RE = /-(?:240|640)w\.webp$/i;
const WEBP_QUALITY = 74;

interface CollectedFiles {
  rawSources: string[];
  baseWebps: string[];
}

function collect(dir: string): CollectedFiles {
  const out: CollectedFiles = { rawSources: [], baseWebps: [] };
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = collect(full);
      out.rawSources.push(...sub.rawSources);
      out.baseWebps.push(...sub.baseWebps);
    } else {
      const ext = parse(entry.name).ext.toLowerCase();
      if (SOURCE_EXT.has(ext)) {
        out.rawSources.push(full);
      } else if (ext === '.webp' && !VARIANT_FILE_RE.test(entry.name)) {
        out.baseWebps.push(full);
      }
    }
  }
  return out;
}

function isUpToDate(sourcePath: string, targetPath: string): boolean {
  if (FORCE || !existsSync(targetPath)) return false;
  return statSync(targetPath).mtimeMs >= statSync(sourcePath).mtimeMs;
}

async function main() {
  let sharp: typeof import('sharp').default;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    console.error('sharp가 설치되어 있지 않습니다. `npm install` 후 다시 실행하세요.');
    process.exit(1);
  }

  const imagesDir = join(root, 'public', 'images', ...(year ? [year] : []));
  const { rawSources, baseWebps } = collect(imagesDir);
  const rawBaseKeys = new Set(rawSources.map((f) => join(dirname(f), parse(f).name)));

  const backfillWebps = baseWebps.filter((f) => !rawBaseKeys.has(join(dirname(f), parse(f).name)));

  if ((!BACKFILL_ONLY && rawSources.length === 0 && backfillWebps.length === 0) || (BACKFILL_ONLY && backfillWebps.length === 0)) {
    console.log(`변환할 이미지가 없습니다: ${imagesDir}`);
    return;
  }

  let converted = 0;

  if (!BACKFILL_ONLY) {
    for (const file of rawSources) {
      const dir = dirname(file);
      const baseName = parse(file).name;
      const fullOut = join(dir, `${baseName}.webp`);
      if (!isUpToDate(file, fullOut)) {
        await sharp(file)
          .resize({ width: IMAGE_FULL_WIDTH, withoutEnlargement: true })
          .webp({ quality: WEBP_QUALITY })
          .toFile(fullOut);
        converted += 1;
        console.log(`webp: ${file} -> ${fullOut}`);
      }
      for (const width of IMAGE_VARIANT_WIDTHS) {
        const variantOut = join(dir, `${baseName}-${width}w.webp`);
        if (isUpToDate(file, variantOut)) continue;
        await sharp(file)
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: WEBP_QUALITY })
          .toFile(variantOut);
        converted += 1;
        console.log(`variant(${width}w): ${file} -> ${variantOut}`);
      }
    }
  }

  for (const file of backfillWebps) {
    const dir = dirname(file);
    const baseName = parse(file).name;
    for (const width of IMAGE_VARIANT_WIDTHS) {
      const variantOut = join(dir, `${baseName}-${width}w.webp`);
      if (isUpToDate(file, variantOut)) continue;
      await sharp(file)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY })
        .toFile(variantOut);
      converted += 1;
    }
  }

  console.log(
    `done: ${converted} file(s) written (raw=${BACKFILL_ONLY ? 0 : rawSources.length}, backfill=${backfillWebps.length})`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
