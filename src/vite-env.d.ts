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
