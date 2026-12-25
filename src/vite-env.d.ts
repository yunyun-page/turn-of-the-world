/// <reference types="vite/client" />

declare const __APP_BUILD_ID__: string;

declare module 'virtual:chronicle-assets' {
  export interface YearAssetUrls {
    nav: string;
    index: string;
    months: Record<number, string>;
  }

  export const CHRONICLE_ASSET_URLS: Record<number, YearAssetUrls>;
}

declare module 'node:crypto' {
  export function createHash(algorithm: string): {
    update(data: string): { digest(encoding: 'hex'): string };
  };
}

declare module 'node:fs' {
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: 'utf8'): string;
}

declare module 'node:path' {
  export function dirname(path: string): string;
  export function join(...paths: string[]): string;
}

declare module 'node:url' {
  export function fileURLToPath(url: string | URL): string;
}
