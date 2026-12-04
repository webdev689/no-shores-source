// The Grey Tithe's dig drawn (`dungeonDig.ts` lays it): ship's timber over the ways, the rails and their sleepers,
// carts and spoil, the tools left lying, a caved-in side way, water in its channels and puddles, frost and icicles
// near the dig, and the pit (`dungeonPitMesh.ts`). Every piece is a turned box in the climate's timber, the
// textures' iron, the rock's own picture or one of the dig's plain colours, lit by the dungeon's lights.
import type { MeshBuilder } from '../models/model.ts';
import { COLOUR, IRON, face, lookAt } from './dungeonMesh.ts';

import { add, beam, digLantern, drawer, SOOT, standing, stone } from './dungeonDigShapes.ts';
import { pitMesh } from './dungeonPitMesh.ts';
import { cellAt, stepOf } from './dungeonCells.ts';
import { ceilingHeights, isCave } from './dungeonCeilings.ts';
import type { StoreyPlane } from './dungeonStoreyPlanes.ts';
import type { PropTable } from '../models/tables.ts';
import {
  type DigStorey,
  type Laid,
  LAMP_UNDER_CAP_M,
  LAUNDER_M,
  SLEEPER_HALF_M,
  type TimberSet,
} from './dungeonDig.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

/** What the dig is drawn in: the climate's timber, and the pictures of the cell a piece stands on. */
export interface DigLook {
  readonly timber: Picture;
}

/** Lays one storey's dig into `mesh`, from that storey's floor (`plane.layout`); nothing where it has none. */
export function layDig(
  mesh: MeshBuilder,
  plane: StoreyPlane,
  dig: DigStorey | undefined,
  look: DigLook,
  props: PropTable,
) {
  if (!dig) return;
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
      standing(mesh, look.timber, [x, y, 0.004], Math.atan2(alongX, -alongY), [SLEEPER_HALF_M * 2, 0.2, 0.035]);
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
    // A timber launder: water running between two planks set on edge, cross-tied over it, its face a hand under
    // their tops so its sheen catches the lamps between them.
    const [fromX, fromY] = channel.from;
    const [toX, toY] = channel.to;
    const length = Math.hypot(toX - fromX, toY - fromY);
    const [alongX, alongY] = [(toX - fromX) / length, (toY - fromY) / length];
    const [crossX, crossY] = [-alongY, alongX];
    const point = (end: 0 | 1, off: number, up: number): Point => [
      (end ? toX : fromX) + crossX * (channel.off + off),
      (end ? toY : fromY) + crossY * (channel.off + off),
      up,
    ];
    const water: Picture = [COLOUR.water, setOf(fromX, fromY)];
    face(
      mesh,
      water,
      [
        point(0, -LAUNDER_M.water, 0.17),
        point(1, -LAUNDER_M.water, 0.17),
        point(1, LAUNDER_M.water, 0.17),
        point(0, LAUNDER_M.water, 0.17),
      ],
      [0, 0, 1],
      0.17,
    );
    for (const off of [-LAUNDER_M.plank, LAUNDER_M.plank])
      beam(mesh, look.timber, point(0, off, 0.12), point(1, off, 0.12), 0.07, 0.24);
    for (let tie = 0.4; tie < length; tie += 1.1) {
      const [x, y] = [fromX + alongX * tie, fromY + alongY * tie];
      const tieAt = (off: number): Point => [x + crossX * (channel.off + off), y + crossY * (channel.off + off), 0.26];
      beam(mesh, look.timber, tieAt(-LAUNDER_M.tie), tieAt(LAUNDER_M.tie), 0.06, 0.05);
    }
  }
  for (const each of dig.laid)
    laid(mesh, each, look.timber, rock(each.at[0], each.at[1]), setOf(each.at[0], each.at[1]));
  for (const fall of dig.falls) caveIn(mesh, fall, look.timber, rock(fall.at[0], fall.at[1]), plane);
  frostOf(mesh, dig, plane);
  if (dig.pit) pitMesh(mesh, dig.pit, look.timber, rock(dig.pit.at[0], dig.pit.at[1]), props);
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
      // A rib rises straight from its foot and turns in ever faster toward the cap, a hull's frame stood on its
      // head; doubled, as frames are futtocked, an iron strap across the pair.
      for (const pair of [-0.12, 0.12]) {
        const bend = Array.from({ length: RIB_BENDS + 1 }, (_none, nth) => {
          const share = nth / RIB_BENDS;
          return point(foot - sign * RIB_IN_M * (1 - Math.sqrt(1 - share * share)), share * set.cap, pair);
        });
        for (let part = 0; part < RIB_BENDS; part++) beam(mesh, timber, bend[part]!, bend[part + 1]!, 0.16, 0.2);
      }
      beam(mesh, SOOT, point(foot, 0.9, -0.24), point(foot, 0.9, 0.24), 0.22, 0.05);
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
  if (set.lamp) digLantern(mesh, [x, y, set.cap - LAMP_UNDER_CAP_M], set.cap);
}

/** How many lengths a rib is bent in, and how far in from its foot its head turns (m). */
const RIB_BENDS = 7;
const RIB_IN_M = 0.62;

/** A cart's wheel at `hub`, its axle along `side`: an iron rim of twelve lengths, four spokes and its hub. */
function cartWheel(mesh: MeshBuilder, hub: Point, side: Point, along: Point): void {
  const rim = (turn: number, radius: number): Point =>
    add(add(hub, along, Math.cos(turn) * radius), [0, 0, 1], Math.sin(turn) * radius);
  for (let length = 0; length < 12; length++) {
    const [one, two] = [length / 12, (length + 1) / 12].map((share) => share * Math.PI * 2) as [number, number];
    beam(mesh, SOOT, rim(one, 0.2), rim(two, 0.2), 0.045, 0.06);
  }
  for (let spoke = 0; spoke < 4; spoke++)
    beam(mesh, SOOT, rim((spoke / 4) * Math.PI * 2, 0.19), rim((spoke / 4) * Math.PI * 2 + Math.PI, 0.19), 0.03, 0.03);
  beam(mesh, SOOT, add(hub, side, -0.05), add(hub, side, 0.05), 0.08, 0.08);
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
      // The body rides high over its axles, so the wheels show under it and out past its sides.
      standing(mesh, timber, point(0, 0, 0.42), thing.turn, [1.2, 0.72, 0.1]);
      for (const end of [-1, 1]) {
        standing(mesh, timber, point(end * 0.56, 0, 0.5), thing.turn, [0.08, 0.72, 0.42]);
        standing(mesh, timber, point(0, end * 0.33, 0.5), thing.turn, [1.2, 0.06, 0.42]);
        standing(mesh, SOOT, point(end * 0.4, 0, 0.9), thing.turn, [0.05, 0.76, 0.04]);
        standing(mesh, SOOT, point(end * 0.62, 0, 0.5), thing.turn, [0.04, 0.78, 0.05]);
        beam(mesh, SOOT, point(end * 0.38, -0.5, 0.22), point(end * 0.38, 0.5, 0.22), 0.05, 0.05);
        for (const wheel of [-1, 1]) cartWheel(mesh, point(end * 0.38, wheel * 0.44, 0.22), side, along);
      }
      if (thing.kind === 'spoilCart')
        for (let piece = 0; piece < 7; piece++) {
          const size = 0.18 + draw() * 0.22;
          const lie = point((draw() - 0.5) * 0.8, (draw() - 0.5) * 0.4, 0.5 + draw() * 0.25);
          stone(mesh, rock, lie, [size * 1.3, size, size * 0.8], draw() * Math.PI, Math.floor(draw() * 1e6));
        }
      return;
    }
    case 'pick': {
      beam(mesh, timber, point(-0.45, 0, 0.035), point(0.45, 0, 0.035), 0.045, 0.045);
      beam(mesh, SOOT, point(0.42, -0.3, 0.03), point(0.42, -0.08, 0.05), 0.04, 0.05);
      beam(mesh, SOOT, point(0.42, -0.08, 0.05), point(0.42, 0.08, 0.05), 0.07, 0.07);
      beam(mesh, SOOT, point(0.42, 0.08, 0.05), point(0.42, 0.3, 0.03), 0.04, 0.05);
      return;
    }
    case 'shovel': {
      beam(mesh, timber, point(-0.5, 0, 0.03), point(0.32, 0, 0.03), 0.04, 0.04);
      beam(mesh, timber, point(-0.52, -0.08, 0.03), point(-0.52, 0.08, 0.03), 0.035, 0.035);
      // An iron blade, dished, its socket up the haft.
      beam(mesh, SOOT, point(0.3, 0, 0.035), point(0.42, 0, 0.03), 0.06, 0.05);
      standing(mesh, SOOT, point(0.57, 0, 0.005), thing.turn, [0.3, 0.24, 0.02]);
      for (const edge of [-1, 1])
        beam(mesh, SOOT, point(0.42, edge * 0.12, 0.04), point(0.72, edge * 0.1, 0.02), 0.02, 0.03);
      return;
    }
    case 'bucket': {
      // Upright one time in two, else tipped on its side where it fell.
      const tipped = draw() < 0.5;
      const axis: Point = tipped ? along : [0, 0, 1];
      const base: Point = tipped ? point(-0.16, 0, 0.16) : point(0, 0, 0);
      const round: readonly [Point, Point] = tipped ? [side, [0, 0, 1]] : [along, side];
      const ring = (turn: number, radius: number, up: number) =>
        add(add(add(base, axis, up), round[0], Math.cos(turn) * radius), round[1], Math.sin(turn) * radius);
      // Staves round it, wider at the mouth than the foot, a bottom in it, two iron hoops and a handle over it.
      const staves = 16;
      for (let stave = 0; stave < staves; stave++) {
        const turn = (stave / staves) * Math.PI * 2;
        beam(mesh, timber, ring(turn, 0.13, 0), ring(turn, 0.155, 0.3), 0.055, 0.022);
        for (const [hoop, radius] of [
          [0.05, 0.138],
          [0.25, 0.155],
        ] as const)
          beam(mesh, SOOT, ring(turn, radius, hoop), ring(turn + (Math.PI * 2) / staves, radius, hoop), 0.03, 0.012);
      }
      const bottom = Array.from({ length: staves }, (_none, stave) => ring((stave / staves) * Math.PI * 2, 0.13, 0.02));
      bottom.forEach((corner, nth) => {
        const next = bottom[(nth + 1) % staves] ?? corner;
        mesh.tri(timber, [add(base, axis, 0.02), corner, next], axis, [
          [0, 0],
          [0.13, 0],
          [0, 0.13],
        ]);
      });
      // The handle stands up over the mouth when upright, and lies along the floor when it is tipped.
      const handle = Array.from({ length: 7 }, (_none, nth) => {
        const turn = (nth / 6) * Math.PI;
        return add(ring(0, 0.16 * Math.cos(turn), 0.3), axis, Math.sin(turn) * (tipped ? 0.05 : 0.16));
      });
      for (let part = 0; part < 6; part++) beam(mesh, SOOT, handle[part]!, handle[part + 1]!, 0.012, 0.012);
      return;
    }
    case 'heap': {
      for (let piece = 0; piece < 9; piece++) {
        const size = (0.25 + draw() * 0.35) * thing.size * (piece < 4 ? 1.3 : 0.9);
        const spread = thing.size * (piece < 4 ? 0.7 : 0.4);
        const lie = point((draw() - 0.5) * 2 * spread, (draw() - 0.5) * spread, piece < 4 ? 0 : size * 0.45);
        stone(mesh, rock, lie, [size * 1.4, size, size * 0.75], draw() * Math.PI, Math.floor(draw() * 1e6));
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
  for (let piece = 0; piece < 22; piece++) {
    const share = draw();
    const size = 0.25 + draw() * 0.45;
    const out = share * 1.6;
    const up = Math.max(0, (1 - share) * 1.7 * draw());
    const lie = point(out, (draw() - 0.5) * fall.width * (1 + share * 0.4), up);
    stone(mesh, rock, lie, [size * 1.3, size, size * 0.8], draw() * Math.PI, Math.floor(draw() * 1e6));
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
