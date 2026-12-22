/**
 * `public/images/{year}/` 원본 이미지(jpg/png/tif)를 1600px WebP로 변환하고
 * 같은 디렉터리에 `{name}.webp`로 저장한다. 이미 최신인 파일은 건너뛴다.
 *
 * Usage: npx tsx scripts/optimize-images.ts [year]
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const year = process.argv[2];
const SOURCE_EXT = new Set(['.jpg', '.jpeg', '.png', '.tif', '.tiff']);

function collect(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collect(full));
    else if (SOURCE_EXT.has(parse(entry.name).ext.toLowerCase())) out.push(full);
  }
  return out;
}

async function main() {
  let sharp: typeof import('sharp');
  try {
    sharp = (await import('sharp')).default;
  } catch {
    console.error('sharp가 설치되어 있지 않습니다. `npm install` 후 다시 실행하세요.');
    process.exit(1);
  }

  const imagesDir = join(root, 'public', 'images', ...(year ? [year] : []));
  const files = collect(imagesDir);
  if (files.length === 0) {
    console.log(`변환할 원본 이미지가 없습니다: ${imagesDir}`);
    return;
  }

  let converted = 0;
  for (const file of files) {
    const out = join(dirname(file), `${parse(file).name}.webp`);
    if (existsSync(out) && statSync(out).mtimeMs >= statSync(file).mtimeMs) continue;
    await sharp(file)
      .resize({ width: 1280, withoutEnlargement: true })
      .webp({ quality: 74 })
      .toFile(out);
    converted += 1;
    console.log(`webp: ${file} -> ${out}`);
  }
  console.log(`done: ${converted}/${files.length} converted`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
