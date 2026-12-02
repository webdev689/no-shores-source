// A derelict's hold's two timber sets, the game's own (archives 1030 and 1031): its ship's planking run fore and aft,
// sea-stained oak in the first and tarred, weathered grey in the second, weed and salt in the seams low down. Each set
// is a dungeon's five: two walls of ceiling planks, the deck planking underfoot, the deck's underside of planks over
// beams, and a trim of heavy timber.
import { planks } from '../boards.ts';
import type { Job, RecipeContext } from '../recipe.ts';
import { Surface } from '../surface.ts';
import { drips, grime, moss } from '../weathering.ts';
import { kitMats } from './thingMats.ts';

/** The hold's sets, by their archive. */
export const HOLD_SETS = [1030, 1031] as const;

/** A record of a hold's set: 0 and 1 walls, 2 the deck underfoot, 3 the deck overhead, 4 the trim. */
export function paintHold(ctx: RecipeContext): Job {
  const { archive, record, width, height, seed } = ctx;
  const tarred = archive === HOLD_SETS[1];
  const mats = kitMats('woodGrey', 'slime', 'moss');
  const index = mats.index;
  const timber = tarred ? index.woodGrey : index.woodDark;
  const surf = new Surface(width, height);
  const base = tarred ? 0.38 : 0.44;
  if (record <= 1) {
    // The ceiling planking inside the frames, run along the picture as the planks run fore and aft.
    planks(surf, { material: timber, seed, dir: 'h', count: 4, joints: 'few', gap: 1, base: base + record * 0.04 });
    moss(surf, { material: index.slime, seed: seed + 1, below: -0.2, joints: 0.35, amount: 0.04 });
    grime(surf, { seed: seed + 2, foot: 0.25, blot: 0.3 });
    drips(surf, { material: index.slime, seed: seed + 3, count: 3, len: 5 });
  } else if (record === 2) {
    planks(surf, { material: timber, seed, dir: 'h', count: 6, gap: 1.2, base, grain: 0.2, crown: 0.4 });
    grime(surf, { seed: seed + 4, foot: 0.05, blot: 0.4 });
  } else if (record === 3) {
    planks(surf, { material: timber, seed, dir: 'v', count: 6, gap: 1, base: base - 0.08 });
    // The beams the deck is laid on, across the planks.
    planks(
      surf,
      { material: index.woodDark, seed: seed + 5, dir: 'h', count: 1, joints: false, base: 0.3 },
      {
        x0: 0,
        y0: Math.round(height * 0.4),
        x1: width,
        y1: Math.round(height * 0.6),
      },
    );
    drips(surf, { material: index.slime, seed: seed + 6, count: 4, len: 3 });
  } else {
    // Heavy timber: one balk's grain along it, checked and dark, never boards.
    planks(surf, {
      material: timber,
      seed,
      dir: 'h',
      count: 1,
      joints: false,
      base: base - 0.05,
      grain: 0.22,
      amp: 0.3,
    });
    grime(surf, { seed: seed + 7, foot: 0.35, blot: 0.25 });
  }
  return { surf, mats, finish: { strength: 0.75 } };
}
