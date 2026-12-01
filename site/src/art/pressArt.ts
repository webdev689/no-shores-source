// The pictures the press kit and the itch.io page offer for download, each drawn from the site's own scenes at a size
// writers and stores ask for: whole-number scales only, so every pixel of the art stays square.

import { logoSheet } from './logo.ts';
import { heroLayers } from './heroScene.ts';
import { SCENES } from './scenes.ts';
import { makeSheet, type Sheet } from '../../../client/src/art/sheet.ts';

/** The scenes offered at 1280 by 720, four times their size: the sea, a duel, Overlook, a dungeon, the Grey Tithe. */
export const PRESS_SCENES = ['under-sail', 'duel', 'overlook-court', 'dungeon', 'grey-tithe'] as const;

/** A part of a sheet (`left`, `top`, `width`, `height`), each cell drawn `scale` times over. */
function scaled(from: Sheet, scale: number, left = 0, top = 0, width = from.width, height = from.height): Sheet {
  const sheet = makeSheet(width * scale, height * scale);
  for (let row = 0; row < sheet.height; row++)
    for (let column = 0; column < sheet.width; column++) {
      const cell = (top + Math.floor(row / scale)) * from.width + left + Math.floor(column / scale);
      sheet.cells[row * sheet.width + column] = from.cells[cell] ?? '';
    }
  return sheet;
}

/** Home's scene with its lights lit, as the share picture lays them. */
function litHero(): Sheet {
  const { back, lights } = heroLayers();
  const lit = makeSheet(back.width, back.height);
  lit.cells.forEach((_cell, index) => (lit.cells[index] = lights.cells[index] || back.cells[index] || ''));
  return lit;
}

/** Home's scene, lit, three times its size: the key art without the logo, for a writer to lay their own title over. */
export const pressHero = (): Sheet => scaled(litHero(), 3);

/** The logo four times its size, on nothing, for a writer to set over any picture. */
export const pressLogo = (): Sheet => scaled(logoSheet(), 4);

/**
 * itch.io's cover, 630 by 500: the middle of Overlook's bay, the largest ship and the quay's lanterns, twice its size,
 * the logo over its sky.
 */
export function itchCover(): Sheet {
  const lit = litHero();
  const width = 315;
  const height = 250;
  const cover = scaled(lit, 2, 205, lit.height - height, width, height);
  const logo = scaled(logoSheet(), 2);
  const left = Math.round((cover.width - logo.width) / 2);
  const top = 28;
  for (let row = 0; row < logo.height; row++)
    for (let column = 0; column < logo.width; column++) {
      const ink = logo.cells[row * logo.width + column];
      if (ink) cover.cells[(top + row) * cover.width + left + column] = ink;
    }
  return cover;
}

/**
 * itch.io's page banner, 1200 by 400, shown across the top of the page: Home's bay lit, twice its size, the ships and
 * the quay's lanterns along its foot and the logo twice its size over the sky between them.
 */
export function itchBanner(): Sheet {
  const lit = litHero();
  const banner = scaled(lit, 2, 20, 90, 600, 200);
  const logo = scaled(logoSheet(), 2);
  const left = Math.round((banner.width - logo.width) / 2);
  const top = 36;
  for (let row = 0; row < logo.height; row++)
    for (let column = 0; column < logo.width; column++) {
      const ink = logo.cells[row * logo.width + column];
      if (ink) banner.cells[(top + row) * banner.width + left + column] = ink;
    }
  return banner;
}

export const PRESS_PICTURES: Readonly<Record<string, () => Sheet>> = {
  'press-hero': pressHero,
  'press-logo': pressLogo,
  'itch-cover': itchCover,
  'itch-banner': itchBanner,
  ...Object.fromEntries(PRESS_SCENES.map((name) => [`press-${name}`, () => scaled(SCENES[name]!(), 4)])),
};
