import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { PICTURES, pictureAddress, pictureOf } from './art/pictures.ts';
import { PRESS_SCENES } from './art/pressArt.ts';
import { robotsTxt, sitemapXml } from './crawl.ts';
import { makePage } from './page.ts';
import { SITE_ORIGIN, SITE_PAGES, pagePath } from './siteMap.ts';

const SITE = new URL('../', import.meta.url);
const pageNamed = (id: string) => SITE_PAGES.find((page) => page.id === id)!;
const madeOf = (id: string) => {
  const page = pageNamed(id);
  const source = readFileSync(new URL(`${page.folder ? `${page.folder}/` : ''}index.html`, SITE), 'utf8');
  return makePage(source, page);
};

test("the press kit offers every press picture for download at its full size, under the site's own address", () => {
  const press = madeOf('press');
  const offered = ['press-logo', 'share', 'press-hero', 'server-icon', ...PRESS_SCENES.map((name) => `press-${name}`)];
  for (const name of offered) {
    const picture = pictureOf(name)!;
    const address = pictureAddress(name, picture);
    assert.ok(press.includes(`href="${address}"`), `${name} is linked`);
    assert.ok(press.includes(`download="no-shores-${name}.png"`), `${name} downloads under its name`);
  }
  assert.doesNotMatch(press, /data-art-link/);
});

test('the press and itch.io pictures are the sizes their places ask for, every pixel square', () => {
  const sizes = Object.fromEntries(
    Object.entries(PICTURES).map(([name, draw]) => {
      const sheet = draw();
      return [name, `${sheet.width}x${sheet.height}`];
    }),
  );
  assert.equal(sizes['itch-cover'], '630x500');
  assert.equal(sizes['itch-banner'], '1200x400');
  assert.equal(sizes['press-hero'], '1920x900');
  for (const name of PRESS_SCENES) assert.equal(sizes[`press-${name}`], '1280x720', name);
});

test('every page but the lost one names itself as canonical, and Home says what game it is', () => {
  for (const page of SITE_PAGES) {
    const made = madeOf(page.id);
    if (page.id === 'lost') assert.doesNotMatch(made, /rel="canonical"/);
    else assert.ok(made.includes(`<link vite-ignore rel="canonical" href="${pagePath(page)}" />`), page.id);
  }
  const home = madeOf('home');
  assert.match(home, /<html lang="en" itemscope itemtype="https:\/\/schema\.org\/VideoGame">/);
  assert.match(home, /<meta itemprop="name" content="No Shores" \/>/);
  assert.equal([...home.matchAll(/itemprop="gamePlatform"/g)].length, 4);
  assert.doesNotMatch(madeOf('world'), /itemscope/);
});

test('robots.txt lets every page be read and names the sitemap, which lists each page in the foot and the game', () => {
  assert.equal(robotsTxt(), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
  const sitemap = sitemapXml();
  for (const page of SITE_PAGES.filter((each) => each.inFoot)) {
    assert.ok(sitemap.includes(`<loc>${SITE_ORIGIN}${pagePath(page)}</loc>`), page.id);
  }
  assert.ok(sitemap.includes(`<loc>${SITE_ORIGIN}/play/</loc>`));
  assert.doesNotMatch(sitemap, /lost/);
});
