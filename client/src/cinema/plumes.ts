// A sign fire's plume and its light: the tall column of smoke an island's camp fire and its beacon send up, drifting
// with the sky's wind and read from the sea kilometres off, pale and lit by the sky by day and from below by its fire
// at night; and a beacon's light on its tower and the yard round it. A beacon seen far off at night is a glowing point
// (islands/isleBeacons.ts). Worked out from the fire's seed and the clock alone, as its flames are (flameParts.ts).
import { flicker } from '../sky/flicker.ts';
import type { Fire, FireParts, Point, Wind } from './flameParts.ts';
import { hashUnit } from './seeded.ts';

import type { Signal } from '../sky/lamps.ts';

export type { Signal };

/** How far off a sign fire's plume and far light are drawn, metres: as far as an island is. */
export const SIGN_READS_M = 20_000;

/** The plume: how many puffs make it, how long each takes from the fire to its top, how fast it climbs (some 300 m in
 *  all, as a signal fire's column stands over the sea), its width at the foot and the top, metres, and how much of the
 *  wind it drifts with. A beacon's burns pitch, thicker. */
const PLUME = { puffs: 56, lifeS: 60, riseMS: 5, fromM: 1.6, toM: 45, pull: 0.35 } as const;
const BEACON_THICKER = 1.3;
/** Where the plume rises from, metres over the fire's base: a sign fire's smoke is its plume alone. */
const PLUME_FOOT_M = 1.5;
/** A beacon's light near: its reach over the tower and the yard, metres. */
const BEACON_REACH_M = 26;
/** How much of its life a puff stays lit from below by its fire at night. */
const FIRELIT_SHARE = 0.35;

/** One puff of a plume: where it is, how wide, how lit by the sky (0 night to 1 day) and from below by its fire, and
 *  how much it covers (0 to 1). */
export interface PlumePuff {
  readonly position: Point;
  readonly radius: number;
  readonly light: number;
  readonly fire: number;
  readonly cover: number;
}

/** The plume's puffs at `seconds` in `wind` (east, south m/s) under a sky `daylight` (0 night to 1 noon), oldest first:
 *  each climbs from the foot, widening and thinning, leaning downwind as it rises; by night those near its fire are lit
 *  from below. */
export function plumePuffs(fire: Fire, seconds: number, wind: Wind, daylight = 1): PlumePuff[] {
  const { at, seed } = fire;
  const thick = fire.signal === 'beacon' ? BEACON_THICKER : 1;
  const puffs = Array.from({ length: PLUME.puffs }, (_slot, index) => {
    const lived = seconds / PLUME.lifeS + index / PLUME.puffs + hashUnit(seed * 3_571 + index);
    const age = lived % 1;
    const aloft = age * PLUME.lifeS;
    const sway = 1.5 * Math.sin(aloft * 0.31 + index * 1.7);
    const [east, south] = [wind[0] * aloft * PLUME.pull, wind[1] * aloft * PLUME.pull];
    return {
      age,
      position: [at[0] + east + sway, at[1] + south - sway * 0.6, at[2] + PLUME_FOOT_M + aloft * PLUME.riseMS] as Point,
      radius: (PLUME.fromM + (PLUME.toM - PLUME.fromM) * Math.sqrt(age)) * thick,
      light: daylight,
      fire: (1 - daylight) * Math.max(0, 1 - age / FIRELIT_SHARE),
      cover: Math.min(1, 0.7 * thick) * Math.min(1, age * 10) * (1 - age) ** 1.2,
    };
  });
  return puffs.sort((first, second) => second.age - first.age).map(({ age: _age, ...puff }) => puff);
}

/** A beacon's light, thrown wide over its tower and its yard, flickering as its fire does. */
export function beaconGlow(fire: Fire, seconds: number): FireParts['glows'][number] {
  return {
    position: [fire.at[0], fire.at[1], fire.at[2] + fire.sizeM * 0.5],
    reach: BEACON_REACH_M,
    strength: flicker(fire.seed, seconds),
  };
}
