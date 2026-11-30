// The props' surfaces no other archive paints: hammered iron, bone, a plain weave, wax, fired clay and bark. Each tiles
// in both directions, as the dungeon sets do, and stands for its material on any prop, which tints it its own colour.
import type { FinishOptions } from '../finish.ts';
import type { Materials } from '../materials.ts';
import { clamp01, fbm, hash01, smooth, speckle, stream, worley, wrap } from '../noise.ts';
import { cos, sin } from '../portableMath.ts';
import type { Job, RecipeContext } from '../recipe.ts';
import { ellipse, stroke, Surface } from '../surface.ts';
import { cracks } from '../weathering.ts';
import { kitMats } from './thingMats.ts';

/** How each record is finished: the iron, the bone, the weave, the wax, the clay, the bark, the plaster and the
 *  dressed stone. */
const FINISHES: readonly FinishOptions[] = [
  { strength: 1.1, cast: 0.3, occlusion: 0.2, contrast: 0.7 },
  { strength: 0.8, soften: 0.5 },
  { strength: 0.6, soften: 0.5 },
  { strength: 0.6, soften: 1 },
  { strength: 0.9, cast: 0.3, spread: 1.2 },
  { strength: 1.2, cast: 0.6, occlusion: 0.3, spread: 1.2 },
  { strength: 0.4, soften: 1 },
  { strength: 0.8, cast: 0.3, occlusion: 0.15 },
];

/** A record of the props' surfaces: 0 iron, 1 bone, 2 weave, 3 wax, 4 clay, 5 bark, 6 lime plaster, 7 dressed stone. */
export function paintSurface(ctx: RecipeContext): Job {
  const mats = kitMats('iron', 'stone', 'ivory', 'bark', 'adobe', 'plasterWhite');
  const surf = new Surface(ctx.width, ctx.height);
  const { record, seed } = ctx;
  if (record === 0) iron(surf, mats, seed);
  else if (record === 1) bone(surf, mats, seed);
  else if (record === 2) weave(surf, mats, seed);
  else if (record === 3) wax(surf, mats, seed);
  else if (record === 4) clay(surf, mats, seed);
  else if (record === 5) bark(surf, mats, seed);
  else if (record === 6) lime(surf, mats, seed);
  else dressed(surf, mats, seed);
  return { surf, mats, finish: FINISHES[record] ?? FINISHES[0] };
}

/** Wrought iron: hammered into shallow facets, pitted, and bloomed with rust in patches and down from its pits. */
function iron(surf: Surface, mats: Materials, seed: number): void {
  const index = mats.index;
  surf.each((x, y, i) => {
    const cell = worley(seed, x + 0.5, y + 0.5, surf.width, surf.height, 8, 8, 0.9);
    const rim = clamp01((2 * cell.nearest) / Math.max(0.5, cell.nearest + cell.second));
    const slopeX = (hash01(seed, cell.id, 1) - 0.5) * 0.5;
    const slopeY = (hash01(seed, cell.id, 2) - 0.5) * 0.5;
    const bloom = fbm(seed + 1, x, y, surf.width, surf.height, { cells: 3, octaves: 4 });
    const rusty = smooth(0.55, 0.7, bloom);
    surf.material[i] = rusty > 0.5 ? index.rust : index.iron;
    surf.tone[i] =
      (rusty > 0.5 ? 0.35 + (bloom - 0.6) * 0.8 : 0.5) +
      (hash01(seed, cell.id, 3) - 0.5) * 0.14 +
      speckle(seed, x, y) * 0.06;
    surf.relief[i] = slopeX * (x + 0.5 - cell.pointX) + slopeY * (y + 0.5 - cell.pointY) - rim * rim * 0.3;
  });
  const rng = stream(seed + 2);
  for (let k = 0; k < 40; k++) {
    const x = rng.next() * surf.width;
    const y = rng.next() * surf.height;
    const radius = rng.range(0.6, 1.3);
    ellipse(x, y, radius, radius, (placeX, placeY) =>
      surf.put(placeX, placeY, { material: index['iron:dim'], tone: 0.2, relief: -0.8 }),
    );
    // a pit weeps rust down the iron under it
    if (k % 3 === 0)
      stroke(x, y + radius, x + rng.range(-0.6, 0.6), y + radius + rng.range(3, 8), 0.8, 0.3, (placeX, placeY) =>
        surf.put(placeX, placeY, { material: index.rust, tone: 0.4 }),
      );
  }
}

/** Bone: ivory with its grain running one way, fine pores along it, and yellowed in patches. */
function bone(surf: Surface, mats: Materials, seed: number): void {
  const index = mats.index;
  surf.each((x, y, i) => {
    const grain = fbm(seed, x, y, surf.width, surf.height, { cells: 2, octaves: 4, aspect: 16 });
    const aged = fbm(seed + 1, x, y, surf.width, surf.height, { cells: 3, octaves: 3 });
    const yellowed = smooth(0.5, 0.7, aged);
    surf.material[i] = yellowed > 0.5 ? index.parchment : index.ivory;
    surf.tone[i] = 0.55 + (grain - 0.5) * 0.9 - yellowed * 0.12 + speckle(seed, x, y) * 0.05;
    surf.relief[i] = (grain - 0.5) * 1.2;
  });
  const rng = stream(seed + 2);
  for (let k = 0; k < 70; k++) {
    const x = rng.next() * surf.width;
    const y = rng.next() * surf.height;
    stroke(x, y, x, y + rng.range(0.8, 2.5), 0.5, 0.5, (placeX, placeY) =>
      surf.put(placeX, placeY, { material: index['ivory:dim'], tone: 0.3, relief: -0.6 }),
    );
  }
}

/** A plain weave, undyed: warp and weft over and under, each thread its own thickness, slubs here and there, and the
 *  cloth faded faintly in patches. Cloth lays it four times finer, so a picture repeats every 0.4 m: a stronger fade
 *  reads from afar as a grid of quilted squares. The dye is the prop's own, laid over it. */
function weave(surf: Surface, mats: Materials, seed: number): void {
  const index = mats.index;
  surf.each((x, y, i) => {
    const column = Math.floor(x + 0.5);
    const row = Math.floor(y + 0.5);
    const warpOver = ((column + row) & 1) === 0;
    const thread = warpOver ? hash01(seed, column, 1) : hash01(seed, row, 2);
    const slub = warpOver ? hash01(seed + 5, column >> 2, row >> 3) : hash01(seed + 6, column >> 3, row >> 2);
    const fade = fbm(seed + 1, x, y, surf.width, surf.height, { cells: 3, octaves: 3 });
    surf.material[i] = index.parchment;
    surf.tone[i] =
      0.5 +
      (thread - 0.5) * 0.2 +
      (warpOver ? 0.07 : -0.07) +
      (slub > 0.9 ? 0.1 : 0) +
      (fade - 0.5) * 0.06 +
      speckle(seed, x, y) * 0.03;
    surf.relief[i] = 0.4 + thread * 0.3 + (warpOver ? 0.4 : 0);
  });
}

/** Wax: smooth and pale, softly clouded, with runs of drips down it and a few thumb-dents. */
function wax(surf: Surface, mats: Materials, seed: number): void {
  const index = mats.index;
  surf.each((x, y, i) => {
    const cloud = fbm(seed, x, y, surf.width, surf.height, { cells: 3, octaves: 3 });
    surf.material[i] = index.ivory;
    surf.tone[i] = 0.55 + (cloud - 0.5) * 0.3;
    surf.relief[i] = (cloud - 0.5) * 0.6;
  });
  const rng = stream(seed + 1);
  for (let k = 0; k < 12; k++) {
    const x = rng.next() * surf.width;
    const y = rng.next() * surf.height;
    const long = rng.range(10, 26);
    const wide = rng.range(1.6, 3);
    stroke(x, y, x + rng.range(-1, 1), y + long, wide * 0.6, wide, (placeX, placeY, _along, across) => {
      const i = surf.idx(placeX, placeY);
      surf.material[i] = index.ivory;
      surf.tone[i] = 0.68 - Math.abs(across) * 0.12;
      surf.relief[i] = 1 + (1 - Math.abs(across)) * 0.8;
    });
    ellipse(x, y + long, wide * 0.9, wide * 0.8, (placeX, placeY, relU, relV) => {
      const i = surf.idx(placeX, placeY);
      surf.tone[i] = 0.7 - (relU * relU + relV * relV) * 0.1;
      surf.relief[i] = 1.8;
    });
  }
  for (let k = 0; k < 4; k++)
    ellipse(rng.next() * surf.width, rng.next() * surf.height, 3, 2.5, (placeX, placeY, relU, relV) =>
      surf.nudge(placeX, placeY, -(1 - relU * relU - relV * relV) * 0.6),
    );
}

/** Fired clay: rough and grit-flecked, ringed where the wheel turned it, fired darker in patches, and crazed. */
function clay(surf: Surface, mats: Materials, seed: number): void {
  const index = mats.index;
  surf.each((x, y, i) => {
    const fired = fbm(seed, x, y, surf.width, surf.height, { cells: 3, octaves: 4 });
    const ring = sin((Math.PI * 2 * 8 * (y + 0.5)) / surf.height + (fired - 0.5) * 2);
    const grit = hash01(seed + 3, x, y) > 0.94;
    surf.material[i] = fired > 0.62 ? index['adobe:dim'] : index.adobe;
    surf.tone[i] = 0.5 + (fired - 0.5) * 0.8 + ring * 0.1 + (grit ? 0.3 : 0) + speckle(seed, x, y) * 0.1;
    surf.relief[i] = ring * 0.35 + (grit ? 0.6 : 0);
  });
  cracks(surf, { seed: seed + 4, count: 3 });
}

/** The bark's furrows: one every 8 texels, eight across the picture, so the last ridge meets its edge whole. */
const FURROW = 8;

/** Bark: thick ridges running up the trunk, split by dark furrows that wander and fork, flaked across the ridges. */
function bark(surf: Surface, mats: Materials, seed: number): void {
  const index = mats.index;
  surf.each((x, y, i) => {
    const wander = (fbm(seed, x, y, surf.width, surf.height, { cells: 2, octaves: 3, aspect: 3 }) - 0.5) * 12;
    const along = wrap(x + 0.5 + wander, surf.width);
    const furrow = Math.floor(along / FURROW);
    const across = (along - (furrow + 0.5) * FURROW) / (FURROW / 2);
    const crown = Math.sqrt(Math.max(0, 1 - across * across));
    const flake = fbm(seed + 1, x, y, surf.width, surf.height, { cells: 8, octaves: 3, aspect: 4 });
    const deep = crown < 0.35;
    surf.material[i] = deep ? index['bark:dim'] : index.bark;
    surf.tone[i] = deep ? 0.05 + crown * 0.2 : 0.5 + crown * 0.25 + (flake - 0.5) * 0.7 + speckle(seed, x, y) * 0.08;
    surf.relief[i] = crown * 3 + (flake - 0.5) * 0.8;
  });
  const rng = stream(seed + 2);
  for (let k = 0; k < 16; k++) {
    const x = rng.next() * surf.width;
    const y = rng.next() * surf.height;
    const angle = rng.range(-0.3, 0.3);
    stroke(x, y, x + cos(angle) * 3, y + sin(angle) * 3, 0.6, 0.6, (placeX, placeY) => surf.nudge(placeX, placeY, -1));
  }
}

/** Lime plaster: pale and even, a soft cloud of lighter and darker over it, fine sand in it, a few hairline cracks and
 *  pin-holes; quiet at any distance. */
function lime(surf: Surface, mats: Materials, seed: number): void {
  const index = mats.index;
  surf.each((x, y, i) => {
    const cloud = fbm(seed, x, y, surf.width, surf.height, { cells: 2, octaves: 4 });
    surf.material[i] = index.plasterWhite;
    surf.tone[i] = 0.55 + (cloud - 0.5) * 0.16 + (hash01(seed + 1, x, y) - 0.5) * 0.05;
    surf.relief[i] = (cloud - 0.5) * 0.4 + (hash01(seed + 2, x, y) - 0.5) * 0.1;
  });
  const rng = stream(seed + 3);
  for (let k = 0; k < 14; k++)
    surf.put(rng.next() * surf.width, rng.next() * surf.height, {
      material: index.plasterWhite,
      tone: 0.42,
      relief: -0.4,
    });
  cracks(surf, { seed: seed + 4, count: 1 });
}

/** Dressed stone: one face tooled smooth with no joint in it, the chisel's fine strokes running across it in bands,
 *  the stone clouded, and pitted here and there where a grain fell out. */
function dressed(surf: Surface, mats: Materials, seed: number): void {
  const index = mats.index;
  surf.each((x, y, i) => {
    const cloud = fbm(seed, x, y, surf.width, surf.height, { cells: 3, octaves: 4 });
    const band = Math.floor(wrap(y + 0.5, surf.height) / 8);
    const slant = (hash01(seed + 1, band) - 0.5) * 0.8;
    const stroke = sin((Math.PI * 2 * 16 * (x + 0.5 + (y + 0.5) * slant)) / surf.width);
    surf.material[i] = index.stone;
    surf.tone[i] = 0.5 + (cloud - 0.5) * 0.3 + stroke * 0.04 + speckle(seed, x, y) * 0.06;
    surf.relief[i] = (cloud - 0.5) * 0.5 + stroke * 0.12;
  });
  const rng = stream(seed + 2);
  for (let k = 0; k < 24; k++)
    ellipse(
      rng.next() * surf.width,
      rng.next() * surf.height,
      rng.range(0.5, 1.1),
      rng.range(0.5, 1),
      (placeX, placeY) => surf.put(placeX, placeY, { material: index['stone:dim'], tone: 0.3, relief: -0.6 }),
    );
}
