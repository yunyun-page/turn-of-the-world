import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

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
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        res.end(payload);
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const buildId = resolveBuildId(command);
  return {
    plugins: [react(), tailwindcss(), versionManifestPlugin(buildId)],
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
            if (/node_modules\/(framer-motion|motion-dom|motion-utils|tslib)\//.test(normalized)) {
              return 'vendor-motion';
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
