/**
 * 프로덕션 빌드 청크 분할 무결성 검증 스크립트.
 *
 * Usage: npm run verify-chunks (after `vite build`)
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = join(root, 'dist', 'assets');

const errors: string[] = [];

function check(cond: boolean, msg: string) {
  if (!cond) errors.push(msg);
}

/**
 * Extract static ES module imports/re-exports referencing sibling chunks (`./*.js`).
 * Ignores dynamic `import("./...")` calls.
 */
function extractStaticChunkImports(code: string): string[] {
  const imports = new Set<string>();
  const re = /(?:^|[;\n])\s*(?:import|export)(?!\s*\()\s*(?:[^;"'\n]*?from\s*)?["']\.\/([^"']+\.js)["']/g;
  for (const match of code.matchAll(re)) {
    imports.add(match[1]);
  }
  return [...imports].sort();
}

/**
 * Detect any cycle in the directed chunk import graph using DFS.
 */
function findCycles(graph: Map<string, string[]>): string[][] {
  const cycles: string[][] = [];
  const state = new Map<string, 'visiting' | 'visited'>();
  const stack: string[] = [];

  function dfs(node: string) {
    state.set(node, 'visiting');
    stack.push(node);

    for (const dep of graph.get(node) ?? []) {
      const depState = state.get(dep);
      if (depState === 'visiting') {
        const idx = stack.indexOf(dep);
        cycles.push([...stack.slice(idx), dep]);
      } else if (!depState && graph.has(dep)) {
        dfs(dep);
      }
    }

    stack.pop();
    state.set(node, 'visited');
  }

  for (const node of graph.keys()) {
    if (!state.has(node)) dfs(node);
  }

  return cycles;
}

if (!existsSync(assetsDir)) {
  console.error(`verify-chunks FAILED: missing build output directory ${assetsDir}. Run \`vite build\` first.`);
  process.exit(1);
}

const jsFiles = readdirSync(assetsDir)
  .filter((file) => file.endsWith('.js'))
  .sort();

const contents = new Map<string, string>();
const importGraph = new Map<string, string[]>();

for (const file of jsFiles) {
  const code = readFileSync(join(assetsDir, file), 'utf8');
  contents.set(file, code);
  importGraph.set(file, extractStaticChunkImports(code));
}

const vendorReactFiles = jsFiles.filter((f) => /^vendor-react-[^/]+\.js$/.test(f));
const vendorMotionFiles = jsFiles.filter((f) => /^vendor-motion-[^/]+\.js$/.test(f));
const vendorIconsFiles = jsFiles.filter((f) => /^vendor-icons-[^/]+\.js$/.test(f));
const indexFiles = jsFiles.filter((f) => /^index-[^/]+\.js$/.test(f));

check(vendorReactFiles.length === 1, `Expected 1 vendor-react-*.js chunk, found ${vendorReactFiles.length}`);
check(vendorMotionFiles.length === 1, `Expected 1 vendor-motion-*.js chunk, found ${vendorMotionFiles.length}`);
check(vendorIconsFiles.length === 1, `Expected 1 vendor-icons-*.js chunk, found ${vendorIconsFiles.length}`);
check(indexFiles.length === 1, `Expected 1 index-*.js chunk, found ${indexFiles.length}`);

const vendorReactFile = vendorReactFiles[0];
const vendorMotionFile = vendorMotionFiles[0];
const vendorIconsFile = vendorIconsFiles[0];
const indexFile = indexFiles[0];

if (vendorReactFile) {
  const reactCode = contents.get(vendorReactFile) ?? '';
  const reactImports = importGraph.get(vendorReactFile) ?? [];

  check(
    reactCode.includes('react-dom-client'),
    `${vendorReactFile} must contain react-dom-client`,
  );
  check(
    reactCode.includes('scheduler'),
    `${vendorReactFile} must contain scheduler`,
  );
  check(
    reactCode.includes('react.production'),
    `${vendorReactFile} must contain react.production`,
  );
  check(
    reactCode.includes('react-jsx-runtime'),
    `${vendorReactFile} must contain react-jsx-runtime`,
  );
  check(
    reactImports.length === 0,
    `${vendorReactFile} must import no other chunks, but imports: ${reactImports.join(', ')}`,
  );
}

if (indexFile) {
  const indexCode = contents.get(indexFile) ?? '';
  check(
    !indexCode.includes('react-dom-client'),
    `${indexFile} must not contain react-dom-client`,
  );
  check(
    !indexCode.includes('scheduler'),
    `${indexFile} must not contain scheduler`,
  );
}

if (vendorMotionFile && vendorReactFile) {
  const motionImports = importGraph.get(vendorMotionFile) ?? [];
  check(
    motionImports.every((dep) => dep === vendorReactFile),
    `${vendorMotionFile} should only import ${vendorReactFile}, but imports: ${motionImports.join(', ')}`,
  );
}

if (vendorIconsFile && vendorReactFile) {
  const iconsImports = importGraph.get(vendorIconsFile) ?? [];
  check(
    iconsImports.every((dep) => dep === vendorReactFile),
    `${vendorIconsFile} should only import ${vendorReactFile}, but imports: ${iconsImports.join(', ')}`,
  );
}

const cycles = findCycles(importGraph);
for (const cycle of cycles) {
  errors.push(`Circular chunk import detected: ${cycle.join(' -> ')}`);
}

if (errors.length > 0) {
  console.error(`verify-chunks FAILED (${errors.length} error(s)):`);
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

const summary = [vendorReactFile, vendorMotionFile, vendorIconsFile, indexFile]
  .filter(Boolean)
  .map((file) => {
    const bytes = statSync(join(assetsDir, file)).size;
    const deps = importGraph.get(file) ?? [];
    return `${file} (${bytes} B, imports: [${deps.join(', ')}])`;
  })
  .join('; ');

console.log(`verify-chunks PASSED: ${summary}`);
