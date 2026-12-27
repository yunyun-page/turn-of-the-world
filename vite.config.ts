import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { buildYearChronicleAssets } from './src/lib/chronicleStream';
import type { MonthMeta, WeekEntry, YearIndex } from './src/types/chronicle';

const ROOT_DIR = dirname(fileURLToPath(import.meta.url));
const VIRTUAL_CHRONICLE_ASSETS_ID = 'virtual:chronicle-assets';
const RESOLVED_VIRTUAL_CHRONICLE_ASSETS_ID = `\0${VIRTUAL_CHRONICLE_ASSETS_ID}`;

interface GeneratedChronicleBundle {
  urls: Record<number, { nav: string; index: string; months: Record<number, string> }>;
  files: Map<string, string>; // fileName (e.g. 'assets/chronicle-2026-nav-abc12345.json') -> JSON string
}

function shortHash(source: string): string {
  return createHash('sha256').update(source).digest('hex').slice(0, 8);
}

function generateChronicleBundle(isBuild: boolean): GeneratedChronicleBundle {
  const yearsPath = join(ROOT_DIR, 'src', 'data', 'years.json');
  const years = JSON.parse(readFileSync(yearsPath, 'utf8')) as YearIndex[];
  const urls: Record<number, { nav: string; index: string; months: Record<number, string> }> = {};
  const files = new Map<string, string>();

  const registerAsset = (baseName: string, payload: unknown): string => {
    const json = JSON.stringify(payload);
    const fileName = isBuild
      ? `assets/${baseName}-${shortHash(json)}.json`
      : `assets/${baseName}.json`;
    files.set(fileName, json);
    return `/${fileName}`;
  };

  for (const { year } of years) {
    const weeksPath = join(ROOT_DIR, 'src', 'data', String(year), 'weeks.json');
    const monthsPath = join(ROOT_DIR, 'src', 'data', String(year), 'months.json');
    if (!existsSync(weeksPath) || !existsSync(monthsPath)) continue;

    const weeks = JSON.parse(readFileSync(weeksPath, 'utf8')) as WeekEntry[];
    const months = JSON.parse(readFileSync(monthsPath, 'utf8')) as MonthMeta[];
    const derived = buildYearChronicleAssets(weeks, months);

    const navUrl = registerAsset(`chronicle-${year}-nav`, derived.nav);
    const indexUrl = registerAsset(`chronicle-${year}-index`, derived.indexItems);
    const monthUrls: Record<number, string> = {};
    for (let m = 1; m <= 12; m += 1) {
      const mm = String(m).padStart(2, '0');
      monthUrls[m] = registerAsset(`chronicle-${year}-m${mm}`, derived.monthlyChunks[m] ?? []);
    }

    urls[year] = {
      nav: navUrl,
      index: indexUrl,
      months: monthUrls,
    };
  }

  return { urls, files };
}

function chronicleChunksPlugin(command: string): Plugin {
  const isBuild = command === 'build';
  let cached: GeneratedChronicleBundle | null = null;

  const getBundle = (): GeneratedChronicleBundle => {
    if (!cached) {
      cached = generateChronicleBundle(isBuild);
    }
    return cached;
  };

  return {
    name: 'totw-chronicle-chunks',
    buildStart() {
      cached = generateChronicleBundle(isBuild);
    },
    resolveId(id) {
      if (id === VIRTUAL_CHRONICLE_ASSETS_ID) {
        return RESOLVED_VIRTUAL_CHRONICLE_ASSETS_ID;
      }
      return null;
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_CHRONICLE_ASSETS_ID) {
        const { urls } = getBundle();
        return `export const CHRONICLE_ASSET_URLS = ${JSON.stringify(urls)};\n`;
      }
      return null;
    },
    generateBundle() {
      const { files } = getBundle();
      for (const [fileName, source] of files) {
        this.emitFile({
          type: 'asset',
          fileName,
          source,
        });
      }
    },
    configureServer(server) {
      const dataDir = join(ROOT_DIR, 'src', 'data');
      const invalidateBundle = (changedPath: string) => {
        if (changedPath.startsWith(dataDir)) {
          cached = null;
        }
      };
      server.watcher.on('change', invalidateBundle);
      server.watcher.on('add', invalidateBundle);
      server.watcher.on('unlink', invalidateBundle);

      server.middlewares.use((req, res, next) => {
        const reqPath = ((req as { url?: string }).url ?? '').split('?')[0];
        if (!reqPath.startsWith('/assets/chronicle-') || !reqPath.endsWith('.json')) {
          next();
          return;
        }
        const fileName = reqPath.slice(1);
        const source = getBundle().files.get(fileName);
        if (!source) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(source);
      });
    },
  };
}

function resolveBuildId(command: string): string {
  if (command === 'serve') return 'dev';
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  const sha = (env?.CF_PAGES_COMMIT_SHA ?? env?.GITHUB_SHA ?? '').slice(0, 7) || 'build';
  return `${Date.now()}-${sha}`;
}

function versionManifestPlugin(buildId: string): Plugin {
  const payload = JSON.stringify({
    buildId,
    builtAt: new Date().toISOString(),
  });

  return {
    name: 'totw-version-manifest',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: `${payload}\n`,
      });
    },
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.end(payload);
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const buildId = resolveBuildId(command);
  return {
    plugins: [react(), tailwindcss(), versionManifestPlugin(buildId), chronicleChunksPlugin(command)],
    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string): string | undefined {
            const normalized = id.replace(/\\/g, '/');
            if (/node_modules\/(react|react-dom|scheduler)\//.test(normalized)) {
              return 'vendor-react';
            }
            if (/node_modules\/lucide-react\//.test(normalized)) {
              return 'vendor-icons';
            }
            return undefined;
          },
        },
      },
    },
  };
});
