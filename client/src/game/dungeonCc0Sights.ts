// The owner's CC0 picks worn by a great space's sights (`dungeonGrandeur.ts`), each where the rules already lay its
// piece: a toppled colossus as the armoured giant fallen on its back, its legs and body cut where the rules broke
// them and its head lying off its neck; a Chasm's piers in the great bridge's banded column, and its stones' decks
// cut from a bridge's span over its arch, the twin-arch bridge's railed deck or a rope bridge's planks; a lake's
// crystals and its shore's rocks from the cave picks; a buried city's broken columns the round broken pillar. Each is
// kept inside the box it dresses (`dungeonCc0.ts`).
import type { MeshBuilder } from '../models/model.ts';
import {
  CC0_UP,
  cc0Back as back,
  type Cc0,
  type Cc0Piece,
  cc0Bounds,
  cc0Count,
  cc0Cross as cross,
  cc0Draw,
  cc0Fit,
  cc0Lay,
  cc0Module,
  cc0Moved,
  cc0Point,
  cc0Ways as waysOf,
  type Motion,
  type Picture,
  type Point,
  type Slice,
} from './dungeonCc0.ts';
import type { Box, StyleKey } from './dungeonLayout.ts';
import type { ModuleMesh } from './dungeonModules.ts';
import type { ColossusLaid } from './dungeonPieces.ts';
import { facet, seeded, sideWay } from './dungeonShapes.ts';

const flat = ([x, y]: readonly [number, number]): Point => [x, y, 0];

/** How far into a broken end's hollow its raw cap stands (module metres), and how much of the end's breadth it
 *  covers. */
const CAP = { into: 0.04, covers: 0.92 } as const;

/** What a worn piece's faces wear: its parts' pictures and the raw stone of where it broke; and the triangles its
 *  space may still lay, spent as each piece is laid, one it cannot afford drawn as it was. */
export interface Worn {
  readonly pictureOf: (part: number) => Picture;
  readonly raw: Picture;
  readonly budget: { left: number };
}

/** The most triangles the picks lay in one great space, under the 40,000 it may add to the frame, its broken ends'
 *  caps and a worn chandelier's chain spared. */
export const CC0_SPACE_TRIANGLES = 36_000;

/** Whether a piece of `count` triangles fits what its space may still lay, spending them if it does. */
function afford(worn: Worn, count: number): boolean {
  if (worn.budget.left < count) return false;
  worn.budget.left -= count;
  return true;
}

/** A toppled colossus as the armoured giant (`cc0.colossus.*`), but the idol's and the engine's, which keep their
 *  own shapes: the feet left on its plinth cut from it standing, its legs and its body cut from it fallen on its back,
 *  each scaled to the length its part lies, its spine on the part's middle and kept inside its box, each broken end
 *  capped in raw stone; and its head, cut off at the jaw, lying on its side, its crown toward the way it fell and its
 *  face to its front. The plinth stays the caller's. False, laying nothing, for a colossus that stands or a pack that
 *  lacks one of the three. */
export function cc0Colossus(mesh: MeshBuilder, cc0: Cc0 | null | undefined, colossus: ColossusLaid, worn: Worn) {
  if (colossus.standing || colossus.figure === 'idol' || colossus.figure === 'engine') return false;
  const standing = cc0Module(cc0, 'cc0.colossus.standing');
  const fallen = cc0Module(cc0, 'cc0.colossus.fallen');
  const head = cc0Module(cc0, 'cc0.colossus.head');
  if (!standing || !fallen || !head) return false;
  const [start, length] = [fallen.bounds[1], fallen.bounds[4] - fallen.bounds[1]];
  const tall = standing.bounds[5] - standing.bounds[2];
  const lyingOf = (from: number, to: number): Slice => ({
    axis: 1,
    from: start + from * length,
    to: start + to * length,
  });
  const legs = colossus.parts.find((part) => part.kind === 'legs' && part.up !== null);
  const legsBounds = cc0Bounds(fallen, legs ? [lyingOf(legs.from, legs.to)] : []);
  const spine = (legsBounds[0]! + legsBounds[3]!) / 2;
  // Each part's piece and its broken ends, laid only once the whole figure is affordable.
  type Part = { module: ModuleMesh; piece: Cc0Piece; slice?: Slice; ends: readonly (-1 | 1)[] };
  const pieces = colossus.parts.flatMap((part): Part[] => {
    if (part.kind === 'plinth') return [];
    const front = flat(sideWay(part.front));
    if (part.up === null) {
      // The feet broke off at their top, where the rest of the figure toppled from.
      const slice: Slice = { axis: 2, from: standing.bounds[2], to: standing.bounds[2] + part.to * tall };
      const piece = cc0Fit(standing, part.box, waysOf(back(front)), { slices: [slice], by: 2 });
      return [{ module: standing, piece, slice, ends: [1] }];
    }
    const way = flat(sideWay(part.up));
    if (part.kind === 'head')
      return [{ module: head, piece: cc0Fit(head, part.box, waysOf(back(front), way)), ends: [] }];
    const slice = lyingOf(part.from, part.to);
    const piece = cc0Fit(fallen, part.box, waysOf(way), { slices: [slice], by: 1, middle: [spine, null, null] });
    return [{ module: fallen, piece, slice, ends: [-1, 1] }];
  });
  if (
    !afford(
      worn,
      pieces.reduce((sum, { module, piece }) => sum + cc0Count(module, piece.slices), 0),
    )
  )
    return false;
  for (const { module, piece, slice, ends } of pieces) {
    cc0Lay(mesh, module, piece, worn.pictureOf);
    for (const end of ends) if (slice) cc0Cap(mesh, worn.raw, piece, module, slice, end);
  }
  return true;
}

/** A broken end's raw stone: a ragged cap across the hollow where `slice` cut the module, at its far end (1) or its
 *  near end (-1), as broad as the module is there, kept inside the piece's box and moved by `motion` if given. */
export function cc0Cap(
  mesh: MeshBuilder,
  raw: Picture,
  piece: Cc0Piece,
  module: ModuleMesh,
  slice: Slice,
  end: -1 | 1,
  motion?: Motion,
) {
  const cut = end > 0 ? slice.to : slice.from;
  const near = cc0Bounds(module, [{ axis: slice.axis, from: cut - 0.5, to: cut + 0.5 }]);
  const [one, two] = [0, 1, 2].filter((axis) => axis !== slice.axis) as [number, number];
  if (!(near[one + 3]! > near[one]!)) return;
  const own = (axis: number, share: number, ragged: number) =>
    (near[axis]! + near[axis + 3]!) / 2 + ((near[axis + 3]! - near[axis]!) / 2) * CAP.covers * share * ragged;
  const pointAt = (turn: number, ragged: number): Point => {
    const point = [0, 0, 0];
    point[slice.axis] = cut - end * CAP.into;
    point[one] = own(one, Math.cos(turn), ragged);
    point[two] = own(two, Math.sin(turn), ragged);
    return cc0Moved(motion, cc0Point(piece, [point[0]!, point[1]!, point[2]!]));
  };
  const centre = pointAt(0, 0);
  const way = piece.axes[slice.axis];
  const length = Math.hypot(way[0], way[1], way[2]) || 1;
  const normal = cc0Moved(motion, [(way[0] / length) * end, (way[1] / length) * end, (way[2] / length) * end], 0);
  const ring = Array.from({ length: 12 }, (_unused, nth) =>
    pointAt(
      (nth / 12) * Math.PI * 2,
      nth % 2 === 0 ? 1 : 0.8 + seeded(piece.origin[0] + cut, piece.origin[1] + end, nth) * 0.15,
    ),
  );
  ring.forEach((point, nth) => facet(mesh, raw, [centre, point, ring[(nth + 1) % ring.length]!], normal));
}

/** A pier's drum: the great bridge's pier's column below where its arches spring (module metres up from its foot). */
const PIER_DRUM: Slice = { axis: 2, from: 0, to: 7.63 };

/** A Chasm's pier's shaft (`[west, north, east, south, from, to]`) as the great bridge's pier's column
 *  (`cc0.bridge.pier`), its banded stone stood in drums as wide as the shaft, stretched up or down a little so a whole
 *  number of them fills it. False, laying nothing, while the pack lacks it. */
export function cc0PierShaft(mesh: MeshBuilder, cc0: Cc0 | null | undefined, shaft: Box, worn: Worn): boolean {
  const pier = cc0Module(cc0, 'cc0.bridge.pier');
  if (!pier) return false;
  const [west, north, east, south, from, to] = shaft;
  const bounds = cc0Bounds(pier, [PIER_DRUM]);
  const scale = Math.min((east - west) / (bounds[3]! - bounds[0]!), (south - north) / (bounds[4]! - bounds[1]!));
  const drum = (PIER_DRUM.to - PIER_DRUM.from) * scale;
  const count = Math.max(1, Math.round((to - from) / drum));
  if (!afford(worn, count * cc0Count(pier, [PIER_DRUM]))) return false;
  const high = (to - from) / count;
  for (let nth = 0; nth < count; nth++) {
    const box: Box = [west, north, east, south, from + nth * high, from + (nth + 1) * high];
    const ways: readonly [Point, Point, Point] = [[1, 0, 0], [0, 1, 0], CC0_UP];
    cc0Lay(mesh, pier, cc0Fit(pier, box, ways, { slices: [PIER_DRUM], stretch: [2] }), worn.pictureOf);
  }
  return true;
}

/** A bridge's deck as a pick lays it: which module, its own axis along the crossing, the band of it that is the deck
 *  (and what stands on it) and the height of its deck's top, in the module's metres. */
interface DeckPick {
  readonly module: string;
  readonly along: 0 | 1;
  readonly band: readonly [number, number];
  readonly top: number;
}
/** The span of the bridge of arches over its arch, the twin-arch bridge's deck and railing, and a rope bridge's
 *  planks and hand ropes. */
const SPAN: DeckPick = { module: 'cc0.bridge.span', along: 0, band: [3.32, 5.2], top: 5.2 };
const RAILED: DeckPick = { module: 'cc0.bridge.stone', along: 1, band: [4.48, 7.06], top: 5.3 };
const ROPE: DeckPick = { module: 'cc0.bridge.rope', along: 0, band: [0, 1.85], top: 0.21 };
const DECKS: Readonly<Partial<Record<StyleKey, DeckPick>>> = {
  crypt: SPAN,
  halls: RAILED,
  sanctum: SPAN,
  cells: SPAN,
  chalk: SPAN,
  barrow: RAILED,
  mines: ROPE,
  caverns: ROPE,
};
/** How far a deck stands past its stone's sides and over its top, so the stone's own faces are hidden in it (m). */
const DECK_OVER = { side: 0.03, top: 0.02 } as const;

/** A Chasm's stepping stone's deck (`stone`, crossed along x where `alongX`): the band of its style's bridge that is
 *  a deck, as broad as the stone and cut to its length from the bridge's middle, its deck's top just over the stone's
 *  so a body stands on it. False, laying nothing, while the pack lacks its style's bridge. */
export function cc0Deck(
  mesh: MeshBuilder,
  cc0: Cc0 | null | undefined,
  style: StyleKey,
  stone: Box,
  alongX: boolean,
  worn: Worn,
): boolean {
  const pick = DECKS[style];
  const module = pick ? cc0Module(cc0, pick.module) : null;
  if (!pick || !module) return false;
  const across = 1 - pick.along;
  const [west, north, east, south, , top] = stone;
  const [long, broad] = alongX ? [east - west, south - north] : [south - north, east - west];
  const scale = (broad + 2 * DECK_OVER.side) / (module.bounds[across + 3] - module.bounds[across]);
  const half = (long + 2 * DECK_OVER.side) / scale / 2;
  const middle = (module.bounds[pick.along] + module.bounds[pick.along + 3]) / 2;
  const slices: Slice[] = [
    { axis: 2, from: pick.band[0], to: pick.band[1] },
    { axis: pick.along, from: middle - half, to: middle + half },
  ];
  const deck = top + DECK_OVER.top;
  const box: Box = [
    west - DECK_OVER.side,
    north - DECK_OVER.side,
    east + DECK_OVER.side,
    south + DECK_OVER.side,
    deck - (pick.top - pick.band[0]) * scale,
    deck + (pick.band[1] - pick.top) * scale,
  ];
  if (!afford(worn, cc0Count(module, slices))) return false;
  const way: Point = alongX ? [1, 0, 0] : [0, 1, 0];
  const ways: readonly [Point, Point, Point] = pick.along === 1 ? waysOf(way) : [way, cross(CC0_UP, way), CC0_UP];
  cc0Lay(mesh, module, cc0Fit(module, box, ways, { slices }), worn.pictureOf);
  return true;
}

/** The crystals a lake's shore glows with, drawn by where each stands: the two lighter picks, so a lake's many beds
 *  stay within its space's triangles. */
const CRYSTALS = ['cc0.crystal.2', 'cc0.crystal.3'] as const;
/** The shore's rocks: a rock pile and a stalagmite, drawn by where each lies. */
const ROCKS = ['cc0.cave.3', 'cc0.cave.1'] as const;

/** A shore's crystals in their bed's box (`dungeonVistas.ts` lays a fixture's crystals in it), turned by where they
 *  stand. False, laying nothing, while the pack lacks the one drawn. */
export function cc0Crystals(mesh: MeshBuilder, cc0: Cc0 | null | undefined, box: Box, worn: Worn): boolean {
  return turnedInto(mesh, cc0, CRYSTALS, box, worn);
}

/** A shore's boulder as a rock of the cave picks in its box. False, laying nothing, while the pack lacks it. */
export function cc0Rock(mesh: MeshBuilder, cc0: Cc0 | null | undefined, box: Box, worn: Worn): boolean {
  return turnedInto(mesh, cc0, ROCKS, box, worn);
}

/** One of `names`, drawn by where its box stands, fitted into the box turned a quarter turn as drawn too. */
function turnedInto(mesh: MeshBuilder, cc0: Cc0 | null | undefined, names: readonly string[], box: Box, worn: Worn) {
  const [x, y] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  const module = cc0Module(cc0, names[Math.floor(cc0Draw(x, y, 1) * names.length)] ?? names[0]!);
  if (!module || !afford(worn, cc0Count(module))) return false;
  const turns = Math.floor(cc0Draw(x, y, 2) * 4);
  const along = flat(sideWay(turns));
  cc0Lay(mesh, module, cc0Fit(module, box, waysOf(along)), worn.pictureOf);
  return true;
}

/** Where the round broken pillar's shaft may be cut clean, highest first (module metres): its courses' tops under
 *  where it broke. */
const COLUMN_CUTS = [1.5, 0.74] as const;

/** A buried city's broken column (`dungeonVistas.ts` stands it in `box`, as wide as its foot) as the round broken
 *  pillar (`cc0.pillar.broken`), as thick as its box and turned by where it stands: whole where its box is tall
 *  enough, else cut clean at the highest of its courses' tops the box holds, capped there in raw stone. False, laying
 *  nothing, for a box under its lowest cut or a pack that lacks it. */
export function cc0Column(mesh: MeshBuilder, cc0: Cc0 | null | undefined, box: Box, worn: Worn): boolean {
  const pillar = cc0Module(cc0, 'cc0.pillar.broken');
  if (!pillar) return false;
  // As thick as its box, so a colonnade's columns are all one girth, however tall each stands.
  const [low, high] = [pillar.bounds[2], pillar.bounds[5]];
  const widest = Math.max(pillar.bounds[3] - pillar.bounds[0], pillar.bounds[4] - pillar.bounds[1]);
  const room = low + ((box[5] - box[4]) * widest) / Math.min(box[2] - box[0], box[3] - box[1]);
  const cut = room >= high ? undefined : COLUMN_CUTS.find((course) => course <= room);
  if (room < high && cut === undefined) return false;
  const slice: Slice | undefined = cut === undefined ? undefined : { axis: 2, from: low, to: cut };
  const [x, y] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  const ways = waysOf(flat(sideWay(Math.floor(cc0Draw(x, y, 6) * 4))));
  const piece = cc0Fit(pillar, box, ways, slice ? { slices: [slice] } : {});
  if (!afford(worn, cc0Count(pillar, piece.slices))) return false;
  cc0Lay(mesh, pillar, piece, worn.pictureOf);
  if (slice) cc0Cap(mesh, worn.raw, piece, pillar, slice, 1);
  return true;
}

/** How far a broken gear keeps in from its plinth's edge and the feet on it, the least room it stands in and how
 *  tall it stands at most (m). */
const GEAR = { inset: 0.08, least: 0.3, tall: 1.4 } as const;

/** The mines' drill engine's broken gear (`cc0.gear.broken`), stood on its edge on its plinth's top in a strip beside
 *  the feet standing on it, drawn by where the plinth stands, its face along the strip. False, laying nothing, for
 *  another figure, a plinth with no such room or a pack that lacks it. */
export function cc0Gear(mesh: MeshBuilder, cc0: Cc0 | null | undefined, colossus: ColossusLaid, worn: Worn): boolean {
  const gear = cc0Module(cc0, 'cc0.gear.broken');
  const plinth = colossus.parts.find((part) => part.kind === 'plinth')?.box;
  if (!gear || !plinth || colossus.figure !== 'engine') return false;
  const top = plinth[5];
  const feet = colossus.parts.find((part) => part.kind !== 'plinth' && Math.abs(part.box[4] - top) < 0.05)?.box;
  if (!feet) return false;
  const [west, north, east, south] = plinth;
  // Each strip, and the way across it: west, east, north and south of the feet.
  const strips: (readonly [Box, Point])[] = [
    [
      [west, north, feet[0], south, top, top],
      [1, 0, 0],
    ],
    [
      [feet[2], north, east, south, top, top],
      [1, 0, 0],
    ],
    [
      [west, north, east, feet[1], top, top],
      [0, 1, 0],
    ],
    [
      [west, feet[3], east, south, top, top],
      [0, 1, 0],
    ],
  ];
  const [strip, narrowWay] = strips[Math.floor(cc0Draw(west, north, 5) * strips.length)]!;
  const [wide, long] = narrowWay[0]
    ? [strip[2] - strip[0], strip[3] - strip[1]]
    : [strip[3] - strip[1], strip[2] - strip[0]];
  const [thick, tall] = [wide - 2 * GEAR.inset, Math.min(GEAR.tall, long - 2 * GEAR.inset)];
  if (thick < GEAR.least || !afford(worn, cc0Count(gear))) return false;
  const [x, y] = [(strip[0] + strip[2]) / 2, (strip[1] + strip[3]) / 2];
  const [halfX, halfY] = narrowWay[0] ? [thick / 2, tall / 2] : [tall / 2, thick / 2];
  const box: Box = [x - halfX, y - halfY, x + halfX, y + halfY, top, top + tall];
  cc0Lay(mesh, gear, cc0Fit(gear, box, [cross(CC0_UP, narrowWay), CC0_UP, narrowWay]), worn.pictureOf);
  return true;
}
