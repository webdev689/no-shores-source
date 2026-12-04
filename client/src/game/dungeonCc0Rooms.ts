// The owner's CC0 picks worn by a dungeon's rooms (`dungeonCc0.ts`), each over a piece the rules already lay: a
// mural's panel carved with a relief, a corner's statue the kneeling knight or the demon on his own pedestal, a relic
// the chalice or the vase turning over its plinth, the mines' waterfall turning a mill wheel, a chandelier's iron ring
// hanging, dropping and lying, a toppled pillar's drums cut from the broken pillar, a leaning wall the ruined wall and
// a scaffold the timber pier as each stands and tips, and rubble heaped of the mossy rocks. Each is kept inside the
// box it dresses; what breaks up, a candle and a smashed piece stay drawn as they were.
import type { MeshBuilder } from '../models/model.ts';
import {
  CC0_PART,
  CC0_UP,
  cc0Back,
  type Cc0,
  type Cc0Piece,
  cc0Cross,
  cc0Draw,
  cc0Fit,
  cc0Lay,
  cc0Module,
  cc0Pictures,
  cc0Ways,
  type Motion,
  type Picture,
  type Point,
  type Slice,
} from './dungeonCc0.ts';
import { cc0Cap } from './dungeonCc0Sights.ts';
import { wornBy } from './dungeonDressShapes.ts';
import type { Box, DungeonLayout, StyleKey } from './dungeonLayout.ts';
import type { CollapseLaid, StatueLayout } from './dungeonPieces.ts';
import { sideWay } from './dungeonShapes.ts';

/** A module's own ways laid as they are. */
const SQUARE: readonly [Point, Point, Point] = [[1, 0, 0], [0, 1, 0], CC0_UP];
const flat = ([x, y]: readonly [number, number]): Point => [x, y, 0];
const share = (value: number) => Math.min(1, Math.max(0, value));
/** The look a piece's pictures are worn in: its set and its stone's record. */
type Look = { readonly set: number; readonly wall: number };

/** The reliefs a mural's panel may be carved with, by its style; one drawn from none (its motif) and these. */
const RELIEFS: Partial<Record<StyleKey, readonly string[]>> = {
  crypt: ['cc0.relief.slab', 'cc0.relief.ogre'],
  halls: ['cc0.relief.slab', 'cc0.relief.ogre'],
  sanctum: ['cc0.relief.slab', 'cc0.relief.ogre'],
  chalk: ['cc0.relief.slab', 'cc0.relief.ogre'],
  barrow: ['cc0.relief.slab', 'cc0.relief.ogre', 'cc0.relief.aurochs'],
  caverns: ['cc0.relief.aurochs'],
};
/** A mural's panel (`dungeonDress.ts`): its frame's width and how far its relief stands proud of it at most (m). */
const RELIEF = { frame: 0.12, proud: 0.24 } as const;

/** A mural's panel, on its wall's face at its foot (`a` along it, `b` up, `c` out into the room), as half long and as
 *  high as it is and standing `proud` of its wall. */
export interface Panel {
  readonly origin: Point;
  readonly a: Point;
  readonly b: Point;
  readonly c: Point;
  readonly half: number;
  readonly high: number;
  readonly proud: number;
}

/** A mural's relief, carved on its panel inside its frame, in its middle and pressed shallow, drawn by where the panel
 *  stands from its style's reliefs or its own motif. False, laying nothing, for a motif or a pack that lacks it. */
export function cc0Relief(mesh: MeshBuilder, cc0: Cc0 | null, style: StyleKey, panel: Panel, look: Look): boolean {
  const picks = RELIEFS[style] ?? [];
  const drawn = Math.floor(cc0Draw(panel.origin[0], panel.origin[1], 3) * (picks.length + 1));
  const module = cc0Module(cc0, picks[drawn - 1] ?? '');
  if (!cc0 || !module) return false;
  const { origin, a, b, c, half, high, proud } = panel;
  const corner = (along: number, up: number, out: number) =>
    [0, 1, 2].map((axis) => origin[axis]! + a[axis]! * along + b[axis]! * up + c[axis]! * out);
  const [one, two] = [
    corner(-half + RELIEF.frame, RELIEF.frame, proud),
    corner(half - RELIEF.frame, high - RELIEF.frame, proud + RELIEF.proud),
  ];
  const [x, y, z] = [0, 1, 2].map((axis) => [Math.min(one[axis]!, two[axis]!), Math.max(one[axis]!, two[axis]!)]);
  const box: Box = [x![0]!, y![0]!, x![1]!, y![1]!, z![0]!, z![1]!];
  cc0Lay(mesh, module, cc0Fit(module, box, cc0Ways(cc0Back(c)), { press: [1] }), cc0Pictures(cc0, look));
  return true;
}

/** The figure a corner's statue is, by its style, its own pedestal standing for its plinth. */
const STATUES: Partial<Record<StyleKey, string>> = {
  crypt: 'cc0.statue.kneeling',
  halls: 'cc0.statue.kneeling',
  barrow: 'cc0.statue.kneeling',
  sanctum: 'cc0.statue.demon',
  cells: 'cc0.statue.demon',
};

/** A statue as its style's figure on his own pedestal, filling the solid the rules stand it in from its floor up,
 *  square to the room as the solid is and facing the nearest of the four ways to where it faces. False, laying
 *  nothing, for a style with none or a pack that lacks it. */
export function cc0Statue(
  mesh: MeshBuilder,
  cc0: Cc0 | null,
  style: StyleKey,
  statue: StatueLayout,
  floor: number,
  look: Look,
): boolean {
  const module = cc0Module(cc0, STATUES[style] ?? '');
  if (!cc0 || !module) return false;
  const [minX, minY, maxX, maxY, top] = statue.solid;
  const [forwardX, forwardY] = statue.facing;
  const ahead: Point =
    Math.abs(forwardX) > Math.abs(forwardY) ? [Math.sign(forwardX), 0, 0] : [0, Math.sign(forwardY), 0];
  const box: Box = [minX, minY, maxX, maxY, statue.at[2] - floor, top - floor];
  cc0Lay(mesh, module, cc0Fit(module, box, cc0Ways(cc0Back(ahead))), cc0Pictures(cc0, look));
  return true;
}

/** The relic a style's is, where one of the picks is its kind: the sanctum's chalice and the barrow's grave vase. */
const RELICS: Partial<Record<StyleKey, string>> = { sanctum: 'cc0.relic.1', barrow: 'cc0.relic.2' };
/** How far from its middle and how high over its plinth a relic stands at most (m). */
const RELIC = { half: 0.22, high: 0.4 } as const;

/** A relic as its style's pick resting on its plinth's top at `rest`, turned `turn` (radians) about its middle.
 *  False, laying nothing, for a style with none or a pack that lacks it. */
export function cc0Relic(mesh: MeshBuilder, cc0: Cc0 | null, style: StyleKey, rest: Point, turn: number, look: Look) {
  const module = cc0Module(cc0, RELICS[style] ?? '');
  if (!cc0 || !module) return false;
  const box: Box = [-RELIC.half, -RELIC.half, RELIC.half, RELIC.half, 0, RELIC.high];
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const motion: Motion = { origin: rest, x: [cos, sin, 0], y: [-sin, cos, 0], z: CC0_UP };
  cc0Lay(mesh, module, cc0Fit(module, box, SQUARE), cc0Pictures(cc0, look), motion);
  return true;
}

/** A mill wheel under a waterfall: its radius, how far out from the wall its rim keeps, how deep it sinks into the
 *  floor and how far along the wall it reaches each way, all within the falling sheet (`FALLS_HALF_M`) (m). */
const WHEEL = { radius: 1.1, off: 0.2, sunk: 0.1, half: 1.0 } as const;

/** Each mines' waterfall's mill wheel (`cc0.mill.wheel`), stood under its falling sheet with its axle along its wall,
 *  its foot in the pool's floor, turned `turned` of a whole turn, its side toward the wall going down with the water.
 *  False, laying nothing, where none falls or the pack lacks it. */
export function cc0Wheels(mesh: MeshBuilder, layout: DungeonLayout, turned: number, cc0: Cc0 | null): boolean {
  const wheel = cc0Module(cc0, 'cc0.mill.wheel');
  if (!cc0 || !wheel) return false;
  let laid = false;
  for (const space of layout.spaces ?? []) {
    const falls = space.sights?.spectacle;
    const { style, trim } = wornBy(layout, space.floor);
    if (falls?.kind !== 'falls' || style !== 'mines') continue;
    const [wayX, wayY] = sideWay(falls.wall);
    const out: Point = [-wayX, -wayY, 0];
    const along = cc0Cross(CC0_UP, out);
    const middle = [(falls.from[0] + falls.to[0]) / 2, (falls.from[1] + falls.to[1]) / 2] as const;
    const reach = WHEEL.off + WHEEL.radius;
    const axle: Point = [
      middle[0] + out[0] * reach,
      middle[1] + out[1] * reach,
      falls.foot + WHEEL.radius - WHEEL.sunk,
    ];
    const box: Box = [-WHEEL.radius, -WHEEL.half, WHEEL.radius, WHEEL.half, -WHEEL.radius, WHEEL.radius];
    const angle = -turned * Math.PI * 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const motion: Motion = {
      origin: axle,
      x: [out[0] * cos, out[1] * cos, -sin],
      y: along,
      z: [out[0] * sin, out[1] * sin, cos],
    };
    cc0Lay(mesh, wheel, cc0Fit(wheel, box, SQUARE), cc0Pictures(cc0, { set: trim[0], wall: trim[1] }), motion);
    laid = true;
  }
  return laid;
}

/** The chandelier's iron ring (`cc0.chandelier.ring`): the radius its candles stand at, how high its iron's lowest
 *  stands over its foot, and how high its frame reaches under its chains (module metres). Its candles are the page's
 *  own, set where their flames burn (`candleTips`). */
const RING = { candles: 0.86, low: 0.24, frame: 0.8 } as const;
/** A ring lies on the floor this high, and its snapped chains lie coiled in it this wide each way and this high (m). */
const LYING = { over: 0.03, coil: [0.35, 0.3, 0.06] } as const;

/** How far a chandelier has dropped (m), how far it has buckled on landing (0 to 1) and the slope it lies at. */
export interface RingFall {
  readonly down: number;
  readonly lying: number;
  readonly tilt: number;
}

/** A chandelier's ring as the iron ring, its candles' ring `ringM` across from its middle, inside its box as it
 *  hangs from its chains (cut at its vault), dropping as they snap, and lying on its side tilted as `fall` says with
 *  its chains coiled in it. The height its chains reach as it hangs, a chain on from there to its hook the caller's;
 *  null, laying nothing, while the pack lacks it. */
export function cc0Ring(mesh: MeshBuilder, cc0: Cc0 | null, collapse: CollapseLaid, ringM: number, fall: RingFall) {
  const ring = cc0Module(cc0, 'cc0.chandelier.ring');
  if (!cc0 || !ring) return null;
  const [minX, minY, maxX, maxY, bottom] = collapse.box;
  const [floor, ceiling] = [collapse.crushed[4], collapse.crushed[5]];
  const [x, y] = [(minX + maxX) / 2, (minY + maxY) / 2];
  const scale = ringM / RING.candles;
  const [wax, pictures] = [CC0_PART('wax'), cc0Pictures(cc0, { set: 0, wall: 0 })];
  const pictureOf = (part: number) => (part === wax ? null : pictures(part));
  const axes: Cc0Piece['axes'] = [
    [scale, 0, 0],
    [0, scale, 0],
    [0, 0, scale],
  ];
  if (fall.lying <= 0) {
    const foot = bottom - RING.low * scale;
    const cut: Slice = { axis: 2, from: ring.bounds[2], to: (ceiling - foot) / scale };
    const box: Box = [minX, minY, maxX, maxY, bottom, ceiling];
    const piece: Cc0Piece = { module: ring.name, origin: [x, y, foot], axes, box, slices: [cut] };
    cc0Lay(mesh, ring, piece, pictureOf, { origin: [0, 0, -fall.down], x: [1, 0, 0], y: [0, 1, 0], z: CC0_UP });
    return Math.min(ceiling, foot + ring.bounds[5] * scale);
  }
  const foot = floor + LYING.over - RING.low * scale;
  const top = foot + RING.frame * scale;
  const frame: Slice = { axis: 2, from: ring.bounds[2], to: RING.frame };
  const piece: Cc0Piece = {
    module: ring.name,
    origin: [x, y, foot],
    axes,
    box: [minX, minY, maxX, maxY, floor, top],
    slices: [frame],
  };
  // Buckled, it lies turned about its lower edge, lifted on one side as the iron band's ring is (`chandelier`).
  const turn = Math.atan(Math.abs(fall.tilt) * fall.lying) * Math.sign(fall.tilt);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const pivot: Point = [x - Math.sign(fall.tilt) * ringM, y, floor];
  const motion: Motion = {
    origin: [pivot[0] - cos * pivot[0] + sin * pivot[2], 0, pivot[2] - sin * pivot[0] - cos * pivot[2]],
    x: [cos, 0, sin],
    y: [0, 1, 0],
    z: [-sin, 0, cos],
  };
  cc0Lay(mesh, ring, piece, pictureOf, motion);
  const coil = cc0Module(cc0, 'cc0.chain.coil');
  const [wide, deep, high] = LYING.coil;
  if (coil)
    cc0Lay(mesh, coil, cc0Fit(coil, [x - wide, y - deep, x + wide, y + deep, floor, floor + high], SQUARE), pictures);
  return top;
}

/** A toppled pillar's drum, `drum` of `drums` from its foot, as that share of the broken pillar's length
 *  (`cc0.pillar.segment`) from `low` to `high` in its fall's frame (along it, across it, up its length), moved by
 *  `motion` into the dungeon, its ends where it broke capped in raw stone. False, laying nothing, while the pack
 *  lacks it. */
export function cc0Drum(
  mesh: MeshBuilder,
  cc0: Cc0 | null,
  look: Look,
  motion: Motion,
  [low, high]: readonly [Point, Point],
  [drum, drums]: readonly [number, number],
): boolean {
  const pillar = cc0Module(cc0, 'cc0.pillar.segment');
  if (!cc0 || !pillar) return false;
  const [from, to] = [pillar.bounds[2], pillar.bounds[5]];
  // The head's drum reaches past the top so its top's faces, whose middles lie on it, are kept.
  const cut: Slice = {
    axis: 2,
    from: from + ((to - from) * drum) / drums,
    to: drum === drums - 1 ? to + 1e-6 : from + ((to - from) * (drum + 1)) / drums,
  };
  const box: Box = [low[0], low[1], high[0], high[1], low[2], high[2]];
  const piece = cc0Fit(pillar, box, SQUARE, { slices: [cut], stretch: [2] });
  cc0Lay(mesh, pillar, piece, cc0Pictures(cc0, look), motion);
  const raw: Picture = [look.set, look.wall];
  if (drum > 0) cc0Cap(mesh, raw, piece, pillar, cut, -1, motion);
  if (drum < drums - 1) cc0Cap(mesh, raw, piece, pillar, cut, 1, motion);
  return true;
}

/** The styles whose scaffolds are the mines' timber pier: the rules lay one only in the mines and the caverns
 *  (crates/dungeon/src/collapses.rs), and the caverns' stays the page's own. */
const PIER_STYLES: readonly StyleKey[] = ['mines'];

/** A leaning wall as the ruined wall (`cc0.wall.ruin`), a stretch of it as long for its height as the wall stands, its
 *  face out over its fall and its cut ends capped; or, in the mines, a scaffold as the timber pier
 *  (`cc0.mine.scaffold`) stretched to its frame; from `low` to `high` in its fall's frame (along it from its foot's
 *  outer edge, across it, up), moved by `motion` as it stands and tips. False, laying nothing, for another style's
 *  scaffold or a pack that lacks its pick. */
export function cc0Leaning(
  mesh: MeshBuilder,
  cc0: Cc0 | null,
  masonry: boolean,
  [style, look]: readonly [StyleKey, Look],
  motion: Motion,
  [low, high]: readonly [Point, Point],
): boolean {
  const module = cc0Module(cc0, masonry ? 'cc0.wall.ruin' : PIER_STYLES.includes(style) ? 'cc0.mine.scaffold' : '');
  if (!cc0 || !module) return false;
  const box: Box = [low[0], low[1], high[0], high[1], low[2], high[2]];
  if (!masonry) {
    cc0Lay(mesh, module, cc0Fit(module, box, SQUARE, { stretch: [0, 1, 2] }), cc0Pictures(cc0, look), motion);
    return true;
  }
  // Its own length across the fall, its thickness back toward the wall it leaned from, so its face is the room's.
  const ways: readonly [Point, Point, Point] = [[0, 1, 0], [-1, 0, 0], CC0_UP];
  const [least, most] = [module.bounds[0], module.bounds[3]];
  const long = ((high[1] - low[1]) / (high[2] - low[2])) * (module.bounds[5] - module.bounds[2]);
  const cut: Slice | null = long < most - least ? { axis: 0, from: -long / 2, to: long / 2 } : null;
  const fit = cut
    ? { slices: [cut], by: 2 as const, press: [1 as const] }
    : { stretch: [0 as const], by: 2 as const, press: [1 as const] };
  const piece = cc0Fit(module, box, ways, fit);
  // Its second stone's band stays its wall's: the book a falling wall is drawn from holds that.
  const [stoneAlt, stone] = [CC0_PART('stoneAlt'), CC0_PART('stone')];
  const pictures = cc0Pictures(cc0, look);
  cc0Lay(mesh, module, piece, (part) => pictures(part === stoneAlt ? stone : part), motion);
  if (cut) for (const end of [-1, 1] as const) cc0Cap(mesh, [look.set, look.wall], piece, module, cut, end, motion);
  return true;
}

/** A rubble heap in its own measure (`dungeonRubble.ts`): where a point of it lies, along its corridor from its near
 *  end, across from its one wall and up; how long and wide it is, its floor and top, where its crack opens across it,
 *  whether its corridor goes on before and after it, how long since it was cleared (s, null standing), its number
 *  among the breakables and its stone. */
export interface Heap {
  readonly place: (along: number, across: number, up: number) => Point;
  readonly length: number;
  readonly width: number;
  readonly floor: number;
  readonly top: number;
  readonly crack: readonly [number, number];
  readonly open: readonly [boolean, boolean];
  readonly seconds: number | null;
  readonly index: number;
  readonly picture: Picture;
}

/** The rocks a heap is made of, the mossy rocks' and the stones'. */
const ROCKS = ['cc0.rubble.1', 'cc0.rubble.2', 'cc0.rubble.4', 'cc0.rubble.5', 'cc0.rubble.3'] as const;
/** A heap's courses from its floor up, by how many rocks lie each side of its crack in each; how far each course
 *  stands back from the one under it, how far a rock overlaps the next course up (of a course's height), how high one
 *  lies at most once cleared and how far along its corridor one may be thrown (m). */
const HEAP = { courses: [2, 1, 1], back: 0.22, overlap: 0.15, spill: 0.25, thrown: 1.6 } as const;
const GRAVITY = 9.8;

/** Rubble across a corridor heaped of the pack's rocks, a few each side of its crack, wall to wall and up to its top,
 *  each course standing back from the one under it; cleared, the top courses fall first, each tumbling out along the
 *  corridor where it goes on, to lie low. False, laying nothing, while the pack lacks every rock. */
export function cc0Heap(mesh: MeshBuilder, cc0: Cc0 | null, heap: Heap): boolean {
  const rocks = ROCKS.flatMap((name) => cc0Module(cc0, name) ?? []);
  if (rocks.length === 0) return false;
  const { place, length, width, floor, top, crack, open, seconds, index, picture } = heap;
  const high = (top - floor) / HEAP.courses.length;
  let nth = 0;
  HEAP.courses.forEach((count, course) => {
    const back = course * HEAP.back;
    const sides = [
      [0, crack[0]],
      [crack[1], width],
    ] as const;
    for (const [from, to] of sides)
      for (let rock = 0; rock < count; rock++) {
        nth++;
        const draw = (salt: number) => cc0Draw(index, nth, salt);
        const module = rocks[Math.floor(draw(1) * rocks.length)] ?? rocks[0]!;
        const across = [from + ((to - from) * rock) / count, from + ((to - from) * (rock + 1)) / count] as const;
        const [bottom, head] = [floor + course * high, Math.min(top, floor + (course + 1 + HEAP.overlap) * high)];
        const size = [length - 2 * back, across[1] - across[0], head - bottom] as const;
        const [first, side, up] = [length / 2, (across[0] + across[1]) / 2, (bottom + head) / 2];
        const delay = ((HEAP.courses.length - 1 - course) / HEAP.courses.length) * 0.3 + draw(2) * 0.08;
        const flown = Math.max(0, (seconds ?? 0) - delay);
        const spill = Math.min(HEAP.spill, size[2] / 3);
        const rest = floor + spill / 2;
        const landS = Math.sqrt((2 * Math.max(0, up - rest)) / GRAVITY);
        const fallen = seconds === null ? 0 : landS > 0 ? share(flown / landS) : 1;
        // Thrown along the corridor only the way it goes on, and never past a closed end.
        const thrown = (draw(3) - 0.5) * 2 * HEAP.thrown;
        const reach = size[0] / 2;
        const ends = [open[0] ? -Infinity : reach, open[1] ? Infinity : length - reach] as const;
        const lies = Math.min(ends[1], Math.max(ends[0], first + ((thrown > 0 ? open[1] : open[0]) ? thrown : 0)));
        const along = first + (lies - first) * fallen;
        const tall = size[2] + (spill - size[2]) * fallen;
        const middle = Math.max(rest, up - 0.5 * GRAVITY * flown * flown);
        const corners = [
          place(along - size[0] / 2, side - size[1] / 2, middle - tall / 2),
          place(along + size[0] / 2, side + size[1] / 2, middle + tall / 2),
        ];
        const [one, two] = corners as [Point, Point];
        const box: Box = [
          Math.min(one[0], two[0]),
          Math.min(one[1], two[1]),
          Math.max(one[0], two[0]),
          Math.max(one[1], two[1]),
          Math.max(floor, one[2]),
          two[2],
        ];
        const ways = cc0Ways(flat(sideWay(Math.floor(draw(4) * 4))));
        cc0Lay(mesh, module, cc0Fit(module, box, ways, { stretch: [0, 1, 2] }), () => picture);
      }
  });
  return true;
}
