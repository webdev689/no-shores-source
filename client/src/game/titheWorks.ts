// The Grey Tithe's works round a story mission's cave mouth on the Downs (`entranceFacades.ts` lays the mouth): a
// timber head-frame over the way in with its sheave, a winch on its trestles beside it, the rope run up over the
// sheave and down to a bucket hung over the mouth; lanterns on poles along the way out; carts heaped with spoil and
// the spoil heap they tip onto; a tally board of the loads, notched in fives; and the guards' post, a fire ringed with
// stones and the stools round it. Drawn only, in the mouth's rock, the climate's timber and the iron, laid in the
// door's own frame on the ground under each point; the lanterns and the fire light the ground round them at night.
import { coalsFire, type FirePlace, lanternLamp, type LampPlace } from '../sky/lamps.ts';
import { COLOUR, IRON } from './dungeonMesh.ts';
import { meshBuilder } from '../models/model.ts';
import { block, type FacadeDoor, facadeFrame, type FacadeLook, type Frame } from './entranceFacades.ts';

type Point = readonly [number, number, number];

/** Where the works stand in the door's frame, metres across the door (to its right as one faces it), out from it
 *  and up: the head-frame's legs and its beam's height, the winch, the bucket, the lanterns, the carts, the heap, the
 *  tally board and the guards' fire with its stools. Every piece stands clear of the way out of the mouth. */
export const WORKS = {
  headFrame: { across: 2.7, out: 3.2, high: 5.4, sheave: 0.55 },
  winch: { across: 4.6, out: 4.6 },
  bucket: { out: 3.2, bottom: 2.6 },
  lanterns: [
    [-3.4, 2.4],
    [3.4, 6.4],
    [-2.6, 9.5],
    [2.6, 12.5],
  ],
  lanternHigh: 2.6,
  carts: [
    [5.6, 1.4, 0.2],
    [-6.2, 6.8, 1.3],
  ],
  heap: { across: -9.5, out: 3.5, wide: 3.4 },
  tally: { across: 4.2, out: 1.2 },
  fire: { across: -5.2, out: 10.5 },
} as const;

/** The ground under a world point (x, y), its height (m); null where none is known. */
export type WorksGround = (x: number, y: number) => number | null;

/** `frame` laid on the land: every point's height over the ground under it rather than over the door's foot, so each
 *  piece of the works sits where it stands, the land rising and falling round the mouth as the rules allow. */
export function onGround(
  frame: Frame,
  door: FacadeDoor,
  origin: readonly [number, number],
  ground?: WorksGround,
): Frame {
  if (!ground) return frame;
  return {
    ...frame,
    at: (across, out, up) => {
      const [x, y] = frame.at(across, out, 0);
      return frame.at(across, out, up + (ground(x + origin[0], y + origin[1]) ?? door.middle[2]) - door.middle[2]);
    },
  };
}

/** The works' lamps and the guards' fire, in the world, round a mouth whose door is `door`, over `ground`. */
export function worksLights(
  door: FacadeDoor,
  ground?: WorksGround,
): { readonly lamps: LampPlace[]; readonly fires: FirePlace[] } {
  const { at } = onGround(facadeFrame(meshBuilder(), door, [0, 0]), door, [0, 0], ground);
  const lamps = WORKS.lanterns.map(([across, out]) => lanternLamp(at(across, out, WORKS.lanternHigh - 0.2), 0.3));
  const fire = coalsFire(at(WORKS.fire.across, WORKS.fire.out, 0.25), 0.7, 0.2);
  return { lamps, fires: [fire] };
}

/** A square post from (across, out) on the ground up to `high`, `half` its half width. */
const post = (frame: Frame, look: FacadeLook, across: number, out: number, high: number, half = 0.12) =>
  block(frame, look.timber, [across - half, out - half, 0], [across + half, out + half, high]);

/** A leaning leg from one point to another, as a column of short blocks stepping between them. */
function leg(frame: Frame, look: FacadeLook, from: Point, to: Point, half = 0.13): void {
  const steps = 8;
  for (let step = 0; step < steps; step++) {
    const [one, two] = [step / steps, (step + 1) / steps];
    const mix = (share: number, axis: number) => (from[axis] ?? 0) + ((to[axis] ?? 0) - (from[axis] ?? 0)) * share;
    const [across, out] = [mix((one + two) / 2, 0), mix((one + two) / 2, 1)];
    block(
      frame,
      look.timber,
      [across - half, out - half, mix(one, 2)],
      [across + half, out + half, mix(two, 2) + 0.02],
    );
  }
}

/** Lays the Tithe's works round the mouth into the frame. */
export function layWorks(frame: Frame, look: FacadeLook): void {
  const { headFrame, winch, bucket } = WORKS;
  // The head-frame: two pairs of legs leaning in over the way, a beam across their heads, the sheave between.
  for (const side of [-1, 1]) {
    for (const lean of [-1, 1]) {
      const foot: Point = [side * headFrame.across, headFrame.out + lean * 1.1, 0];
      leg(frame, look, foot, [side * (headFrame.across - 0.4), headFrame.out + lean * 0.2, headFrame.high]);
    }
    block(
      frame,
      look.timber,
      [side * headFrame.across - 0.6, headFrame.out - 1.0, 1.6],
      [side * headFrame.across + 0.6, headFrame.out + 1.0, 1.75],
    );
  }
  block(
    frame,
    look.timber,
    [-headFrame.across - 0.2, headFrame.out - 0.2, headFrame.high],
    [headFrame.across + 0.2, headFrame.out + 0.2, headFrame.high + 0.3],
  );
  for (let spoke = 0; spoke < 10; spoke++) {
    const turn = (spoke / 10) * Math.PI * 2;
    const [across, up] = [Math.cos(turn) * headFrame.sheave, headFrame.high + 0.95 + Math.sin(turn) * headFrame.sheave];
    block(
      frame,
      IRON,
      [across - 0.06, headFrame.out - 0.05, up - 0.06],
      [across + 0.06, headFrame.out + 0.05, up + 0.06],
    );
  }
  block(
    frame,
    IRON,
    [-0.06, headFrame.out - 0.08, headFrame.high + 0.3],
    [0.06, headFrame.out + 0.08, headFrame.high + 0.95],
  );
  // The rope: down from the sheave to the bucket over the mouth, and across from the sheave to the winch's drum.
  // Rope in the timber's picture: the land's book has no plain rope colour.
  const rope = look.timber;
  block(frame, rope, [-0.02, bucket.out - 0.02, bucket.bottom + 0.5], [0.02, bucket.out + 0.02, headFrame.high + 0.95]);
  leg(
    frame,
    look,
    [headFrame.sheave, headFrame.out, headFrame.high + 1.0],
    [winch.across - 0.3, winch.out, 1.05],
    0.02,
  );
  // The bucket: staves round under two hoops, its bail up to the rope.
  for (let stave = 0; stave < 8; stave++) {
    const turn = (stave / 8) * Math.PI * 2;
    const [across, out] = [Math.cos(turn) * 0.26, bucket.out + Math.sin(turn) * 0.26];
    block(
      frame,
      look.timber,
      [across - 0.07, out - 0.07, bucket.bottom],
      [across + 0.07, out + 0.07, bucket.bottom + 0.45],
    );
  }
  for (const hoop of [0.08, 0.36])
    block(
      frame,
      IRON,
      [-0.33, bucket.out - 0.33, bucket.bottom + hoop],
      [0.33, bucket.out + 0.33, bucket.bottom + hoop + 0.04],
    );
  // The winch: a drum on two trestles, its crank, the rope wound on it.
  for (const end of [-0.7, 0.7]) {
    for (const lean of [-0.35, 0.35]) post(frame, look, winch.across + end, winch.out + lean, 1.15, 0.07);
    block(
      frame,
      look.timber,
      [winch.across + end - 0.08, winch.out - 0.45, 0.9],
      [winch.across + end + 0.08, winch.out + 0.45, 1.0],
    );
  }
  block(
    frame,
    look.timber,
    [winch.across - 0.75, winch.out - 0.22, 0.85],
    [winch.across + 0.75, winch.out + 0.22, 1.29],
  );
  block(frame, IRON, [winch.across + 0.78, winch.out - 0.03, 1.02], [winch.across + 0.84, winch.out + 0.03, 1.5]);
  block(frame, IRON, [winch.across + 0.78, winch.out - 0.03, 1.44], [winch.across + 1.15, winch.out + 0.03, 1.5]);
  // Lanterns on poles along the way out, each on an arm, its glass glowing.
  for (const [across, out] of WORKS.lanterns) {
    post(frame, look, across, out, WORKS.lanternHigh + 0.4, 0.08);
    const glass = WORKS.lanternHigh - 0.2;
    block(frame, IRON, [across - 0.14, out - 0.14, glass + 0.18], [across + 0.14, out + 0.14, glass + 0.24]);
    block(frame, [COLOUR.glow, 0], [across - 0.1, out - 0.1, glass - 0.16], [across + 0.1, out + 0.1, glass + 0.18]);
    block(frame, IRON, [across - 0.13, out - 0.13, glass - 0.22], [across + 0.13, out + 0.13, glass - 0.16]);
  }
  for (const [across, out, turn] of WORKS.carts) cart(frame, look, across, out, turn);
  heap(frame, look, WORKS.heap.across, WORKS.heap.out, WORKS.heap.wide);
  tally(frame, look);
  guardFire(frame, look);
}

/** A cart of spoil on four iron wheels, turned `turn` radians in the frame, its rock heaped over its sides. */
function cart(frame: Frame, look: FacadeLook, across: number, out: number, turn: number): void {
  const [cosine, sine] = [Math.cos(turn), Math.sin(turn)];
  const point = (forward: number, aside: number): [number, number] => [
    across + forward * cosine - aside * sine,
    out + forward * sine + aside * cosine,
  ];
  for (let along = -0.6; along <= 0.61; along += 0.3) {
    const [x, y] = point(along, 0);
    block(frame, look.timber, [x - 0.18, y - 0.42, 0.32], [x + 0.18, y + 0.42, 0.95]);
  }
  for (const [forward, aside] of [
    [-0.45, -0.46],
    [0.45, -0.46],
    [-0.45, 0.46],
    [0.45, 0.46],
  ] as const) {
    const [x, y] = point(forward, aside);
    block(frame, IRON, [x - 0.17, y - 0.04, 0.0], [x + 0.17, y + 0.04, 0.38]);
  }
  for (let stone = 0; stone < 6; stone++) {
    const [x, y] = point(-0.5 + frame.draw(), (frame.draw() - 0.5) * 0.6);
    const size = 0.14 + frame.draw() * 0.12;
    block(frame, look.wall, [x - size, y - size, 0.9], [x + size, y + size * 0.8, 1.05 + size]);
  }
}

/** The spoil heap: broken rock tipped in a long ridge, its biggest stones at its foot. */
function heap(frame: Frame, look: FacadeLook, across: number, out: number, wide: number): void {
  for (let stone = 0; stone < 70; stone++) {
    const share = Math.sqrt(frame.draw());
    const height = (1 - share) * wide * 0.5;
    const reach = share * wide;
    const turn = frame.draw() * Math.PI * 2;
    const [x, y] = [across + Math.cos(turn) * reach * 1.3, out + Math.sin(turn) * reach * 0.8];
    const size = 0.12 + frame.draw() * 0.22 + share * 0.12;
    block(
      frame,
      look.wall,
      [x - size, y - size * 0.8, Math.max(0, height - size)],
      [x + size, y + size * 0.8, height + size * 0.6],
    );
  }
}

/** The tally board: a board on two posts, the loads notched on it in fives, each five struck through. */
function tally(frame: Frame, look: FacadeLook): void {
  const { across, out } = WORKS.tally;
  for (const side of [-0.55, 0.55]) post(frame, look, across + side, out, 1.75, 0.06);
  block(frame, look.timber, [across - 0.7, out - 0.03, 0.95], [across + 0.7, out + 0.03, 1.65]);
  for (let row = 0; row < 3; row++)
    for (let five = 0; five < (row === 2 ? 2 : 4); five++) {
      const left = across - 0.6 + five * 0.3;
      const up = 1.5 - row * 0.2;
      for (let notch = 0; notch < 4; notch++)
        block(
          frame,
          IRON,
          [left + notch * 0.045, out + 0.03, up - 0.13],
          [left + notch * 0.045 + 0.015, out + 0.04, up],
        );
      block(frame, IRON, [left - 0.02, out + 0.04, up - 0.075], [left + 0.17, out + 0.05, up - 0.055]);
    }
}

/** The guards' fire: logs crossed on its embers in a ring of stones, and three stools round it. */
function guardFire(frame: Frame, look: FacadeLook): void {
  const { across, out } = WORKS.fire;
  for (let stone = 0; stone < 9; stone++) {
    const turn = (stone / 9) * Math.PI * 2;
    const [x, y] = [across + Math.cos(turn) * 0.6, out + Math.sin(turn) * 0.6];
    block(frame, look.wall, [x - 0.13, y - 0.13, 0], [x + 0.13, y + 0.13, 0.2]);
  }
  block(frame, [COLOUR.glow, 0], [across - 0.3, out - 0.3, 0], [across + 0.3, out + 0.3, 0.08]);
  block(frame, look.timber, [across - 0.45, out - 0.07, 0.08], [across + 0.45, out + 0.07, 0.2]);
  block(frame, look.timber, [across - 0.07, out - 0.45, 0.15], [across + 0.07, out + 0.45, 0.27]);
  for (const turn of [0.4, 2.3, 4.2]) {
    const [x, y] = [across + Math.cos(turn) * 1.5, out + Math.sin(turn) * 1.5];
    block(frame, look.timber, [x - 0.2, y - 0.2, 0], [x + 0.2, y + 0.2, 0.45]);
  }
}

/** The ground the works stand on, in the door's frame (metres across and out, as `WORKS` lays them): from the spoil
 *  heap's far side to the winch's, and from behind the door to past the last lantern; and how far past it every way
 *  nothing grows, so no tree's crown, bush or rock reaches over a piece and the head-frame stands against the sky. */
export const WORKS_GROUND = { across: [-11.5, 6.5], out: [-2, 13.5], margin: 7 } as const;

/** A rectangle of ground (west, north, east, south). */
type Area = readonly [number, number, number, number];

/** The works' doors laid so far, each its ground's test and the area round it, kept for nature to grow round. */
const CLEARINGS = new Map<string, { readonly holds: (x: number, y: number) => boolean; readonly area: Area }>();
const LISTENERS = new Set<(area: Area) => void>();

/** Whether (x, y) lies in a works' ground and its margin, in the door's frame `door`. */
export function worksHold(door: FacadeDoor, x: number, y: number): boolean {
  const [outX, outY] = door.out;
  const [offX, offY] = [x - door.middle[0], y - door.middle[1]];
  const [across, out] = [-outY * offX + outX * offY, outX * offX + outY * offY];
  const { margin } = WORKS_GROUND;
  return (
    across >= WORKS_GROUND.across[0] - margin &&
    across <= WORKS_GROUND.across[1] + margin &&
    out >= WORKS_GROUND.out[0] - margin &&
    out <= WORKS_GROUND.out[1] + margin
  );
}

/** Keeps the ground round a mouth's works clear of nature, from the first time its door is laid: each listener
 *  (`onWorksCleared`) hears the area to grow again. */
export function clearForWorks(door: FacadeDoor): void {
  const key = `${door.middle[0].toFixed(2)},${door.middle[1].toFixed(2)}`;
  if (CLEARINGS.has(key)) return;
  const reach = Math.hypot(Math.max(...WORKS_GROUND.across.map(Math.abs)), Math.max(...WORKS_GROUND.out.map(Math.abs)));
  const far = reach + WORKS_GROUND.margin;
  const [x, y] = door.middle;
  const area: Area = [x - far, y - far, x + far, y + far];
  CLEARINGS.set(key, { holds: (atX, atY) => worksHold(door, atX, atY), area });
  for (const listener of LISTENERS) listener(area);
}

/** Whether nature keeps off (x, y) for a mouth's works. */
export function clearedForWorks(x: number, y: number): boolean {
  for (const { holds, area } of CLEARINGS.values())
    if (x >= area[0] && x <= area[2] && y >= area[1] && y <= area[3] && holds(x, y)) return true;
  return false;
}

/** Forgets every works' ground: an island's coordinates are its own, so one left behind keeps none of the next's. */
export function forgetWorksCleared(): void {
  CLEARINGS.clear();
}

/** Hears each area a mouth's works clear from now on; the returned call stops hearing. */
export function onWorksCleared(listener: (area: Area) => void): () => void {
  LISTENERS.add(listener);
  return () => LISTENERS.delete(listener);
}
