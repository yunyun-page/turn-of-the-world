/**
 * 프로덕션 번들 회귀 검증 스크립트.
 * - `dist/index.html`의 초기 청크에 `framer-motion` / `vendor-motion`이 포함되지 않았는지 확인한다.
 *
 * Usage: npm run verify-bundle
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(root, 'dist');
const indexHtmlPath = join(distDir, 'index.html');

const errors: string[] = [];

function check(cond: boolean, msg: string) {
  if (!cond) errors.push(msg);
}

check(existsSync(indexHtmlPath), 'Missing dist/index.html (run vite build first)');

if (existsSync(indexHtmlPath)) {
  const html = readFileSync(indexHtmlPath, 'utf8');
  check(!html.includes('vendor-motion'), 'dist/index.html must not reference vendor-motion');

  const initialJsAssets = [...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)].map((m) => m[1]);
  check(initialJsAssets.length > 0, 'Expected at least one initial JS asset in dist/index.html');

  for (const asset of new Set(initialJsAssets)) {
    check(!asset.includes('vendor-motion'), `Unexpected vendor-motion initial chunk: ${asset}`);
    const assetPath = join(distDir, 'assets', asset);
    check(existsSync(assetPath), `Missing initial JS asset on disk: dist/assets/${asset}`);
    if (existsSync(assetPath)) {
      const content = readFileSync(assetPath, 'utf8');
      check(
        !/framer-motion/i.test(content),
        `Initial JS chunk dist/assets/${asset} must not include framer-motion`,
      );
    }
  }
}

if (errors.length > 0) {
  console.error(`verify-bundle FAILED (${errors.length} error(s)):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('verify-bundle PASSED (no framer-motion or vendor-motion in initial chunks)');
