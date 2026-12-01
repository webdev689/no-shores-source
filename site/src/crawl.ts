// What a search engine reads first: robots.txt, which lets it read everything and names the sitemap, and the sitemap,
// every page of the site but the one shown for an address with no page, and the game itself.

import { SITE_ORIGIN, SITE_PAGES, pagePath } from './siteMap.ts';

export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`;
}

export function sitemapXml(): string {
  const addresses = [
    ...SITE_PAGES.filter((page) => page.inFoot).map((page) => `${SITE_ORIGIN}${pagePath(page)}`),
    `${SITE_ORIGIN}/play/`,
  ];
  const entries = addresses.map((address) => `  <url><loc>${address}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

/** Each file by the name it is served at, as the build writes it and the dev server answers it. */
export const CRAWL_FILES: Readonly<Record<string, { readonly type: string; readonly text: () => string }>> = {
  'robots.txt': { type: 'text/plain; charset=utf-8', text: robotsTxt },
  'sitemap.xml': { type: 'application/xml; charset=utf-8', text: sitemapXml },
};
