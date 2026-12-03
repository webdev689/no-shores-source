// The fire barrels afloat, as DFO floats them: each a dark cask riding the swell where the rules put it, bobbing a
// little on its own beside, so a barrel dropped astern is seen waiting for a ship to come on it.
import type { Mark } from './effects.ts';

/** Each bobs this far up and down (metres) at this rate (radians a second), at a phase of its own. */
export const BARREL_BOB = { heightM: 0.15, rate: 1.7 } as const;
/** It is drawn as a drum this wide (metres, its radius) standing this far over its bob, in pitch-dark timber. */
const BARREL_RADIUS_M = 0.45;
const BARREL_OVER_M = 0.35;
const BARREL_COLOUR: Mark['colour'] = [0.45, 0.2, 0.08];

/** Each barrel's own phase, from its number, so barrels dropped together never bob as one. */
function phaseOf(id: number): number {
  return (id * 2.399) % (2 * Math.PI);
}

/** The marks of the barrels afloat (each its number, then east, south and up, world metres) at `now`, in the window
 *  `view` opens on, heights drawn `shown` times their own and sizes `scale` times: on the drawn swell (`water`, its
 *  height at a window point) where the page has one, else on the rules' own height. */
export function barrelMarks(
  barrels: readonly (readonly [number, number, number, number])[],
  view: { readonly leftM: number; readonly topM: number },
  shown: number,
  now: number,
  water: ((x: number, y: number) => number) | null,
  scale = 1,
): Mark[] {
  return barrels.map(([id, east, south, up]) => {
    const [x, y] = [east - view.leftM, south - view.topM];
    const bob = BARREL_BOB.heightM * Math.sin(now * BARREL_BOB.rate + phaseOf(id));
    const surface = water ? water(x, y) : up;
    return {
      x,
      y,
      z: (surface + bob + BARREL_OVER_M * scale) * shown,
      radius: BARREL_RADIUS_M * scale,
      colour: BARREL_COLOUR,
      shape: 'drum',
      yaw: phaseOf(id),
    };
  });
}
