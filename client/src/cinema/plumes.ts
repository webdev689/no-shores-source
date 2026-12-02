// A sign fire's plume and far light: the tall column of smoke an island's camp fire and its beacon send up, drifting
// with the sky's wind and read from the sea kilometres off, by day; and a beacon's fire, past where its tongues read,
// a point of flame that never shrinks below a pixel and a half, with its light on the tower and the yard round it, by
// night. Worked out from the fire's seed and the clock alone, as its flames are (flameParts.ts).
import { flicker } from '../sky/flicker.ts';
import type { Fire, FireParts, Point, Wind } from './flameParts.ts';
import { hashUnit } from './seeded.ts';

import type { Signal } from '../sky/lamps.ts';

export type { Signal };

/** How far off a sign fire's plume and far light are drawn, metres: as far as an island is. */
export const SIGN_READS_M = 20_000;

/** The plume: how many puffs make it, how long each takes from the fire's smoke to its top, how fast it climbs, its
 *  width at the foot and the top, metres, and how much of the wind it drifts with. A beacon's burns pitch, thicker. */
const PLUME = { puffs: 30, lifeS: 34, riseMS: 2.2, fromM: 2.2, toM: 13, pull: 0.5 } as const;
const BEACON_THICKER = 1.3;
/** Where the plume takes over from the fire's own smoke, metres over its base. */
const PLUME_FOOT_M = 5;
/** A beacon's light far off: its reach over the tower and the yard, metres, and its sparks of flame at the basket. */
const BEACON_REACH_M = 26;
const BEACON_SPARKS = 4;

/** The plume's puffs at `seconds` in `wind` (east, south m/s), oldest first, as `fireParts` gives smoke: each climbs
 *  from the foot, widening and thinning, leaning downwind as it rises. */
export function plumePuffs(fire: Fire, seconds: number, wind: Wind): FireParts['smoke'] {
  const { at, seed } = fire;
  const thick = fire.signal === 'beacon' ? BEACON_THICKER : 1;
  const puffs = Array.from({ length: PLUME.puffs }, (_slot, index) => {
    const lived = seconds / PLUME.lifeS + index / PLUME.puffs + hashUnit(seed * 3_571 + index);
    const age = lived % 1;
    const aloft = age * PLUME.lifeS;
    const sway = 1.5 * Math.sin(aloft * 0.31 + index * 1.7);
    const [east, south] = [wind[0] * aloft * PLUME.pull, wind[1] * aloft * PLUME.pull];
    return {
      position: [at[0] + east + sway, at[1] + south - sway * 0.6, at[2] + PLUME_FOOT_M + aloft * PLUME.riseMS] as Point,
      radius: (PLUME.fromM + (PLUME.toM - PLUME.fromM) * Math.sqrt(age)) * thick,
      // Young as the fires' smoke reckons it, so it is drawn in its greys, never its black, and dense enough to read
      // against the sky kilometres off.
      age: 0.15 + age * 0.55,
      opacity: Math.min(1, 0.75 * thick) * Math.min(1, age * 8) * (1 - age) ** 0.8,
      warmth: 0,
    };
  });
  return puffs.sort((first, second) => second.age - first.age);
}

/** A beacon's flame far off: a few sparks at its basket's coals, flickering as its fire does. */
export function beaconSparks(fire: Fire, seconds: number): FireParts['embers'] {
  const strength = flicker(fire.seed, seconds);
  return Array.from({ length: BEACON_SPARKS }, (_slot, index) => {
    const angle = (index / BEACON_SPARKS) * Math.PI * 2;
    const out = fire.sizeM * 0.2;
    return {
      position: [
        fire.at[0] + Math.cos(angle) * out,
        fire.at[1] + Math.sin(angle) * out,
        fire.at[2] + fire.sizeM * (0.3 + 0.15 * index),
      ] as Point,
      brightness: strength * (0.85 + 0.15 * hashUnit(fire.seed + index)),
      texels: 2,
    };
  });
}

/** A beacon's light far off, thrown wide over its tower and its yard, flickering as its fire does. */
export function beaconGlow(fire: Fire, seconds: number): FireParts['glows'][number] {
  return {
    position: [fire.at[0], fire.at[1], fire.at[2] + fire.sizeM * 0.5],
    reach: BEACON_REACH_M,
    strength: flicker(fire.seed, seconds),
  };
}
