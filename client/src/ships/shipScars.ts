// The holes a fight's balls leave in a ship's hull, drawn where the ship is: each a ragged few blots standing just
// proud of its side, so the harm stays on the hull after the splinters have fallen.
import type { Mark } from './effects.ts';
import type { FeelShip } from './fightFeel.ts';
import type { Point } from '../rules/fightRules.ts';
import { offOf, shipAxes } from './shipAxes.ts';

/** A hole's dark middle and its rim of raw timber splintered out. */
const HOLE = [0.05, 0.04, 0.03] as const;
const RAW_TIMBER = [0.66, 0.5, 0.32] as const;

/** Where a ship's place is drawn, as `ShipPlace` says. */
export interface ShipPlaceLike {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly heading: number;
  readonly pitch: number;
  readonly roll: number;
  readonly scale?: number;
}

/** The holes in each ship's hull, where it is drawn (window metres, heights as drawn, its scale). */
export function scarMarks(
  ships: readonly ({ readonly ship: FeelShip; readonly place: ShipPlaceLike } | null)[],
): Mark[] {
  const marks: Mark[] = [];
  for (const drawn of ships) {
    if (!drawn?.ship.rig) continue;
    const { place } = drawn;
    const axes = shipAxes(place.heading, place.pitch, place.roll);
    const size = place.scale ?? 1;
    drawn.ship.rig.harm.scars.forEach((scar, index) => {
      // A ragged hole: a dark middle in a rim of splintered raw timber, its blots each its own size, standing just
      // proud of its side; the pale rim reads on any paint, a black hull's too.
      for (let blot = 0; blot < 4; blot++) {
        const turn = index * 2.1 + blot * 1.9;
        const spot: Point = [
          scar.at[0] + Math.cos(turn) * scar.size * 0.6 * (blot > 0 ? 1 : 0),
          scar.at[1] + (scar.at[1] >= 0 ? 1 : -1) * scar.size * (blot === 0 ? 0.3 : 0.1),
          scar.at[2] + Math.sin(turn) * scar.size * 0.4 * (blot > 0 ? 1 : 0),
        ];
        const off = offOf(axes, spot);
        marks.push({
          x: place.x + off[0] * size,
          y: place.y + off[1] * size,
          z: place.z + off[2] * size,
          radius: scar.size * (blot === 0 ? 0.8 : 0.45 + ((index + blot) % 3) * 0.1) * size,
          colour: blot === 0 ? HOLE : RAW_TIMBER,
        });
      }
    });
  }
  return marks;
}
