// A great space's structures and sights, as its rules lay them (crates/dungeon/src/sights.rs), in its floor room's
// dressed stone: a Chasm's stones a broken bridge's deck on banded piers flaring at their feet, an arch springing from
// each pier's head toward its neighbours; a Descent's ledges landings carved out of the wall on corbels, great steps
// cut in the wall between them, and its great braziers by the doorway out; and each style's spectacle's fixed parts:
// the crack its shaft of light falls through, the cleft its waterfall spills from and the pool it falls into, and the
// giant fires' iron cressets. What moves (the light's dust, the falling water) is drawn over the picture
// (`dungeonSpectacle.ts`); the colossi and the vistas have their own (`dungeonColossi.ts`, `dungeonVistas.ts`).
import type { MeshBuilder } from '../models/model.ts';
import { type Cc0, cc0Pictures } from './dungeonCc0.ts';
import {
  CC0_SPACE_TRIANGLES,
  cc0Colossus,
  cc0Column,
  cc0Crystals,
  cc0Deck,
  cc0Gear,
  cc0PierShaft,
  cc0Rock,
  type Worn,
} from './dungeonCc0Sights.ts';
import { colossusMesh } from './dungeonColossi.ts';
import { type Box, type DungeonLayout, floorOf } from './dungeonLayout.ts';
import type { SpaceLayout, SpectacleLaid } from './dungeonPieces.ts';
import { COLOUR, IRON, lookOf, ROLE } from './dungeonMesh.ts';
import {
  block,
  lathe,
  outFace,
  outline,
  type Picture,
  type Point,
  pyramid,
  type Rect,
  seeded,
  sideWay,
  taper,
} from './dungeonShapes.ts';
import { vistaMesh } from './dungeonVistas.ts';

/** The pictures a space's sights wear: its floor room's set's wall, trim, floor and ceiling, and water lying on it. */
export interface Look {
  readonly wall: Picture;
  readonly trim: Picture;
  readonly floor: Picture;
  readonly ceiling: Picture;
  readonly water: Picture;
}

/** A space's measures: its floor room's inside (min x, min y, max x, max y) and its floor's height. */
export interface Measured {
  readonly interior: Rect;
  readonly floor: number;
}

/** A pier's plinth's height, the share of its shaft between bands and a band's height, how far a shaft's faces stand
 *  in from its bands, its capital's height and how far it flares (m). */
const PIER = { plinth: 0.35, banded: 4.8, band: 0.35, recess: 0.06, capital: 0.7, flare: 0.14 };
/** An arch's stub: its radius, its ring's depth, its barrel's width, how far round it was built before it broke, in
 *  steps, and how far under its stone it springs (m). */
const ARCH = { radius: 2.4, ring: 0.6, width: 1.0, turned: 0.75, steps: 4, under: 2.2 };
/** A bridge stone's parapet's stubs: how thick, how long and how tall at most (m); its broken ends' teeth. */
const PARAPET = { thick: 0.22, long: [0.5, 0.9], tall: [0.22, 0.48] } as const;
const TEETH = { count: 4, half: [0.16, 0.28], hang: [0.3, 0.9] } as const;
/** A carved landing's corbels: how wide along the wall, how far out at their head, how far down; and the great
 *  steps between landings: how far proud of the wall, each step's run and depth (m). */
const CORBEL = { wide: 0.55, out: 1.0, down: 1.6 };
const STEP = { proud: 0.45, run: 0.6, deep: 0.55 };

/** A rectangle grown `out` each way (in, for `out` less than 0). */
export const grown = ([west, north, east, south]: Rect, out: number): Rect => [
  west - out,
  north - out,
  east + out,
  south + out,
];
export const rectOf = (box: Box): Rect => [box[0], box[1], box[2], box[3]];
const middle = ([west, north, east, south]: Rect): readonly [number, number] => [
  (west + east) / 2,
  (north + south) / 2,
];
const between = (seed: number, [low, high]: readonly [number, number]) => low + seed * (high - low);

/** Every great space's structures and sights, in the whole layout's metres; each the owner's CC0 pick wears where
 *  `cc0` holds it (`dungeonCc0Sights.ts`). */
export function grandeurMesh(mesh: MeshBuilder, layout: DungeonLayout, cc0?: Cc0 | null): void {
  for (const space of layout.spaces ?? []) {
    const sights = space.sights;
    const room = layout.rooms[space.floor];
    if (!sights || !room) continue;
    const set = lookOf(layout, space.floor, room.look ?? 0).set;
    const look: Look = {
      wall: [set, ROLE.wall],
      trim: [set, ROLE.trim],
      floor: [set, ROLE.floor],
      ceiling: [set, ROLE.ceiling],
      water: [COLOUR.water, set],
    };
    const cell = layout.cell;
    const measured: Measured = {
      interior: [room.x * cell, room.y * cell, (room.x + room.width) * cell, (room.y + room.depth) * cell],
      floor: floorOf(layout, room.storey ?? 0),
    };
    const style = layout.looks[room.look ?? 0]?.style ?? layout.style;
    // Its picks wear its stone as the procedural sights do: the colossus the trim's, the rest the wall's.
    const budget = { left: CC0_SPACE_TRIANGLES };
    const worn = (record: number): Worn | null =>
      cc0 ? { pictureOf: cc0Pictures(cc0, { set, wall: record }), raw: look.floor, budget } : null;
    const [walled, trimmed] = [worn(ROLE.wall), worn(ROLE.trim)];
    for (const pier of sights.piers)
      pierMesh(
        mesh,
        look,
        pier,
        stoneOver(space, pier.shaft),
        walled && ((box) => cc0PierShaft(mesh, cc0, box, walled)),
      );
    const decked = walled && ((stone: Box, alongX: boolean) => cc0Deck(mesh, cc0, style, stone, alongX, walled));
    if (space.kind === 0) deckMesh(mesh, look, space.ledges, decked);
    if (space.kind === 1) carvedMesh(mesh, look, space.ledges, measured);
    for (const brazier of sights.braziers) greatBrazier(mesh, look, brazier);
    if (sights.spectacle) spectacleMesh(mesh, look, sights.spectacle);
    const figure = trimmed && (() => cc0Colossus(mesh, cc0, sights.colossus!, trimmed));
    if (sights.colossus) colossusMesh(mesh, look, sights.colossus, measured.floor, figure);
    if (sights.colossus && trimmed) cc0Gear(mesh, cc0, sights.colossus, trimmed);
    const wornVista = walled && {
      rock: (box: Box) => cc0Rock(mesh, cc0, box, walled),
      crystals: (box: Box) => cc0Crystals(mesh, cc0, box, walled),
      column: (box: Box) => trimmed !== null && cc0Column(mesh, cc0, box, trimmed),
    };
    if (sights.vista) vistaMesh(mesh, look, sights.vista, measured, layout, sights.piers, wornVista);
  }
}

/** The stone a pier holds up: the ledge whose underside its shaft's head meets. */
function stoneOver(space: SpaceLayout, shaft: Box): Box | undefined {
  const [x, y] = middle(rectOf(shaft));
  return space.ledges.find((ledge) => x > ledge[0] && x < ledge[2] && y > ledge[1] && y < ledge[3]);
}

/** A pier: a plinth, a foot flaring up to its shaft, its shaft banded in courses (or as `wornShaft` lays it), a
 *  capital flaring under its stone, and each arch's broken stub. */
function pierMesh(
  mesh: MeshBuilder,
  look: Look,
  {
    shaft,
    foot,
    arches,
  }: { readonly shaft: Box; readonly foot: Box; readonly arches: readonly (readonly [number, number])[] },
  stone: Box | undefined,
  wornShaft: ((box: Box) => boolean) | null,
): void {
  const [floor, footTop, head] = [foot[4], foot[5], shaft[5]];
  block(mesh, look.trim, rectOf(foot), floor, floor + PIER.plinth);
  taper(mesh, look.wall, grown(rectOf(foot), -0.06), floor + PIER.plinth, rectOf(shaft), footTop, false);
  const recessed = grown(rectOf(shaft), -PIER.recess);
  const neck = head - PIER.capital;
  const worn = wornShaft?.([shaft[0], shaft[1], shaft[2], shaft[3], footTop, neck]) ?? false;
  for (let from = footTop; !worn && from < neck - 0.01; from += PIER.banded) {
    const band = Math.min(neck, from + PIER.band);
    block(mesh, look.trim, rectOf(shaft), from, band);
    if (band < neck) block(mesh, look.wall, recessed, band, Math.min(neck, from + PIER.banded), false);
  }
  // The capital flares under its stone, never past it.
  const room = stone ? Math.min(shaft[0] - stone[0], shaft[1] - stone[1], stone[2] - shaft[2], stone[3] - shaft[3]) : 0;
  taper(
    mesh,
    look.trim,
    recessed,
    neck,
    grown(rectOf(shaft), Math.max(0, Math.min(PIER.flare, room - 0.02))),
    head,
    false,
  );
  for (const way of arches) archStub(mesh, look, shaft, way);
}

/** An arch's stub springing from a pier's head toward `way` (x, y, a unit), rising round a quarter's part before it
 *  broke, its broken face left raw. */
function archStub(mesh: MeshBuilder, look: Look, shaft: Box, [wayX, wayY]: readonly [number, number]): void {
  const [x, y] = middle(rectOf(shaft));
  const [halfX, halfY] = [(shaft[2] - shaft[0]) / 2, (shaft[3] - shaft[1]) / 2];
  const face = Math.min(
    Math.abs(wayX) > 1e-6 ? halfX / Math.abs(wayX) : Infinity,
    Math.abs(wayY) > 1e-6 ? halfY / Math.abs(wayY) : Infinity,
  );
  const spring = shaft[5] - ARCH.under;
  // The arch's middle, its radius out from where it springs at the pier's face.
  const [centreX, centreY] = [x + wayX * (face - 0.1 + ARCH.radius), y + wayY * (face - 0.1 + ARCH.radius)];
  const [acrossX, acrossY] = [-wayY * (ARCH.width / 2), wayX * (ARCH.width / 2)];
  const pointAt = (radius: number, turn: number, side: number): Point => [
    centreX + wayX * radius * Math.cos(turn) + acrossX * side,
    centreY + wayY * radius * Math.cos(turn) + acrossY * side,
    spring + radius * Math.sin(turn),
  ];
  const outer = ARCH.radius + ARCH.ring;
  for (let step = 0; step < ARCH.steps; step++) {
    const [from, to] = [Math.PI - (step / ARCH.steps) * ARCH.turned, Math.PI - ((step + 1) / ARCH.steps) * ARCH.turned];
    const corners = [
      pointAt(ARCH.radius, from, -1),
      pointAt(ARCH.radius, to, -1),
      pointAt(ARCH.radius, to, 1),
      pointAt(ARCH.radius, from, 1),
      pointAt(outer, from, -1),
      pointAt(outer, to, -1),
      pointAt(outer, to, 1),
      pointAt(outer, from, 1),
    ];
    const inside = pointAt((ARCH.radius + outer) / 2, (from + to) / 2, 0);
    const [in0, in1, in2, in3, out0, out1, out2, out3] = corners as [
      Point,
      Point,
      Point,
      Point,
      Point,
      Point,
      Point,
      Point,
    ];
    outFace(mesh, look.wall, [in0, in1, in2, in3], inside);
    outFace(mesh, look.wall, [out0, out1, out2, out3], inside);
    outFace(mesh, look.wall, [in0, in1, out1, out0], inside);
    outFace(mesh, look.wall, [in3, in2, out2, out3], inside);
    if (step === ARCH.steps - 1) outFace(mesh, look.floor, [in1, in2, out2, out1], inside);
  }
}

/** A Chasm's stones as a broken bridge's deck: between its landings' aprons, each stone's sides along the crossing
 *  keep a parapet's stubs (where `worn` lays no deck of its own over it), and its ends toward the stones before and
 *  after it hang the teeth of its broken vault. */
function deckMesh(
  mesh: MeshBuilder,
  look: Look,
  stones: readonly Box[],
  worn: ((stone: Box, alongX: boolean) => boolean) | null,
): void {
  for (let nth = 1; nth + 1 < stones.length; nth++) {
    const stone = stones[nth]!;
    const [before, after] = [middle(rectOf(stones[nth - 1]!)), middle(rectOf(stones[nth + 1]!))];
    const alongX = Math.abs(after[0] - before[0]) >= Math.abs(after[1] - before[1]);
    const [west, north, east, south, bottom, top] = stone;
    const decked = worn?.(stone, alongX) ?? false;
    for (const edge of decked ? [] : [0, 1]) {
      const seed = (count: number) => seeded(west + edge, north, count);
      const run = alongX ? east - west : south - north;
      const long = Math.min(run * 0.45, between(seed(1), PARAPET.long));
      const from = (alongX ? west : north) + seed(2) * (run - long);
      const tall = between(seed(3), PARAPET.tall);
      const across = alongX
        ? edge === 0
          ? ([north, north + PARAPET.thick] as const)
          : ([south - PARAPET.thick, south] as const)
        : edge === 0
          ? ([west, west + PARAPET.thick] as const)
          : ([east - PARAPET.thick, east] as const);
      const rect: Rect = alongX ? [from, across[0], from + long, across[1]] : [across[0], from, across[1], from + long];
      block(mesh, look.trim, rect, top, top + tall);
    }
    for (const end of [0, 1]) {
      for (let tooth = 0; tooth < TEETH.count; tooth++) {
        const seed = (count: number) => seeded(west + end * 7, north + tooth, count);
        const half = between(seed(1), TEETH.half);
        const share = (tooth + 0.5) / TEETH.count;
        const inEdge = end === 0 ? 0.3 : -0.3;
        const point: readonly [number, number] = alongX
          ? [(end === 0 ? west : east) + inEdge, north + share * (south - north)]
          : [west + share * (east - west), (end === 0 ? north : south) + inEdge];
        pyramid(mesh, look.wall, [point[0], point[1], bottom], half, [
          point[0],
          point[1],
          bottom - between(seed(2), TEETH.hang),
        ]);
      }
    }
  }
}

/** The walls a ledge stands against inside `interior`: each as its side's number. */
function wallsOf(ledge: Box, [west, north, east, south]: Rect): number[] {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.05;
  return [near(ledge[2], east), near(ledge[3], south), near(ledge[0], west), near(ledge[1], north)].flatMap(
    (touch, side) => (touch ? [side] : []),
  );
}

/** The run of a ledge along a wall: from and to, along y for an east or a west wall, along x for the others. */
const runOf = (ledge: Box, side: number): readonly [number, number] =>
  side % 2 === 0 ? [ledge[1], ledge[3]] : [ledge[0], ledge[2]];

/** Whether two boxes share any room. */
const meets = (a: Box, b: Box) =>
  a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3] && a[4] < b[5] && b[4] < a[5];

/** A rectangle against the wall on `side` of `interior`, from `from` to `to` along it, `out` deep from it. */
function againstWall([west, north, east, south]: Rect, side: number, from: number, to: number, out: number): Rect {
  if (side === 0) return [east - out, from, east, to];
  if (side === 1) return [from, south - out, to, south];
  if (side === 2) return [west, from, west + out, to];
  return [from, north, to, north + out];
}

/** A Descent's ledges as landings carved out of the wall: two corbels under each along every wall it stands against,
 *  and great steps cut in the wall across each gap from one landing down to the next along it. A corbel that would
 *  reach the floor or another ledge is left out: the landing there needs none. */
function carvedMesh(mesh: MeshBuilder, look: Look, ledges: readonly Box[], { interior, floor }: Measured): void {
  ledges.forEach((ledge, nth) => {
    for (const side of wallsOf(ledge, interior)) {
      const [from, to] = runOf(ledge, side);
      for (const share of [0.25, 0.75]) {
        const mid = from + share * (to - from);
        const head = againstWall(interior, side, mid - CORBEL.wide / 2, mid + CORBEL.wide / 2, CORBEL.out);
        const foot = againstWall(interior, side, mid - CORBEL.wide / 3, mid + CORBEL.wide / 3, 0.12);
        const under: Box = [...head, ledge[4] - CORBEL.down, ledge[4]];
        if (under[4] < floor || ledges.some((other) => other !== ledge && meets(other, under))) continue;
        taper(mesh, look.trim, foot, under[4], head, under[5]);
      }
      const next = ledges[nth + 1];
      if (!next || !wallsOf(next, interior).includes(side)) continue;
      const [nextFrom, nextTo] = runOf(next, side);
      const forward = nextFrom >= to;
      const [gapFrom, gapTo] = forward ? [to, nextFrom] : [nextTo, from];
      if (gapTo - gapFrom < STEP.run * 0.8) continue;
      const count = Math.max(2, Math.round((gapTo - gapFrom) / STEP.run));
      const run = (gapTo - gapFrom) / count;
      for (let step = 0; step < count; step++) {
        const share = (step + 1) / (count + 1);
        const top = ledge[5] + (next[5] - ledge[5]) * share;
        const start = forward ? gapFrom + step * run : gapTo - (step + 1) * run;
        block(mesh, look.trim, againstWall(interior, side, start, start + run, STEP.proud), top - STEP.deep, top);
      }
    }
  });
}

/** A great brazier inside its box: a stone plinth, an iron column, a wide iron bowl and the coals heaped in it, their
 *  fire over them (`dungeonLight.ts` `greatFlame`). */
function greatBrazier(mesh: MeshBuilder, look: Look, [west, north, east, south, bottom, top]: Box): void {
  const centre = middle([west, north, east, south]);
  const half = Math.min(east - west, south - north) / 2;
  block(mesh, look.trim, [west, north, east, south], bottom, bottom + 0.22);
  taper(
    mesh,
    look.trim,
    grown([west, north, east, south], -0.04),
    bottom + 0.22,
    grown([west, north, east, south], -0.16),
    bottom + 0.34,
  );
  lathe(
    mesh,
    IRON,
    centre,
    [
      [0.16, bottom + 0.34],
      [0.1, bottom + 0.46],
      [0.08, bottom + 0.76],
      [0.13, bottom + 0.82],
      [0.1, bottom + 0.87],
    ],
    8,
  );
  lathe(
    mesh,
    IRON,
    centre,
    [
      [0.1, bottom + 0.87],
      [half * 0.66, bottom + 0.96],
      [half * 0.93, top - 0.12],
      [half, top - 0.02],
      [half, top],
      [half * 0.88, top],
      [half * 0.84, top - 0.08],
    ],
    12,
  );
  lathe(
    mesh,
    [COLOUR.ember, 0],
    centre,
    [
      [half * 0.84, top - 0.14],
      [half * 0.62, top - 0.06],
      [half * 0.25, top - 0.02],
      [0, top - 0.01],
    ],
    10,
  );
}

/** A spectacle's fixed parts: a shaft of light's crack in the roof, a waterfall's cleft and its pool, or the giant
 *  fires' cressets. */
function spectacleMesh(mesh: MeshBuilder, look: Look, spectacle: SpectacleLaid): void {
  if (spectacle.kind === 'beam') return crack(mesh, look, spectacle.at, spectacle.radius, spectacle.top);
  if (spectacle.kind === 'falls') return cleftAndPool(mesh, look, spectacle);
  for (const [x, y, z, side] of spectacle.cressets) cresset(mesh, [x, y, z], side);
}

/** A ragged ring of `count` points round a middle, `radius` out at the most and a share of it in at the least. */
function ragged(radius: number, count: number, least: number, seed: readonly [number, number]): [number, number][] {
  return Array.from({ length: count }, (_unused, point) => {
    const turn = (point / count) * Math.PI * 2;
    const out =
      radius *
      (point % 2 === 0 ? 1 - seeded(seed[0], seed[1], point) * 0.25 : least + seeded(seed[1], seed[0], point) * 0.25);
    return [Math.cos(turn) * out, Math.sin(turn) * out];
  });
}

/** The crack in the roof a shaft of light falls through: daylight inside a dark rim, rock teeth hanging round it. */
function crack(mesh: MeshBuilder, look: Look, [x, y]: readonly [number, number], radius: number, top: number): void {
  outline(mesh, [COLOUR.crack, 0], [x, y, top - 0.01], [0, 0, -1], ragged(radius * 1.2, 14, 0.75, [x, y]));
  outline(mesh, [COLOUR.daylight, 0], [x, y, top - 0.02], [0, 0, -1], ragged(radius * 0.9, 14, 0.55, [y, x]));
  for (let tooth = 0; tooth < 7; tooth++) {
    const turn = (tooth / 7) * Math.PI * 2 + seeded(x, y, tooth) * 0.6;
    const out = radius * (1.05 + seeded(y, x, tooth) * 0.25);
    const [atX, atY] = [x + Math.cos(turn) * out, y + Math.sin(turn) * out];
    pyramid(mesh, look.wall, [atX, atY, top], 0.25 + seeded(x, y, tooth + 9) * 0.2, [
      atX,
      atY,
      top - 0.6 - seeded(y, x, tooth + 9),
    ]);
  }
}

/** A waterfall's cleft high in its wall, a lip of rock it spills over, and the pool it falls into, kerbed in stone. */
function cleftAndPool(mesh: MeshBuilder, look: Look, falls: Extract<SpectacleLaid, { kind: 'falls' }>): void {
  const [wayX, wayY] = sideWay(falls.wall);
  const [x, y] = [(falls.from[0] + falls.to[0]) / 2, (falls.from[1] + falls.to[1]) / 2];
  const half = Math.hypot(falls.to[0] - falls.from[0], falls.to[1] - falls.from[1]) / 2;
  const facing: Point = [-wayX, -wayY, 0];
  const cleft = ragged(1, 12, 0.7, [x, y]).map(([a, b]) => [a * (half + 0.4), b * 1.1 + 0.5] as const);
  outline(mesh, [COLOUR.crack, 0], [x - wayX * 0.02, y - wayY * 0.02, falls.top], facing, cleft);
  const [acrossX, acrossY] = [Math.abs(wayY), Math.abs(wayX)];
  const lip: Rect = [
    Math.min(x - acrossX * (half + 0.3), x - wayX * 0.6),
    Math.min(y - acrossY * (half + 0.3), y - wayY * 0.6),
    Math.max(x + acrossX * (half + 0.3), x - wayX * 0.6),
    Math.max(y + acrossY * (half + 0.3), y - wayY * 0.6),
  ];
  taper(mesh, look.wall, grown(lip, -0.1), falls.top - 0.5, lip, falls.top - 0.05);
  const [poolX, poolY, radius] = falls.pool;
  const kerb = 0.32;
  lathe(
    mesh,
    look.trim,
    [poolX, poolY],
    [
      [radius, falls.foot],
      [radius, falls.foot + 0.16],
      [radius - kerb, falls.foot + 0.2],
      [radius - kerb, falls.foot + 0.08],
    ],
    20,
  );
  const disc = Array.from({ length: 20 }, (_unused, point) => {
    const turn = (point / 20) * Math.PI * 2;
    return [Math.cos(turn) * (radius - kerb), Math.sin(turn) * (radius - kerb)] as const;
  });
  outline(mesh, look.water, [poolX, poolY, falls.foot + 0.12], [0, 0, 1], disc);
}

/** An iron cresset on its wall: a plate on the wall, an arm and a strut out to its basket, the coals heaped in it,
 *  its fire burning at (x, y, z) over them (`dungeonLight.ts` `greatFlame`). */
function cresset(mesh: MeshBuilder, [x, y, z]: Point, side: number): void {
  const [wayX, wayY] = sideWay(side);
  const out = 0.8;
  const [wallX, wallY] = [x + wayX * out, y + wayY * out];
  const along = (from: number, to: number, half: number, [baseX, baseY]: readonly [number, number]): Rect => {
    const [nearX, nearY] = [baseX - wayX * from, baseY - wayY * from];
    const [farX, farY] = [baseX - wayX * to, baseY - wayY * to];
    const [acrossX, acrossY] = [Math.abs(wayY) * half, Math.abs(wayX) * half];
    return [
      Math.min(nearX, farX) - acrossX,
      Math.min(nearY, farY) - acrossY,
      Math.max(nearX, farX) + acrossX,
      Math.max(nearY, farY) + acrossY,
    ];
  };
  block(mesh, IRON, along(0, 0.06, 0.16, [wallX, wallY]), z - 0.95, z - 0.2);
  block(mesh, IRON, along(0.05, out, 0.04, [wallX, wallY]), z - 0.46, z - 0.4);
  taper(
    mesh,
    IRON,
    along(0.05, 0.12, 0.035, [wallX, wallY]),
    z - 0.9,
    along(out - 0.3, out - 0.22, 0.035, [wallX, wallY]),
    z - 0.46,
  );
  lathe(
    mesh,
    IRON,
    [x, y],
    [
      [0.08, z - 0.5],
      [0.24, z - 0.42],
      [0.34, z - 0.18],
      [0.36, z - 0.02],
      [0.32, z - 0.02],
      [0.3, z - 0.16],
    ],
    10,
  );
  lathe(
    mesh,
    [COLOUR.ember, 0],
    [x, y],
    [
      [0.3, z - 0.2],
      [0.2, z - 0.09],
      [0, z - 0.04],
    ],
    10,
  );
}
