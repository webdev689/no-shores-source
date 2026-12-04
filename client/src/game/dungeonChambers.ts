// The hand-built chambers drawn (crates/dungeon/src/chamber.rs lays them): each piece of a flooded chapel, a mine's
// great pit, a sunken ship and a drowned gaol by a function of its own from its box and the side it faces, in the
// room's own stone, the climate's timber and iron, or the owner's CC0 pick for it (dungeonCc0Chambers.ts); the still
// water over a flooded chamber's floor. A piece the rules stand as several solids is drawn once, by the piece that
// names it: a headframe draws its legs, a hull its sides, bow and stern. Every height is absolute.
import type { MeshBuilder } from '../models/model.ts';
import { type DungeonLayout, floorOf } from './dungeonLayout.ts';
import { CHAMBER_STANDS, CHAPEL_HOLE_M, type ChamberLayout, type ChamberPieceLaid } from './dungeonChamberLaid.ts';
import { COLOUR, face, IRON, lookOf, ROLE } from './dungeonMesh.ts';
import { beam, standing, stone } from './dungeonDigShapes.ts';
import { block, lathe, seeded } from './dungeonShapes.ts';
import { raised, type StoreyPlane } from './dungeonStoreyPlanes.ts';
import type { Cc0 } from './dungeonCc0.ts';
import { cc0ChamberCandles, cc0ChamberPick } from './dungeonCc0Chambers.ts';
import {
  type Point,
  type Picture,
  type Pictures,
  type Seen,
  FLAME,
  WAX,
  SKY,
  seenOf,
  pointAt,
  lying,
  grille,
} from './dungeonChamberShapes.ts';
import { cage, cart, headframe, hollow, ladder, post, rails, railing, winch } from './dungeonChamberPit.ts';
import { barrel, breach, fungus, hull, keel, lantern, mast, spar } from './dungeonChamberShip.ts';

/** The flooded chapel's dais step: dressed stone, its top the room's floor. */
function dais(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const [minX, minY, maxX, maxY, bottom, top] = piece.box;
  block(mesh, pictures.trim, [minX, minY, maxX, maxY], bottom, top, false);
  face(
    mesh,
    pictures.floor,
    [
      [minX, minY, top],
      [maxX, minY, top],
      [maxX, maxY, top],
      [minX, maxY, top],
    ],
    [0, 0, 1],
    top,
  );
}

/** The altar on the dais: a stone block under an overhanging slab, or the CC0 pick, candles burning at both ends, on
 *  the pick a CC0 candlestick at each where the pack has it. */
function altar(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  // On a pick lower than its box, its candles stand taller, so their flames burn where their lights are.
  const worn = cc0ChamberPick(mesh, pictures.cc0, piece, pictures.trim);
  const top = worn?.[2] ?? altarBlock(mesh, seen, pictures);
  const wicks = worn && cc0ChamberCandles(mesh, pictures.cc0, piece, top);
  if (wicks) {
    for (const [x, y, tip] of wicks) candleFlame(mesh, [x, y], tip);
    return;
  }
  for (const side of [-0.7, -0.55, 0.55, 0.7]) {
    const [x, y] = pointAt(seen, side === -0.55 || side === 0.55 ? 0.12 : 0, side, 0);
    const tall = Math.abs(side) === 0.7 ? 0.16 : 0.1;
    lathe(
      mesh,
      WAX,
      [x, y],
      [
        [0, top],
        [0.035, top],
        [0.035, seen.top + tall],
        [0, seen.top + tall],
      ],
      6,
    );
    candleFlame(mesh, [x, y], seen.top + tall);
  }
}

/** A candle's flame standing on its wick's tip at `tip`. */
function candleFlame(mesh: MeshBuilder, [x, y]: readonly [number, number], tip: number): void {
  lathe(
    mesh,
    FLAME,
    [x, y],
    [
      [0, tip],
      [0.02, tip + 0.03],
      [0, tip + 0.08],
    ],
    5,
  );
}

/** The altar's own stone block under its overhanging slab; its top. */
function altarBlock(mesh: MeshBuilder, seen: Seen, pictures: Pictures): number {
  const raised = seen.bottom;
  standing(mesh, pictures.trim, pointAt(seen, 0, 0, raised), seen.turn, [
    seen.long - 0.12,
    seen.wide - 0.12,
    seen.top - 0.12 - raised,
  ]);
  standing(mesh, pictures.stone, pointAt(seen, 0, 0, seen.top - 0.12), seen.turn, [
    seen.long + 0.12,
    seen.wide + 0.12,
    0.12,
  ]);
  return seen.top;
}

/** The hole in the vault over the dais: a ragged opening onto the daylight, and the stones fallen from it. */
function shaft(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const [x, y] = seen.middle;
  const ring = Array.from({ length: 11 }, (unused, nth): Point => {
    const turn = (nth / 11) * Math.PI * 2;
    const reach = CHAPEL_HOLE_M.least + seeded(x, y, nth) * CHAPEL_HOLE_M.more;
    return [x + Math.cos(turn) * reach, y + Math.sin(turn) * reach, seen.top - 0.04];
  });
  for (let nth = 0; nth < ring.length; nth++)
    face(mesh, SKY, [[x, y, seen.top - 0.04], ring[(nth + 1) % ring.length]!, ring[nth]!], [0, 0, -1], seen.top);
  for (let nth = 0; nth < 4; nth++) {
    const where = pointAt(
      seen,
      (seeded(x, y, 20 + nth) - 0.5) * 1.6,
      (seeded(x, y, 30 + nth) - 0.5) * 1.6,
      seen.bottom,
    );
    stone(mesh, pictures.stone, where, [0.45, 0.35, 0.22], nth * 1.3, 40 + nth);
  }
}

/** A half-sunk pew: its seat just over the water, its back behind it, a board at each end. */
function pew(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const half = seen.wide / 2;
  beam(
    mesh,
    pictures.timber,
    pointAt(seen, 0.02, -half + 0.04, seen.top - 0.1),
    pointAt(seen, 0.02, half - 0.04, seen.top - 0.1),
    0.42,
    0.06,
  );
  beam(
    mesh,
    pictures.timber,
    pointAt(seen, -0.22, -half + 0.04, seen.top + 0.15),
    pointAt(seen, -0.22, half - 0.04, seen.top + 0.15),
    0.05,
    0.42,
  );
  for (const side of [-half + 0.04, half - 0.04])
    standing(mesh, pictures.timber, pointAt(seen, 0, side, seen.bottom), seen.turn, [
      seen.long,
      0.07,
      seen.top + 0.38 - seen.bottom,
    ]);
}

/** A fallen column across a side aisle, its foot by the wall it faces, broken in two drums. */
function column(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const radius = (seen.top - seen.bottom) / 2;
  const middle = seen.bottom + radius;
  const [head, foot] = [-seen.long / 2 + 0.05, seen.long / 2 - 0.05];
  const broken = head + (foot - head) * 0.4;
  lying(mesh, pictures.stone, pointAt(seen, head, 0.05, middle - 0.03), pointAt(seen, broken, 0.05, middle - 0.03), [
    [0, 0],
    [radius * 0.9, 0],
    [radius * 0.9, 1],
    [radius * 0.6, 1],
  ]);
  lying(mesh, pictures.stone, pointAt(seen, broken + 0.12, 0, middle), pointAt(seen, foot, 0, middle), [
    [radius * 0.7, 0],
    [radius * 0.9, 0.04],
    [radius * 0.9, 0.86],
    [radius, 0.9],
    [radius, 1],
    [0, 1],
  ]);
}

/** The gaoler's table: a heavy top on four legs. */
function table(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  standing(mesh, pictures.timber, pointAt(seen, 0, 0, seen.top - 0.07), seen.turn, [seen.long, seen.wide, 0.07]);
  for (const ahead of [-1, 1])
    for (const side of [-1, 1])
      standing(
        mesh,
        pictures.timber,
        pointAt(seen, ahead * (seen.long / 2 - 0.08), side * (seen.wide / 2 - 0.08), seen.bottom),
        seen.turn,
        [0.08, 0.08, seen.top - 0.07 - seen.bottom],
      );
}

/** The gaoler's chair behind it, facing the hall: a seat on four legs, its back behind. */
function chair(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const seat = seen.bottom + 0.45;
  standing(mesh, pictures.timber, pointAt(seen, 0, 0, seat - 0.04), seen.turn, [seen.long, seen.wide, 0.04]);
  for (const ahead of [-1, 1])
    for (const side of [-1, 1])
      standing(
        mesh,
        pictures.timber,
        pointAt(seen, ahead * (seen.long / 2 - 0.04), side * (seen.wide / 2 - 0.04), seen.bottom),
        seen.turn,
        [0.05, 0.05, (ahead < 0 ? seen.top : seat) - seen.bottom],
      );
  standing(mesh, pictures.timber, pointAt(seen, -seen.long / 2 + 0.03, 0, seen.top - 0.3), seen.turn, [
    0.04,
    seen.wide,
    0.25,
  ]);
}

/** Chains hanging from the vault: links turned each way in turn, a shackle at the foot. */
function chains(mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures): void {
  const seen = seenOf(piece);
  const [x, y] = seen.middle;
  for (let up = seen.top, nth = 0; up > seen.bottom; up -= 0.1, nth++) {
    const [offX, offY] = nth % 2 === 0 ? [0.03, 0] : [0, 0.03];
    beam(mesh, pictures.iron, [x - offX, y - offY, up], [x + offX, y + offY, up - 0.11], 0.015, 0.015);
  }
  lathe(
    mesh,
    pictures.iron,
    [x, y],
    [
      [0.06, seen.bottom - 0.04],
      [0.07, seen.bottom],
      [0.06, seen.bottom + 0.04],
    ],
    8,
  );
}

const PIECES: Record<
  string,
  (mesh: MeshBuilder, piece: ChamberPieceLaid, pictures: Pictures, chamber: ChamberLayout) => void
> = {
  dais,
  altar,
  shaft,
  pew,
  column,
  pit: railing,
  hollow,
  headframe,
  ladder,
  cage,
  rails,
  cart,
  winch,
  post,
  hull,
  keel,
  breach,
  mast,
  spar,
  barrel,
  lantern,
  fungus: (mesh, piece) => fungus(mesh, piece),
  bars: (mesh, piece, pictures) => grille(mesh, piece, pictures.iron),
  divider: (mesh, piece, pictures) => grille(mesh, piece, pictures.iron),
  door: (mesh, piece, pictures) => grille(mesh, piece, pictures.iron),
  table,
  chair,
  chains,
};

/** The kinds of piece drawn by another's function: a headframe's legs, and a hull's sides, bow and stern. */
export const DRAWN_BY_ANOTHER: ReadonlySet<string> = new Set(['leg', 'side', 'bow', 'stern']);

/** Whether a chamber's piece of `kind` is drawn by a function of its own. */
export function drawsPiece(kind: string): boolean {
  return kind in PIECES;
}

/** The still water over a flooded chamber's floor, a face over each of its room's cells. */
function flood(mesh: MeshBuilder, layout: DungeonLayout, chamber: ChamberLayout, water: Picture): void {
  const plane = layout.columns * layout.rows;
  const storey = layout.rooms[chamber.room]?.storey ?? 0;
  const level = floorOf(layout, storey) + chamber.water;
  for (let cell = storey * plane; cell < (storey + 1) * plane; cell++) {
    if (layout.cells[cell] !== chamber.room) continue;
    const flat = cell - storey * plane;
    const [x, y] = [(flat % layout.columns) * layout.cell, Math.floor(flat / layout.columns) * layout.cell];
    const [east, south] = [x + layout.cell, y + layout.cell];
    face(
      mesh,
      water,
      [
        [x, y, level],
        [east, y, level],
        [east, south, level],
        [x, south, level],
      ],
      [0, 0, 1],
      level,
    );
  }
}

/** Lays the chamber into `plane`'s mesh, from its floor, where it stands on that storey of the whole `layout`, wearing
 *  the owner's CC0 picks from `cc0` where their pack has come. */
export function layChamber(
  mesh: MeshBuilder,
  plane: StoreyPlane,
  layout: DungeonLayout,
  timber: Picture,
  cc0: Cc0 | null = null,
): void {
  const room = layout.chamber && layout.rooms[layout.chamber.room];
  if (room && (room.storey ?? 0) === plane.storey) chamberMesh(raised(mesh, -plane.floor), layout, timber, cc0);
}

/** A dungeon's chamber drawn into `mesh` (heights absolute), in its room's stone and `timber` and the CC0 picks from
 *  `cc0` where their pack has come: nothing where it has none. */
export function chamberMesh(mesh: MeshBuilder, layout: DungeonLayout, timber: Picture, cc0: Cc0 | null = null): void {
  const chamber = layout.chamber;
  const room = chamber ? layout.rooms[chamber.room] : undefined;
  if (!chamber || !room) return;
  const { set } = lookOf(layout, chamber.room, room.look);
  const pictures: Pictures = {
    stone: [set, ROLE.wall],
    trim: [set, ROLE.trim],
    floor: [set, ROLE.floor],
    timber,
    iron: IRON,
    water: [COLOUR.water, set],
    cc0,
  };
  if (chamber.water > 0) flood(mesh, layout, chamber, pictures.water);
  for (const piece of chamber.pieces) {
    if (piece.stands === CHAMBER_STANDS.climbed && piece.kind !== 'dais') continue;
    PIECES[piece.kind]?.(mesh, piece, pictures, chamber);
  }
}
