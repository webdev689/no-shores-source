// The players' breath in the cold of a story mission's last block and its dig: every few seconds a small soft cloud
// leaves each living player's mouth, swells a little and drifts up and ahead as it thins away. Each cloud is lit by the
// dungeon's own lights where it hangs (a mist shows only where light falls on it) and drawn by the sea fight's soft
// puffs (`PuffView`), added over the picture and hidden where the scene stands nearer. Each player breathes at a
// moment of their own, by their number, so a company never breathes in step.
import type { Gpu } from '../gpu.ts';
import type { Mark } from '../ships/effects.ts';
import { PuffView } from '../ships/puffView.ts';
import { cellAt } from './dungeonCells.ts';
import { blockOf } from './dungeonDig.ts';
import { type DungeonLayout, storeyAt } from './dungeonLayout.ts';
import type { Drawer } from './scene.ts';
import { type FighterView, fighterView } from '../rules/fighters.ts';

type Point = readonly [number, number, number];

/** A breath: how many seconds apart, how long one cloud lasts, how high over the feet it leaves the mouth standing
 *  and crouched (under the rules' eye, 1.7 m and 0.8 m), and how far ahead of them, how far it drifts ahead and up as
 *  it lasts (m), its radius as it leaves and at its end (m), how much of the light on it it gives back, and how many
 *  soft puffs it is made of. */
export const BREATH = {
  every: 3.6,
  life: 1.7,
  mouth: { standing: 1.52, crouched: 0.62 },
  ahead: 0.28,
  drift: [0.35, 0.22],
  radius: [0.06, 0.34],
  lit: 0.55,
  puffs: 3,
} as const;
/** One's own breath seen in first person: how much lower and further ahead it forms than another's (m), and how much
 *  smaller, so it shows at the foot of the view and never fills it. */
export const OWN_BREATH = { lower: 0.5, ahead: 0.55, size: 0.6 } as const;

/** A player who breathes: where their feet stand, the way they face (radians clockwise from north) and their number;
 *  whether they crouch, and whether it is the player's own breath seen from their own eyes. */
export interface Breather {
  readonly feet: Point;
  readonly facing: number;
  readonly number: number;
  readonly crouched?: boolean;
  readonly firstPerson?: boolean;
}

/** No one breathing: the same list every frame out of the cold, so none is made. */
export const NO_BREATH: readonly Breather[] = [];

/** The living players a frame shows breathing in `layout`: the player's own fighter (`player` their number, seen from
 *  their own eyes when `firstPerson`) and every other's seen; none (nothing made) unless the player stands in the
 *  cold, the only place breath is seen. */
export function breathersOf(
  layout: DungeonLayout,
  own: FighterView | null,
  player: number,
  others: ReadonlyMap<number, { readonly fighter: Float64Array | null }>,
  firstPerson: boolean,
): readonly Breather[] {
  if (!own || !coldAir(layout, [own.x, own.y, own.z])) return NO_BREATH;
  const seen = [...others].flatMap(([number, other]) =>
    other.fighter ? [{ view: fighterView(other.fighter), number, mine: false }] : [],
  );
  return [{ view: own, number: player, mine: true }, ...seen]
    .filter(({ view }) => view.health > 0)
    .map(({ view, number, mine }) => ({
      feet: [view.x, view.y, view.z],
      facing: view.facing,
      number,
      crouched: view.crouched,
      firstPerson: mine && firstPerson,
    }));
}

/** Whether the air is cold enough to see breath at feet: in a story mission's last block, its dig's. */
export function coldAir(layout: DungeonLayout, [x, y, z]: Point): boolean {
  const last = (layout.mission?.squares.length ?? 0) - 1;
  if (last < 0) return false;
  const cell = storeyAt(layout, z) * layout.columns * layout.rows + cellAt(layout, x, y);
  return blockOf(layout, cell) === last;
}

/** The breath clouds hanging at `time` (seconds), as soft puffs lit by `lightAt` (the dungeon's light at a point). */
export function breathMarks(
  layout: DungeonLayout,
  breathers: readonly Breather[],
  time: number,
  lightAt: (point: Point) => readonly [number, number, number],
): Mark[] {
  const marks: Mark[] = [];
  for (const { feet, facing, number, crouched, firstPerson } of breathers) {
    if (!coldAir(layout, feet)) continue;
    // Each player's own moment in the cycle, by their number's golden share.
    const since = (time + ((number * 0.618034) % 1) * BREATH.every) % BREATH.every;
    if (since > BREATH.life) continue;
    const share = since / BREATH.life;
    const [aheadX, aheadY] = [Math.sin(facing), -Math.cos(facing)];
    // One's own, seen from one's own eyes, forms lower and further out, and smaller, so it never fills the view.
    const [lower, further, size] = firstPerson ? [OWN_BREATH.lower, OWN_BREATH.ahead, OWN_BREATH.size] : [0, 0, 1];
    const out = BREATH.ahead + further + BREATH.drift[0] * Math.sqrt(share);
    const mouth = crouched ? BREATH.mouth.crouched : BREATH.mouth.standing;
    const middle: Point = [
      feet[0] + aheadX * out,
      feet[1] + aheadY * out,
      feet[2] + mouth - lower + BREATH.drift[1] * share,
    ];
    const light = lightAt(middle);
    const fade = Math.sin(Math.PI * Math.min(1, share * 1.6)) * (1 - share);
    const radius = (BREATH.radius[0] + (BREATH.radius[1] - BREATH.radius[0]) * Math.sqrt(share)) * size;
    for (let puff = 0; puff < BREATH.puffs; puff++) {
      const turn = puff * 2.1 + number;
      const spread = radius * 0.35;
      marks.push({
        x: middle[0] + Math.cos(turn) * spread,
        y: middle[1] + Math.sin(turn) * spread,
        z: middle[2] + (puff - 1) * spread * 0.4,
        radius: radius * (1 - puff * 0.15),
        colour: [
          Math.min(1, light[0]) * BREATH.lit,
          Math.min(1, light[1]) * BREATH.lit,
          Math.min(1, light[2]) * BREATH.lit,
        ],
        alpha: fade,
        blend: 'glow',
      });
    }
  }
  return marks;
}

/** Draws the breath over the dungeon's picture: one `Drawer` a frame, made only once a cloud hangs. */
export class DungeonBreath {
  private readonly gpu: Gpu;
  private puffs: PuffView | null = null;

  constructor(gpu: Gpu) {
    this.gpu = gpu;
  }

  /** The drawer for this frame's `marks`, seen from `eye`; none while no breath hangs. */
  drawer(marks: readonly Mark[], eye: Point): Drawer | null {
    if (marks.length === 0) return null;
    const puffs = (this.puffs ??= new PuffView(this.gpu));
    return {
      drawInto: () => undefined,
      overWater: (encoder, target, fromEye, depth) => {
        puffs.set(marks, { fromEye, eye });
        puffs.drawOver(encoder, target, depth);
      },
    };
  }
}
