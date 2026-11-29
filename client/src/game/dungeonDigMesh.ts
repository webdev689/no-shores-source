// The Grey Tithe's dig drawn (`dungeonDig.ts` lays it): ship's timber over the ways, the rails and their sleepers,
// carts and spoil, the tools left lying, a caved-in side way, water in its channels and puddles, frost and icicles
// near the dig, and the pit under its tarpaulins with its ropes, stakes and shear legs, the cold light seeping from
// under their edges, the ledgers and crates beside it. Every piece is a turned box in the climate's timber, the
// textures' iron, the rock's own picture or one of the dig's plain colours, lit by the dungeon's lights.
import type { MeshBuilder } from '../models/model.ts';
import { layModel } from './entrances.ts';
import { COLOUR, IRON, face, lookAt } from './dungeonMesh.ts';
import { cellAt, stepOf } from './dungeonCells.ts';
import { ceilingHeights, isCave } from './dungeonCeilings.ts';
import { fixtureMesh } from './dungeonFixtures.ts';
import { FIXTURE } from './dungeonLayout.ts';
import type { StoreyPlane } from './dungeonStoreyPlanes.ts';
import type { PropTable } from '../models/tables.ts';
import { propModel } from '../models/props.ts';
import {
  type DigStorey,
  type Laid,
  LAMP_UNDER_CAP_M,
  LEDGER_PROPS,
  POST_ARM_M,
  POST_LAMP_M,
  type Pit,
  type TimberSet,
} from './dungeonDig.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

/** What the dig is drawn in: the climate's timber, and the pictures of the cell a piece stands on. */
export interface DigLook {
  readonly timber: Picture;
}

const add = (a: Point, b: Point, times = 1): Point => [a[0] + b[0] * times, a[1] + b[1] * times, a[2] + b[2] * times];
const across = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Point): Point => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** A box about `middle` along the three axes `axes` (each a unit, at right angles), `half` of it along each. */
export function turnedBox(
  mesh: MeshBuilder,
  picture: Picture,
  middle: Point,
  axes: readonly [Point, Point, Point],
  half: Point,
): void {
  const corner = (one: number, two: number, three: number) =>
    add(add(add(middle, axes[0], one * half[0]), axes[1], two * half[1]), axes[2], three * half[2]);
  const top =
    middle[2] + Math.abs(axes[0][2] * half[0]) + Math.abs(axes[1][2] * half[1]) + Math.abs(axes[2][2] * half[2]);
  for (const sign of [-1, 1]) {
    const sides: readonly [number, readonly Point[]][] = [
      [0, [corner(sign, -1, -1), corner(sign, 1, -1), corner(sign, 1, 1), corner(sign, -1, 1)]],
      [1, [corner(-1, sign, -1), corner(1, sign, -1), corner(1, sign, 1), corner(-1, sign, 1)]],
      [2, [corner(-1, -1, sign), corner(1, -1, sign), corner(1, 1, sign), corner(-1, 1, sign)]],
    ];
    for (const [axis, corners] of sides) {
      const out = axes[axis] ?? [0, 0, 1];
      face(mesh, picture, corners, [out[0] * sign, out[1] * sign, out[2] * sign], top);
    }
  }
}

/** A beam from `from` to `to`, `wide` across and `deep` up its side, its sides square to the ground where it can. */
export function beam(mesh: MeshBuilder, picture: Picture, from: Point, to: Point, wide: number, deep = wide): void {
  const along = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
  const level = Math.abs(along[2]) > 0.95 ? ([1, 0, 0] as Point) : ([0, 0, 1] as Point);
  const side = unit(across(along, level));
  const up = unit(across(side, along));
  const middle: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  turnedBox(mesh, picture, middle, [along, side, up], [length / 2, wide / 2, deep / 2]);
}

/** A box standing on the floor at (x, y), turned `turn` radians from east, `size` long, wide and high. */
function standing(mesh: MeshBuilder, picture: Picture, [x, y, z]: Point, turn: number, size: Point, tilt = 0) {
  const along: Point = [Math.cos(turn) * Math.cos(tilt), Math.sin(turn) * Math.cos(tilt), Math.sin(tilt)];
  const side: Point = [-Math.sin(turn), Math.cos(turn), 0];
  const up = unit(across(along, side));
  turnedBox(mesh, picture, add([x, y, z], up, size[2] / 2), [along, side, up], [size[0] / 2, size[1] / 2, size[2] / 2]);
}

/** A number from 0 to 1 drawn on from `seed`, the same each time. */
function drawer(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) >>> 0;
    state ^= state >>> 12;
    return (state >>> 0) / 4_294_967_296;
  };
}

/** Lays one storey's dig into `mesh`, from that storey's floor (`plane.layout`). */
export function layDig(mesh: MeshBuilder, plane: StoreyPlane, dig: DigStorey, look: DigLook, props: PropTable): void {
  const { layout } = plane;
  const rock = (x: number, y: number): Picture => {
    const found = lookAt(layout, cellAt(layout, x, y));
    return [found.set, found.wall];
  };
  const setOf = (x: number, y: number) => lookAt(layout, cellAt(layout, x, y)).set;
  for (const set of dig.sets) timberSet(mesh, set, look.timber);
  for (const rail of dig.rails) {
    const [fromX, fromY] = rail.from;
    const [toX, toY] = rail.to;
    const length = Math.hypot(toX - fromX, toY - fromY);
    const [alongX, alongY] = [(toX - fromX) / length, (toY - fromY) / length];
    for (let step = 0.3; step < length; step += 0.6) {
      const [x, y] = [fromX + alongX * step, fromY + alongY * step];
      standing(mesh, look.timber, [x, y, 0.004], Math.atan2(alongX, -alongY), [1.2, 0.2, 0.035]);
    }
    for (const off of [-0.45, 0.45])
      beam(
        mesh,
        IRON,
        [fromX - alongY * off, fromY + alongX * off, 0.06],
        [toX - alongY * off, toY + alongX * off, 0.06],
        0.05,
        0.05,
      );
  }
  for (const channel of dig.channels) {
    const [fromX, fromY] = channel.from;
    const [toX, toY] = channel.to;
    const length = Math.hypot(toX - fromX, toY - fromY);
    const [crossX, crossY] = [-(toY - fromY) / length, (toX - fromX) / length];
    const point = (end: 0 | 1, off: number): Point => [
      (end ? toX : fromX) + crossX * (channel.off + off),
      (end ? toY : fromY) + crossY * (channel.off + off),
      0.015,
    ];
    const water: Picture = [COLOUR.water, setOf(fromX, fromY)];
    face(mesh, water, [point(0, -0.18), point(1, -0.18), point(1, 0.18), point(0, 0.18)], [0, 0, 1], 0.015);
    for (const off of [-0.22, 0.22]) {
      const [from, to] = [point(0, off), point(1, off)];
      beam(mesh, rock(fromX, fromY), [from[0], from[1], 0.03], [to[0], to[1], 0.03], 0.08, 0.06);
    }
  }
  for (const each of dig.laid)
    laid(mesh, each, look.timber, rock(each.at[0], each.at[1]), setOf(each.at[0], each.at[1]));
  for (const fall of dig.falls) caveIn(mesh, fall, look.timber, rock(fall.at[0], fall.at[1]), plane);
  frostOf(mesh, dig, plane);
  if (dig.pit) pit(mesh, dig.pit, look.timber, rock(dig.pit.at[0], dig.pit.at[1]), props);
}

/** A set of ship's timber: a hull's doubled ribs curving in to the cap, or straight posts of a mast cut down under a
 *  length of the mast itself, its iron bands on; boards laid over the cap against the rock, a wedge over each post,
 *  and under it a lantern on its chain where it hangs one. */
function timberSet(mesh: MeshBuilder, set: TimberSet, timber: Picture): void {
  const [x, y] = set.at;
  const out: Point = set.across === 0 ? [1, 0, 0] : [0, 1, 0];
  const way: Point = set.across === 0 ? [0, 1, 0] : [1, 0, 0];
  const point = (spread: number, up: number, along = 0): Point => [
    x + out[0] * spread + way[0] * along,
    y + out[1] * spread + way[1] * along,
    up,
  ];
  for (const sign of [-1, 1]) {
    const foot = set.half * sign;
    if (set.ship === 'ribs') {
      // A rib bends in from its foot to the cap, as a hull's frame does; doubled, as frames are futtocked.
      for (const pair of [-0.13, 0.13]) {
        const bend = [0, 0.45, 0.8, 1].map((share) => point(foot - sign * 0.32 * share * share, share * set.cap, pair));
        for (let part = 0; part < 3; part++) beam(mesh, timber, bend[part]!, bend[part + 1]!, 0.18, 0.22);
      }
      beam(mesh, IRON, point(foot - sign * 0.1, 0.9, -0.25), point(foot - sign * 0.1, 0.9, 0.25), 0.05, 0.05);
    } else {
      beam(mesh, timber, point(foot, 0), point(foot, set.cap), 0.26, 0.26);
      beam(mesh, IRON, point(foot, 1.1, -0.15), point(foot, 1.1, 0.15), 0.3, 0.04);
      beam(
        mesh,
        timber,
        point(foot - sign * 0.15, set.cap - 0.55),
        point(foot - sign * 0.6, set.cap - 0.05),
        0.14,
        0.14,
      );
    }
    standing(mesh, timber, point(foot - sign * 0.05, set.cap + 0.24), 0, [0.25, 0.25, 0.12]);
  }
  const reach = set.ship === 'ribs' ? set.half - 0.15 : set.half + 0.2;
  const capWide = set.ship === 'mast' ? 0.34 : 0.26;
  beam(mesh, timber, point(-reach, set.cap + capWide / 2), point(reach, set.cap + capWide / 2), capWide, capWide);
  if (set.ship === 'mast')
    for (const band of [-0.45, 0.45])
      beam(mesh, IRON, point(band - 0.04, set.cap + 0.17), point(band + 0.04, set.cap + 0.17), 0.37, 0.37);
  for (const board of [-0.6, -0.2, 0.2, 0.6])
    beam(
      mesh,
      timber,
      point(board, set.cap + capWide + 0.03, -0.75),
      point(board, set.cap + capWide + 0.03, 0.75),
      0.3,
      0.05,
    );
  if (set.lamp) fixtureMesh(mesh, [x, y, set.cap - LAMP_UNDER_CAP_M, FIXTURE.lantern]);
}

/** A thing lying on the floor: a cart on its four wheels, heaped with spoil or empty; a pick, a shovel or a bucket
 *  where it fell; a heap of spoil; a puddle under a drip. */
function laid(mesh: MeshBuilder, thing: Laid, timber: Picture, rock: Picture, set: number): void {
  const [x, y] = thing.at;
  const draw = drawer(Math.round(x * 97 + y * 389));
  const along: Point = [Math.cos(thing.turn), Math.sin(thing.turn), 0];
  const side: Point = [-along[1], along[0], 0];
  const point = (forward: number, aside: number, up: number): Point =>
    add(add([x, y, up], along, forward), side, aside);
  switch (thing.kind) {
    case 'cart':
    case 'spoilCart': {
      standing(mesh, timber, point(0, 0, 0.28), thing.turn, [1.2, 0.8, 0.12]);
      for (const end of [-1, 1]) {
        standing(mesh, timber, point(end * 0.56, 0, 0.4), thing.turn, [0.08, 0.8, 0.45]);
        standing(mesh, timber, point(0, end * 0.37, 0.4), thing.turn, [1.2, 0.06, 0.45]);
        standing(mesh, IRON, point(end * 0.4, 0, 0.82), thing.turn, [0.05, 0.84, 0.04]);
        for (const wheel of [-1, 1]) {
          const hub = point(end * 0.38, wheel * 0.43, 0.18);
          beam(mesh, IRON, add(hub, side, -0.03), add(hub, side, 0.03), 0.34, 0.34);
          beam(mesh, IRON, add(hub, side, -0.035), add(hub, side, 0.035), 0.24, 0.48);
        }
      }
      if (thing.kind === 'spoilCart')
        for (let stone = 0; stone < 7; stone++) {
          const size = 0.18 + draw() * 0.22;
          const lie = point((draw() - 0.5) * 0.8, (draw() - 0.5) * 0.45, 0.62 + draw() * 0.18);
          standing(mesh, rock, lie, draw() * Math.PI, [size * 1.3, size, size * 0.8], (draw() - 0.5) * 0.6);
        }
      return;
    }
    case 'pick': {
      beam(mesh, timber, point(-0.45, 0, 0.035), point(0.45, 0, 0.035), 0.045, 0.045);
      beam(mesh, IRON, point(0.42, -0.28, 0.04), point(0.42, 0, 0.05), 0.05, 0.05);
      beam(mesh, IRON, point(0.42, 0, 0.05), point(0.42, 0.28, 0.04), 0.05, 0.05);
      return;
    }
    case 'shovel': {
      beam(mesh, timber, point(-0.5, 0, 0.03), point(0.38, 0, 0.03), 0.04, 0.04);
      beam(mesh, timber, point(-0.52, -0.08, 0.03), point(-0.52, 0.08, 0.03), 0.035, 0.035);
      standing(mesh, IRON, point(0.55, 0, 0.005), thing.turn, [0.32, 0.26, 0.03]);
      return;
    }
    case 'bucket': {
      // Upright one time in two, else tipped on its side where it fell.
      const tipped = draw() < 0.5;
      const axis: Point = tipped ? along : [0, 0, 1];
      const base: Point = tipped ? point(-0.16, 0, 0.15) : point(0, 0, 0);
      const round: readonly [Point, Point] = tipped ? [side, [0, 0, 1]] : [along, side];
      for (let stave = 0; stave < 8; stave++) {
        const turn = (stave / 8) * Math.PI * 2;
        const ring = add(add([0, 0, 0], round[0], Math.cos(turn) * 0.14), round[1], Math.sin(turn) * 0.14);
        beam(mesh, timber, add(base, ring), add(add(base, ring), axis, 0.3), 0.1, 0.025);
      }
      for (const hoop of [0.06, 0.24]) {
        const middle = add(base, axis, hoop);
        beam(mesh, IRON, add(middle, round[0], -0.155), add(middle, round[0], 0.155), 0.02, 0.32);
      }
      return;
    }
    case 'heap': {
      for (let stone = 0; stone < 9; stone++) {
        const size = (0.25 + draw() * 0.35) * thing.size * (stone < 4 ? 1.3 : 0.9);
        const spread = thing.size * (stone < 4 ? 0.7 : 0.4);
        const lie = point((draw() - 0.5) * 2 * spread, (draw() - 0.5) * spread, stone < 4 ? 0 : size * 0.6);
        standing(mesh, rock, lie, draw() * Math.PI, [size * 1.4, size, size * 0.75], (draw() - 0.5) * 0.4);
      }
      return;
    }
    case 'puddle': {
      const points = 10;
      const rim = Array.from({ length: points }, (_none, nth): Point => {
        const turn = (nth / points) * Math.PI * 2 + thing.turn;
        const out = thing.size * (0.6 + 0.4 * draw());
        return [x + Math.cos(turn) * out, y + Math.sin(turn) * out * 0.75, 0.012];
      });
      rim.forEach((point, nth) => {
        const next = rim[(nth + 1) % points] ?? point;
        const corners = [[x, y, 0.012], point, next] as const;
        mesh.tri(
          [COLOUR.water, set],
          corners,
          [0, 0, 1],
          corners.map(([east, south]) => [east / 2, south / 2]),
        );
      });
    }
  }
}

/** A side way caved in: its timber frame, one post leaning and the cap broken in two, rubble heaped into it and
 *  spilling out across the floor, a plank fallen across it. */
function caveIn(
  mesh: MeshBuilder,
  fall: { readonly at: readonly [number, number]; readonly side: number; readonly width: number },
  timber: Picture,
  rock: Picture,
  plane: StoreyPlane,
): void {
  const [east, south] = stepOf(fall.side);
  const inward: Point = [-east, -south, 0];
  const along: Point = [-south, east, 0];
  const draw = drawer(Math.round(fall.at[0] * 31 + fall.at[1] * 131));
  const wallOff = isCave(plane.layout, cellAt(plane.layout, fall.at[0] - east * 0.5, fall.at[1] - south * 0.5))
    ? 0.3
    : 0.08;
  const point = (out: number, aside: number, up: number): Point =>
    add(add([fall.at[0], fall.at[1], up], inward, out + wallOff), along, aside);
  const half = fall.width / 2;
  beam(mesh, timber, point(0, -half, 0), point(0, -half, 2.3), 0.22, 0.22);
  beam(mesh, timber, point(0, half, 0), point(0.35, half - 0.25, 2.1), 0.22, 0.22);
  beam(mesh, timber, point(0, -half - 0.1, 2.38), point(0.2, 0.1, 1.9), 0.24, 0.24);
  beam(mesh, timber, point(0.25, 0.1, 1.75), point(0.1, half + 0.1, 2.15), 0.24, 0.24);
  for (let stone = 0; stone < 16; stone++) {
    const share = draw();
    const size = 0.25 + draw() * 0.45;
    const out = share * 1.6;
    const up = Math.max(0, (1 - share) * 1.7 * draw());
    const lie = point(out, (draw() - 0.5) * fall.width * (1 + share * 0.4), up);
    standing(mesh, rock, lie, draw() * Math.PI, [size * 1.3, size, size * 0.8], (draw() - 0.5) * 0.7);
  }
  beam(mesh, timber, point(0.9, -half - 0.2, 0.08), point(1.2, half * 0.6, 0.35), 0.28, 0.05);
}

/** Frost on the rock near the dig, a hand off the wall (more where a cave's rock bulges), rime along the wall's foot,
 *  and icicles from the roof over it. */
function frostOf(mesh: MeshBuilder, dig: DigStorey, plane: StoreyPlane): void {
  const { layout } = plane;
  const heightOf = ceilingHeights(layout);
  const frost: Picture = [COLOUR.frost, 0];
  for (const patch of dig.frost) {
    const [east, south] = stepOf(patch.side);
    const inward: Point = [-east, -south, 0];
    const along: Point = [-south, east, 0];
    const cell = cellAt(layout, patch.at[0] - east * 0.5, patch.at[1] - south * 0.5);
    const off = isCave(layout, cell) ? 0.24 : 0.02;
    const middle = add(add([patch.at[0], patch.at[1], 0], inward, off), along, patch.shift);
    const draw = drawer(Math.round(middle[0] * 53 + middle[1] * 211));
    // Rime in flecks, thickest at the foot and thinning upward, each a small turned diamond on the rock.
    for (let fleck = 0; fleck < 60; fleck++) {
      const up = patch.height * draw() * draw();
      const centre = add(add(middle, along, (draw() - 0.5) * patch.width), [0, 0, 1], 0.03 + up);
      const size = 0.03 + 0.06 * draw() * (1 - up / Math.max(patch.height, 0.01));
      const turn = draw() * Math.PI;
      const [one, two] = [Math.cos(turn) * size, Math.sin(turn) * size];
      const corner = (across: number, high: number) => add(add(centre, along, across), [0, 0, 1], high);
      face(
        mesh,
        frost,
        [corner(one, two), corner(-two, one), corner(-one, -two), corner(two, -one)],
        inward,
        up + size,
      );
    }
    const foot = add(middle, inward, 0.3);
    face(
      mesh,
      frost,
      [
        add(add(middle, along, -patch.width / 2), [0, 0, 1], 0.01),
        add(add(middle, along, patch.width / 2), [0, 0, 1], 0.01),
        add(add(foot, along, patch.width * 0.4), [0, 0, 1], 0.01),
        add(add(foot, along, -patch.width * 0.4), [0, 0, 1], 0.01),
      ],
      [0, 0, 1],
      0.01,
    );
    const roof = heightOf(cell)(foot[0], foot[1]);
    for (let icicle = 0; icicle < 4; icicle++) {
      const hang = add(foot, along, (draw() - 0.5) * patch.width);
      const long = 0.15 + draw() * 0.45;
      beam(mesh, frost, [hang[0], hang[1], roof + 0.05], [hang[0], hang[1], roof - long], 0.05, 0.05);
      beam(mesh, frost, [hang[0], hang[1], roof - long * 0.9], [hang[0], hang[1], roof - long * 1.15], 0.02, 0.02);
    }
  }
}

/** The pit: a ring of spoil heaped round it; its tarpaulins over it, sagging between the ropes, staked out round it;
 *  the cold light seeping under their edges; shear legs over it with a block and a rope going down under the canvas;
 *  the ledgers on their crates and lectern by it, and a lantern on a post. */
function pit(mesh: MeshBuilder, found: Pit, timber: Picture, rock: Picture, props: PropTable): void {
  const [x, y] = found.at;
  const [halfX, halfY] = found.half;
  const draw = drawer(Math.round(x * 17 + y * 71));
  const rim = (turn: number, out: number, up: number): Point => [
    x + Math.cos(turn) * (halfX + out),
    y + Math.sin(turn) * (halfY + out),
    up,
  ];
  const stones = 28;
  for (let stone = 0; stone < stones; stone++) {
    const turn = (stone / stones) * Math.PI * 2 + draw() * 0.1;
    const size = 0.3 + draw() * 0.3;
    // Gaps left in the ring, so the light under the canvas shows between its stones.
    if (stone % 4 !== 3)
      standing(mesh, rock, rim(turn, 0.45 + draw() * 0.3, 0), turn + Math.PI / 2, [size * 1.5, size, size * 0.6], 0);
  }
  // The cold light seeping out under the canvas, all round its edge: a thin band between the spoil and the canvas.
  const hum: Picture = [COLOUR.hum, 0];
  const ring = 24;
  for (let nth = 0; nth < ring; nth++) {
    const [one, two] = [nth / ring, (nth + 1) / ring].map((share) => share * Math.PI * 2) as [number, number];
    const middle = (one + two) / 2;
    const outward: Point = [Math.cos(middle), Math.sin(middle), 0];
    face(mesh, hum, [rim(one, 0, 0.02), rim(two, 0, 0.02), rim(two, 0, 0.2), rim(one, 0, 0.2)], outward, 0.2);
    face(
      mesh,
      hum,
      [rim(one, 0, 0.013), rim(two, 0, 0.013), rim(two, 0.14, 0.013), rim(one, 0.14, 0.013)],
      [0, 0, 1],
      0.013,
    );
  }
  // Three sheets of canvas over the pit, each drawn up over the frame under it and down to the spoil at its edges,
  // overlapping across the middle.
  const canvas: Picture = [COLOUR.canvas, 0];
  for (const [shift, lift] of [
    [-0.6, 0.62],
    [0, 0.8],
    [0.6, 0.7],
  ] as const) {
    const grid = 4;
    const point = (column: number, row: number): Point => {
      const [east, south] = [column / grid - 0.5, row / grid - 0.5];
      const rise = (1 - 4 * south * south) * Math.sqrt(Math.max(0, 1 - 4 * east * east));
      return [x + (east * 0.9 + shift * 0.92) * halfX, y + south * 2 * halfY, 0.16 + lift * rise];
    };
    // Each quad lit by its own facing, so the canvas reads as drawn up over its frame.
    for (let column = 0; column < grid; column++)
      for (let row = 0; row < grid; row++) {
        const corners = [
          point(column, row),
          point(column + 1, row),
          point(column + 1, row + 1),
          point(column, row + 1),
        ];
        const [first, second, third] = corners as [Point, Point, Point];
        const facing = unit(across(add(second, first, -1), add(third, first, -1)));
        face(mesh, canvas, corners, facing[2] < 0 ? [-facing[0], -facing[1], -facing[2]] : facing, 0.3);
      }
    // Ropes thrown over it, a hand above its face, pulling it down between them.
    for (const row of [1, 3])
      for (let column = 0; column < grid; column++)
        beam(
          mesh,
          [COLOUR.rope, 0],
          add(point(column, row), [0, 0, 1], 0.03),
          add(point(column + 1, row), [0, 0, 1], 0.03),
          0.03,
          0.03,
        );
  }
  // Ropes from the canvas's edge down to stakes driven in round it.
  const rope: Picture = [COLOUR.rope, 0];
  for (let stake = 0; stake < 10; stake++) {
    const turn = (stake / 10) * Math.PI * 2 + 0.2;
    const peg = rim(turn, 1.05, 0);
    const pegTop: Point = [peg[0] + Math.cos(turn) * 0.12, peg[1] + Math.sin(turn) * 0.12, 0.35];
    beam(mesh, timber, peg, pegTop, 0.06, 0.06);
    beam(mesh, rope, rim(turn, -0.1, 0.2), [pegTop[0], pegTop[1], 0.3], 0.025, 0.025);
  }
  // Shear legs over the pit, a block hung from their head and its rope down under the canvas.
  const head: Point = [x, y, 3.0];
  for (const turn of [0.3, 2.4, 4.4]) beam(mesh, timber, rim(turn, 0.6, 0), head, 0.16, 0.16);
  beam(mesh, IRON, [x, y, 2.95], [x, y, 2.6], 0.14, 0.1);
  beam(mesh, rope, [x, y, 2.6], [x, y, 0.2], 0.03, 0.03);
  // The Tithe's ledgers: crates stacked, a book on the top one, and the open ledger on its lectern.
  for (const [model, crateX, crateY, yaw, stacked] of found.crates) {
    const measure = props[model];
    const forged = propModel(props, model);
    if (!measure || !forged) continue;
    const high = measure.max[1] - measure.min[1];
    layModel(mesh, forged, [crateX, crateY, -measure.min[1] + stacked * high], yaw);
    if (stacked === 1) {
      standing(mesh, [COLOUR.bone, 0], [crateX, crateY, high * 2], yaw, [0.34, 0.26, 0.06]);
      standing(mesh, timber, [crateX + 0.03, crateY, high * 2 + 0.06], yaw + 0.1, [0.36, 0.28, 0.05]);
    }
  }
  const [lecternX, lecternY, lecternYaw] = found.lectern;
  const lectern = props[LEDGER_PROPS.lectern];
  const forged = propModel(props, LEDGER_PROPS.lectern);
  if (lectern && forged) {
    layModel(mesh, forged, [lecternX, lecternY, -lectern.min[1]], lecternYaw);
    const top = lectern.max[1] - lectern.min[1] + 0.02;
    for (const leaf of [-1, 1])
      standing(
        mesh,
        [COLOUR.bone, 0],
        [lecternX + Math.cos(lecternYaw) * leaf * 0.15, lecternY + Math.sin(lecternYaw) * leaf * 0.15, top],
        lecternYaw,
        [0.3, 0.38, 0.03],
        leaf * 0.12,
      );
  }
  // A post with an arm out over the lantern it hangs.
  const [lampX, lampY] = found.post;
  const [postX, postY] = [lampX - POST_ARM_M, lampY];
  beam(mesh, timber, [postX, postY, 0], [postX, postY, POST_LAMP_M + 0.85], 0.14, 0.14);
  beam(mesh, timber, [postX, postY, POST_LAMP_M + 0.6], [lampX + 0.05, lampY, POST_LAMP_M + 0.6], 0.08, 0.1);
  fixtureMesh(mesh, [lampX, lampY, POST_LAMP_M, FIXTURE.lantern]);
}
