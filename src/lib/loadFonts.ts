/**
 * Promotes preloaded external font stylesheets (`link[data-async-font]`)
 * to active `rel="stylesheet"` elements without inline `onload` handlers,
 * keeping font activation compliant with strict `script-src 'self'` CSP.
 */
export function loadAsyncFonts(): void {
  const links = document.querySelectorAll<HTMLLinkElement>('link[data-async-font]');

  for (const link of links) {
    if (link.rel === 'stylesheet') continue;

    const activate = () => {
      if (link.rel !== 'stylesheet') {
        link.rel = 'stylesheet';
      }
    };

    const alreadyFetched =
      typeof performance !== 'undefined' &&
      typeof performance.getEntriesByName === 'function' &&
      performance.getEntriesByName(link.href, 'resource').length > 0;

    if (alreadyFetched) {
      activate();
    } else {
      link.addEventListener('load', activate, { once: true });
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(activate);
      } else {
        activate();
      }
    }
  }
}
