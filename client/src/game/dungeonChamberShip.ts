// The sunken ship's pieces drawn (dungeonChambers.ts draws a chamber): its hull listing and half buried, its walls
// upright on their solids, the keel past its upturned side, the breach, the mast's stump and its spar across the cave,
// the spilt barrels, the hold's lantern (the owner's CC0 lantern where its pack has come) and the fungus on the wreck.
import type { MeshBuilder } from '../models/model.ts';
import { cc0ChamberPick } from './dungeonCc0Chambers.ts';
import { type ChamberLayout, type ChamberPieceLaid } from './dungeonChamberLaid.ts';
import { beam, digLantern, stone } from './dungeonDigShapes.ts';
import { box } from './dungeonMesh.ts';
import { lathe, seeded, sideWay } from './dungeonShapes.ts';
import {
  type Point,
  type Picture,
  type Pictures,
  ROLL,
  FUNGUS,
  seenOf,
  pointAt,
  lying,
} from './dungeonChamberShapes.ts';

/** The hull's walls the rules stand as solids, each drawn upright on its own: its sides, its bow and its stern. */
const HULL_WALLS: ReadonlySet<string> = new Set(['side', 'bow', 'stern']);
/** A hull wall's planking: each strake's height at most, how far every other strake is set back so their seams show,
 *  how far its ribs stand proud of its planks inside, how far apart they stand and how wide each is, and its gunwale's
 *  depth (m). */
const PLANKING = { strake: 0.3, seam: 0.02, rib: 0.06, ribEvery: 1, ribWide: 0.12, gunwale: 0.12 };

/** The sunken ship's hull drawn on its solids (crates/dungeon/src/chamber_pieces.rs), so a body stops at the wall it
 *  sees: its sides, bow and stern upright walls of planks from the floor to each solid's top, the breached side the
 *  higher as the wreck lists and open from its foot to its head where the breach is, ribs inside and a gunwale along
 *  each head; and its stern sunk into the floor, earth heaped against it. */
export function hull(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures, chamber: ChamberLayout): void {
  const [minX, minY, maxX, maxY, bottom] = piece.box;
  const middle = [(minX + maxX) / 2, (minY + maxY) / 2] as const;
  const walls = chamber.pieces.filter((each) => HULL_WALLS.has(each.kind));
  const ends = walls.filter((each) => each.kind !== 'side');
  for (const wall of walls) planked(mesh, pictures.timber, wall, middle, wall.kind === 'side' ? ends : []);
  const floor = bottom + 1.2;
  const [east, south] = sideWay(chamber.far);
  const across: Point = [-south, east, 0];
  const half = (Math.abs(east) * (maxX - minX) + Math.abs(south) * (maxY - minY)) / 2;
  for (let nth = 0; nth < 5; nth++) {
    const where = [floorX(minX, maxX, east, half, nth, across), floorY(minY, maxY, south, half, nth, across)] as const;
    stone(mesh, pictures.floor, [where[0], where[1], floor], [1.3, 1.0, 0.55], nth * 0.9, 60 + nth);
  }
}

/** One wall of the hull on its solid, cut short at any of `ends` it runs into, its inside toward `middle`: strakes of
 *  planks from its foot to under its gunwale, every other set back a little, ribs standing proud of them inside, and
 *  its gunwale, all within its solid. */
function planked(
  mesh: MeshBuilder,
  timber: Picture,
  wall: ChamberPieceLaid,
  middle: readonly [number, number],
  ends: readonly ChamberPieceLaid[],
): void {
  const [minX, minY, maxX, maxY, bottom, top] = wall.box;
  // Its thickness runs across its thinner side, its length along the other.
  const thick = maxX - minX <= maxY - minY ? 0 : 1;
  const along = 1 - thick;
  const [low, high] = [wall.box[thick]!, wall.box[thick + 2]!];
  const [inner, outer] = Math.abs(low - middle[thick]!) < Math.abs(high - middle[thick]!) ? [low, high] : [high, low];
  const inward = Math.sign(inner - outer);
  let [from, to] = [wall.box[along]!, wall.box[along + 2]!];
  for (const end of ends) {
    const [endFrom, endTo] = [end.box[along]!, end.box[along + 2]!];
    if (endTo <= (from + to) / 2) from = Math.max(from, endTo);
    else if (endFrom >= (from + to) / 2) to = Math.min(to, endFrom);
  }
  const slab = (first: number, last: number, near: number, far: number, foot: number, head: number) => {
    const corner = (lengthwise: number, through: number, up: number): Point =>
      thick === 0 ? [through, lengthwise, up] : [lengthwise, through, up];
    const [a, b] = [corner(first, Math.min(near, far), foot), corner(last, Math.max(near, far), head)];
    box(mesh, timber, a, b);
  };
  const { strake, seam, rib, ribEvery, ribWide, gunwale } = PLANKING;
  const head = top - gunwale;
  const strakes = Math.max(1, Math.ceil((head - bottom) / strake));
  for (let nth = 0; nth < strakes; nth++) {
    const back = nth % 2 === 1 ? seam : 0;
    const [foot, over] = [bottom + ((head - bottom) * nth) / strakes, bottom + ((head - bottom) * (nth + 1)) / strakes];
    slab(from, to, inner - inward * (rib + back), outer + inward * back, foot, over);
  }
  const ribs = Math.max(1, Math.round((to - from) / ribEvery));
  for (let nth = 0; nth < ribs; nth++) {
    const ribAt = from + ((to - from) * (nth + 0.5)) / ribs;
    slab(ribAt - ribWide / 2, ribAt + ribWide / 2, inner, inner - inward * rib, bottom, head);
  }
  slab(from, to, inner, outer, head, top);
}

/** Where the earth over a sunk stern heaps: round the hull's near end, across it. */
function floorX(minX: number, maxX: number, east: number, half: number, nth: number, across: Point): number {
  return (minX + maxX) / 2 - east * (half - 0.4) + across[0] * (nth - 2) * 1.1;
}
function floorY(minY: number, maxY: number, south: number, half: number, nth: number, across: Point): number {
  return (minY + maxY) / 2 - south * (half - 0.4) + across[1] * (nth - 2) * 1.1;
}

/** The ship's keel showing past its upturned side: a heavy timber, iron bolts through it. */
export function keel(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const [minX, minY, maxX, maxY, bottom, top] = piece.box;
  const alongX = maxX - minX >= maxY - minY;
  const [middleX, middleY] = [(minX + maxX) / 2, (minY + maxY) / 2];
  const ends: [Point, Point] = alongX
    ? [
        [minX, middleY, (bottom + top) / 2],
        [maxX, middleY, (bottom + top) / 2],
      ]
    : [
        [middleX, minY, (bottom + top) / 2],
        [middleX, maxY, (bottom + top) / 2],
      ];
  beam(mesh, pictures.timber, ends[0], ends[1], alongX ? maxY - minY : maxX - minX, top - bottom);
  for (let share = 0.15; share < 1; share += 0.25) {
    const bolt: Point = [
      ends[0][0] + (ends[1][0] - ends[0][0]) * share,
      ends[0][1] + (ends[1][1] - ends[0][1]) * share,
      top,
    ];
    lathe(
      mesh,
      pictures.iron,
      [bolt[0], bolt[1]],
      [
        [0, top],
        [0.05, top],
        [0.05, top + 0.03],
        [0, top + 0.03],
      ],
      6,
    );
  }
}

/** The breach: splintered plank ends round the hole in the hull's upturned side. */
export function breach(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const [x, y] = seen.middle;
  for (let nth = 0; nth < 7; nth++) {
    const side = (nth % 2 === 0 ? -1 : 1) * (seen.wide / 2 + 0.05);
    const up = seen.bottom + 0.4 + nth * 0.32;
    const reach = 0.3 + seeded(x, y, nth) * 0.45;
    beam(
      mesh,
      pictures.timber,
      pointAt(seen, 0, side, up),
      pointAt(seen, -0.25, side - Math.sign(side) * reach, up + 0.1),
      0.06,
      0.2,
    );
  }
}

/** The mast's stump in the hold: a round spar broken off in splinters, banded with iron. */
export function mast(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const [x, y] = seen.middle;
  lathe(
    mesh,
    pictures.timber,
    [x, y],
    [
      [0.25, seen.bottom],
      [0.22, seen.bottom + 0.2],
      [0.2, seen.top - 0.3],
      [0.08, seen.top],
      [0, seen.top - 0.15],
    ],
    9,
  );
  lathe(
    mesh,
    pictures.iron,
    [x, y],
    [
      [0.215, seen.bottom + 0.9],
      [0.215, seen.bottom + 1.0],
    ],
    9,
  );
}

/** The mast's spar fallen across the cave: a long round timber, iron-banded, broken at the hull. */
export function spar(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const radius = (seen.top - seen.bottom) / 2;
  const from = pointAt(seen, -seen.long / 2, 0, seen.bottom + radius);
  const to = pointAt(seen, seen.long / 2, 0, seen.bottom + radius);
  lying(mesh, pictures.timber, from, to, [
    [radius * 0.5, 0],
    [radius * 0.95, 0.06],
    [radius, 0.5],
    [radius * 0.8, 1],
    [0, 1],
  ]);
  for (const share of [0.3, 0.6]) {
    const band = pointAt(seen, -seen.long / 2 + seen.long * share, 0, seen.bottom + radius);
    lying(
      mesh,
      pictures.iron,
      [band[0] - seen.ahead[0] * 0.05, band[1] - seen.ahead[1] * 0.05, band[2]],
      [band[0] + seen.ahead[0] * 0.05, band[1] + seen.ahead[1] * 0.05, band[2]],
      [
        [0, 0],
        [radius + 0.02, 0],
        [radius + 0.02, 1],
        [0, 1],
      ],
    );
  }
}

/** A barrel spilt in the hold: staved and hooped, standing, or lying along the way it faces where it is low. */
export function barrel(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const tall = seen.top - seen.bottom;
  const shape = (radius: number) =>
    [
      [0, 0],
      [radius * 0.85, 0],
      [radius, 0.5],
      [radius * 0.85, 1],
      [0, 1],
    ] as const;
  if (tall < seen.long) {
    const radius = tall / 2;
    const [from, to] = [
      pointAt(seen, -seen.long / 2, 0, seen.bottom + radius),
      pointAt(seen, seen.long / 2, 0, seen.bottom + radius),
    ];
    lying(mesh, pictures.timber, from, to, shape(radius));
    return;
  }
  const radius = Math.min(seen.long, seen.wide) / 2;
  const [x, y] = seen.middle;
  lathe(
    mesh,
    pictures.timber,
    [x, y],
    shape(radius).map(([reach, share]) => [reach, seen.bottom + share * tall] as const),
    10,
  );
  for (const share of [0.15, 0.85])
    lathe(
      mesh,
      pictures.iron,
      [x, y],
      [
        [radius * 0.93, seen.bottom + share * tall - 0.03],
        [radius * 0.93, seen.bottom + share * tall + 0.03],
      ],
      10,
    );
}

/** The lantern, or the CC0 lantern, hung in the hold from a deck beam left across it, rolled with the hull. */
export function lantern(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures, chamber: ChamberLayout): void {
  const seen = seenOf(piece);
  const [x, y] = seen.middle;
  const hullPiece = chamber.pieces.find((each) => each.kind === 'hull');
  const [openEast, openSouth] = hullPiece ? sideWay(hullPiece.facing) : [0, 0];
  const hook = seen.bottom + 0.55;
  const lean = Math.tan(ROLL) * 2.6;
  beam(
    mesh,
    pictures.timber,
    [x - openEast * 2.6, y - openSouth * 2.6, hook + 0.1 - lean],
    [x + openEast * 2.6, y + openSouth * 2.6, hook + 0.1 + lean],
    0.2,
    0.2,
  );
  if (!cc0ChamberPick(mesh, pictures.cc0, piece, pictures.trim)) digLantern(mesh, [x, y, seen.bottom + 0.2], hook);
}

/** Fungus glowing on the wreck: a cluster of pale caps on thin stems. */
export function fungus(mesh: MeshBuilder, piece: ChamberPieceLaid): void {
  const seen = seenOf(piece);
  const [x, y] = seen.middle;
  for (let nth = 0; nth < 6; nth++) {
    const [offX, offY] = [(seeded(x, y, nth) - 0.5) * 0.6, (seeded(x, y, nth + 9) - 0.5) * 0.6];
    const tall = 0.08 + seeded(x, y, nth + 17) * 0.22;
    const cap = 0.05 + seeded(x, y, nth + 23) * 0.08;
    lathe(
      mesh,
      FUNGUS,
      [x + offX, y + offY],
      [
        [0.015, seen.bottom],
        [0.015, seen.bottom + tall],
        [cap, seen.bottom + tall],
        [0, seen.bottom + tall + cap * 0.7],
      ],
      6,
    );
  }
}
