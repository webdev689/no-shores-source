// The dust a breaking wall or a smashed prop throws up, drawn as the horses' hoof dust is (combat/hoofDust.ts): soft
// see-through puffs among the fight's marks, each swelling and thinning to nothing as the break settles, stone's paler
// than wood's. The dungeon's drawers lay what is breaking now (`BREAK_DUST`); the fight's marks lay it each frame.
import { quadOut } from '../combat/markSprites.ts';
import { randomFromSeed } from '../models/random.ts';
import { BREAKABLE, type BreakableShown } from './dungeonBreakables.ts';

type Point = readonly [number, number, number];

/** How many puffs a wall and a prop throw, how far out they drift and how high they rise over the break (m), their
 *  width as thrown and as they end (m), and how much they cover at most. */
const PUFFS = { wall: 22, prop: 9 } as const;
const DRIFT_M = 1.2;
const RISE_M = 0.6;
const WIDTH_M = [0.25, 0.9] as const;
const COVER = 0.55;
/** Stone's dust and wood's or clay's. */
const STONE_DUST = [0.66, 0.63, 0.57] as const;
const WOOD_DUST = [0.56, 0.49, 0.4] as const;
const CORNERS = [-1, 1, 1, -1] as const;

/** What is breaking now, which the fight's marks lay over the dungeon each frame; none outside one. */
export const BREAK_DUST: { shown: readonly BreakableShown[] } = { shown: [] };

/** Each breaking thing's dust, as see-through quads facing the eye, into `out` (the marks' floats). */
export function layBreakDust(out: number[], eye: Point, shown: readonly BreakableShown[] = BREAK_DUST.shown): void {
  const across: [number, number, number] = [0, 0, 0];
  const upright: [number, number, number] = [0, 0, 0];
  for (const { kind, solid, index, fallen } of shown) {
    if (fallen === null || fallen >= 1) continue;
    const draw = randomFromSeed(3_331 + index * 7).next;
    const wall = kind === BREAKABLE.wall;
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
      const half = (WIDTH_M[0] + (WIDTH_M[1] - WIDTH_M[0]) * Math.sqrt(share)) / 2;
      const [toX, toY] = [middle[0] - eye[0], middle[1] - eye[1]];
      const apart = Math.hypot(toX, toY);
      [across[0], across[1]] = apart > 1e-6 ? [(-toY / apart) * half, (toX / apart) * half] : [half, 0];
      upright[2] = half;
      quadOut(out, middle, across, upright, CORNERS, wall ? STONE_DUST : WOOD_DUST, opacity);
    }
  }
}
