// The dust a breaking wall or a smashed prop throws up: soft see-through puffs among the fight's marks, each a round
// pixel picture (markSprites.ts, as a gun's smoke is laid) turned to the eye, densest at its middle, swelling and
// thinning to nothing cell by cell as the break settles, stone's paler than wood's. The dungeon's drawers and a
// patrol's (game/patrolBreakables.ts) lay what is breaking now (`BREAK_DUST`); the fight's marks lay it each frame.
import { layRuns, type Ramp, rampOf } from './markSprites.ts';
import { sprite } from './spellPixels.ts';
import { seeded } from '../seeded.ts';

type Point = readonly [number, number, number];

/** A breakable as its dust needs it (game/dungeonBreakables.ts `BreakableShown`): its kind (`BREAKABLE`), its box, its
 *  number and how far it has fallen (null standing). */
export interface Breaking {
  readonly kind: number;
  readonly solid: readonly [number, number, number, number, number, number];
  readonly index: number;
  readonly fallen: number | null;
}

/** How many puffs a wall and a prop throw, how far out they drift and how high they rise over the break (m), their
 *  width as thrown and as they end (m), and how much they cover at most. */
const PUFFS = { wall: 22, prop: 9 } as const;
const DRIFT_M = 1.2;
const RISE_M = 0.6;
const WIDTH_M = [0.25, 0.9] as const;
const COVER = 0.7;
/** Stone's dust and wood's or clay's, from a puff's thin rim to its dense middle. */
const STONE_DUST: Ramp = rampOf('#8a857b', '#a8a296', '#c4beb1', '#d8d3c7');
export const WOOD_DUST: Ramp = rampOf('#6e604e', '#8c7b65', '#a8977f', '#bcae98');
/** A puff: a round picture nine cells across, its middle densest and its rim ragged. */
export const PUFF = sprite(9, 9, (across, up) => {
  const out = Math.hypot(across, up) + (((across * 7 + up * 13) & 3) - 1.5) * 0.25;
  return out <= 1.6 ? 3 : out <= 2.8 ? 2 : out <= 3.7 ? 1 : out <= 4.4 ? 0 : -1;
});

/** The kinds that throw a wall's cloud (game/dungeonBreakables.ts `BREAKABLE`): a wall, rubble and all that comes
 *  down; and of those, the one whose dust is wood's, a scaffold, the last kind with dust: a Crossing's lever, wheel
 *  and flood after it raise none. */
const CLOUDED = new Set([0, 4, 5, 6, 7, 8]);
const SCAFFOLD = 8;

/** What is breaking now, which the fight's marks lay over the dungeon each frame; none outside one. */
export const BREAK_DUST: { shown: readonly Breaking[] } = { shown: [] };

/** Each breaking thing's dust, as see-through puffs facing the eye, into `out` (the marks' floats). */
export function layBreakDust(out: number[], eye: Point, shown: readonly Breaking[] = BREAK_DUST.shown): void {
  const across: [number, number, number] = [0, 0, 0];
  const upright: [number, number, number] = [0, 0, 0];
  for (const { kind, solid, index, fallen } of shown) {
    if (fallen === null || fallen >= 1 || kind > SCAFFOLD) continue;
    const draw = seeded(3_331 + index * 7);
    const wall = CLOUDED.has(kind);
    const [minX, minY, maxX, maxY, bottom, top] = solid;
    for (let puff = 0; puff < (wall ? PUFFS.wall : PUFFS.prop); puff += 1) {
      // Each puff starts a little after the break, so the cloud rolls out rather than appearing whole.
      const share = Math.max(0, Math.min(1, (fallen - draw() * 0.25) / 0.75));
      const turn = draw() * Math.PI * 2;
      const [startX, startY] = [minX + (maxX - minX) * draw(), minY + (maxY - minY) * draw()];
      const middle: Point = [
        startX + Math.sin(turn) * DRIFT_M * Math.sqrt(share) * draw(),
        startY - Math.cos(turn) * DRIFT_M * Math.sqrt(share) * draw(),
        bottom + (wall ? (top - bottom) * 0.25 : 0.2) + RISE_M * share * draw(),
      ];
      const opacity = COVER * (1 - share) * Math.min(1, share * 10);
      if (opacity <= 0.01) continue;
      const cell = (WIDTH_M[0] + (WIDTH_M[1] - WIDTH_M[0]) * Math.sqrt(share)) / PUFF.width;
      const [toX, toY] = [middle[0] - eye[0], middle[1] - eye[1]];
      const apart = Math.hypot(toX, toY);
      [across[0], across[1]] = apart > 1e-6 ? [(-toY / apart) * cell, (toX / apart) * cell] : [cell, 0];
      upright[2] = cell;
      // Its cells thin away as it settles, so it frays rather than fading as one sheet.
      const kept = Math.min(1, 1.4 * (1 - share));
      const ramp = wall && kind !== SCAFFOLD ? STONE_DUST : WOOD_DUST;
      layRuns(out, PUFF, ramp, kept, middle, across, upright, Math.min(COVER, opacity * 1.5));
    }
  }
}
