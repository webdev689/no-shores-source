// What rises over a dungeon's walls: a room's ceiling flat, a barrel vault across its narrower side, a dome over its
// middle, or rough rock over a cave, whose walls bulge as `dungeonCaveWall.ts` draws them. Each cell's ceiling is a
// height over every point of it, never below the cell's own ceiling, where its walls end; where two cells' ceilings
// differ along their edge, the higher one's side is closed up to it. Every shape is drawn from where it stands, so
// every machine draws the same.
import type { MeshBuilder } from '../models/model.ts';
import { CORRIDOR, type DungeonLayout, openAt, SIDE_STEPS, STOREY_M } from './dungeonLayout.ts';
import { TILE_M, uvOf } from './dungeonUv.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];
type Height = (x: number, y: number) => number;

/** How many strips a curved cell's ceiling is cut into each way, and an edge's closing. */
const CUTS = 4;
/** The highest a vault or a dome rises over its walls, and how much of its half span it rises at most. */
const RISE_M = { vault: 1.6, dome: 2.2 };
const RISE_SHARE = 0.6;
/** A point this near a room's side is on it, however the sum that placed it rounds (m): a vault's end walls are
 *  closed up to its arch. */
const ON_SIDE_M = 1e-6;
/** The rock a room's vault or dome keeps under the floor over it (m). */
const SLAB_M = 0.4;
/** A cave's ceiling rises this far over its walls at least and at most; its walls bulge this far either way. */
const CAVE_RISE_M = [0.25, 1.1] as const;
export const CAVE_BULGE_M = 0.22;
/** The cave's lattice: its rough ceiling and its walls' bulges change this often (m). */
const CAVE_GRAIN_M = 1.6;

/** A number from 0 to 1 at a lattice point, the same everywhere. */
function lattice(column: number, row: number, salt: number): number {
  let hash = Math.imul(column, 73856093) ^ Math.imul(row, 19349663) ^ Math.imul(salt, 83492791);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise from 0 to 1 over the plane, the lattice's values eased between its points. */
export function roughness(x: number, y: number, salt: number): number {
  const [across, down] = [x / CAVE_GRAIN_M, y / CAVE_GRAIN_M];
  const [column, row] = [Math.floor(across), Math.floor(down)];
  const ease = (share: number) => share * share * (3 - 2 * share);
  const [east, south] = [ease(across - column), ease(down - row)];
  const corner = (stepColumn: number, stepRow: number) => lattice(column + stepColumn, row + stepRow, salt);
  const north = corner(0, 0) + (corner(1, 0) - corner(0, 0)) * east;
  const southern = corner(0, 1) + (corner(1, 1) - corner(0, 1)) * east;
  return north + (southern - north) * south;
}

/** Whether a cell is rough rock: a cave room's, or a corridor in the caverns. */
export function isCave(layout: DungeonLayout, cell: number): boolean {
  const room = layout.cells[cell] ?? CORRIDOR;
  if (room >= 0) return layout.rooms[room]?.ceiling === 'cave';
  return room === CORRIDOR && layout.looks[layout.cellLooks[cell] ?? 0]?.style === 'caverns';
}

/** Each cell's ceiling as a height over its points: its own flat ceiling, or its room's vault, dome or cave over it. */
export function ceilingHeights(layout: DungeonLayout): (cell: number) => Height {
  const flat = (cell: number): Height => {
    const height = layout.ceilings[cell] ?? 0;
    return () => height;
  };
  const shaped = layout.rooms.map((room): ((cell: number) => Height) | null => {
    const { cell: side } = layout;
    // A room with a storey over it keeps its vault's or dome's top SLAB_M under that storey's floor.
    const under = (room.storey ?? 0) > 0 ? Math.max(0, (layout.storeyM ?? STOREY_M) - SLAB_M - room.height) : Infinity;
    const [west, north] = [room.x * side, room.y * side];
    const [east, south] = [west + room.width * side, north + room.depth * side];
    const [middleX, middleY] = [(west + east) / 2, (north + south) / 2];
    const inside = (x: number, y: number) =>
      x >= west - ON_SIDE_M && x <= east + ON_SIDE_M && y >= north - ON_SIDE_M && y <= south + ON_SIDE_M;
    const arc = (offset: number, half: number, rise: number) =>
      rise * Math.sqrt(Math.max(0, 1 - (offset / half) * (offset / half)));
    if (room.ceiling === 'vault') {
      const across = room.width >= room.depth ? room.depth * side : room.width * side;
      const rise = Math.min(RISE_M.vault, (across / 2) * RISE_SHARE, under);
      return (cell) => {
        const height = layout.ceilings[cell] ?? 0;
        return (x, y) =>
          inside(x, y) ? height + arc(room.width >= room.depth ? y - middleY : x - middleX, across / 2, rise) : height;
      };
    }
    if (room.ceiling === 'dome') {
      const radius = (Math.min(room.width, room.depth) * side) / 2;
      const rise = Math.min(RISE_M.dome, radius * RISE_SHARE, under);
      return (cell) => {
        const height = layout.ceilings[cell] ?? 0;
        return (x, y) => height + arc(Math.hypot(x - middleX, y - middleY), radius, rise);
      };
    }
    return null;
  });
  return (cell) => {
    const room = layout.cells[cell] ?? CORRIDOR;
    if (isCave(layout, cell)) {
      const height = layout.ceilings[cell] ?? 0;
      return (x, y) => height + CAVE_RISE_M[0] + (CAVE_RISE_M[1] - CAVE_RISE_M[0]) * roughness(x, y, 7);
    }
    return (room >= 0 ? shaped[room]?.(cell) : null) ?? flat(cell);
  };
}

/** A quad's normal from three of its corners, for a face wound as the city winds its solids. */
function normalOf(a: Point, b: Point, third: Point, flip: boolean): Point {
  const [alongX, alongY, alongZ] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [acrossX, acrossY, acrossZ] = [third[0] - a[0], third[1] - a[1], third[2] - a[2]];
  const normal: Point = [
    alongY * acrossZ - alongZ * acrossY,
    alongZ * acrossX - alongX * acrossZ,
    alongX * acrossY - alongY * acrossX,
  ];
  return flip ? [-normal[0], -normal[1], -normal[2]] : normal;
}

/** A cell's curved ceiling, cut into strips each way, facing down, its pictures laid by x and y as a floor's. */
export function curvedCeiling(
  mesh: MeshBuilder,
  picture: Picture,
  west: number,
  north: number,
  side: number,
  height: Height,
) {
  const step = side / CUTS;
  for (let row = 0; row < CUTS; row++)
    for (let column = 0; column < CUTS; column++) {
      const [cutWest, cutNorth] = [west + column * step, north + row * step];
      const [cutEast, cutSouth] = [cutWest + step, cutNorth + step];
      const corners: Point[] = [
        [cutWest, cutNorth, height(cutWest, cutNorth)],
        [cutEast, cutNorth, height(cutEast, cutNorth)],
        [cutEast, cutSouth, height(cutEast, cutSouth)],
        [cutWest, cutSouth, height(cutWest, cutSouth)],
      ];
      const [a, b, third] = corners as [Point, Point, Point, Point];
      const normal = normalOf(a, b, third, false);
      const down: Point = normal[2] > 0 ? [-normal[0], -normal[1], -normal[2]] : normal;
      mesh.quad(
        picture,
        corners,
        down,
        corners.map(([x, y]) => [x / TILE_M, y / TILE_M]),
      );
    }
}

/** Closes a cell's side from `low` up to `high` along its edge, both heights over each point of it, facing into the
 *  cell; nothing where the two meet. Its picture runs down from the cell's own ceiling, `top`, as the wall under it. */
export function closeEdge(
  mesh: MeshBuilder,
  picture: Picture,
  edge: {
    readonly from: readonly [number, number];
    readonly to: readonly [number, number];
    readonly facing: Point;
    readonly top: number;
  },
  low: Height,
  high: Height,
): void {
  const [startX, startY] = edge.from;
  const [endX, endY] = edge.to;
  for (let piece = 0; piece < CUTS; piece++) {
    const [first, second] = [piece / CUTS, (piece + 1) / CUTS];
    const along = (share: number) => [startX + (endX - startX) * share, startY + (endY - startY) * share] as const;
    const [[firstX, firstY], [secondX, secondY]] = [along(first), along(second)];
    const [lowA, lowB] = [low(firstX, firstY), low(secondX, secondY)];
    const [highA, highB] = [high(firstX, firstY), high(secondX, secondY)];
    if (!(highA - lowA > 1e-3 || highB - lowB > 1e-3)) continue;
    const corners: Point[] = [
      [firstX, firstY, lowA],
      [secondX, secondY, lowB],
      [secondX, secondY, Math.max(lowB, highB)],
      [firstX, firstY, Math.max(lowA, highA)],
    ];
    mesh.quad(picture, corners, edge.facing, corners.map(uvOf(edge.facing, edge.top)));
  }
}

/** Whether a cell's neighbour on `side` is open, and its index: on a one-storey layout, as the mesh draws a storey. */
export function besideOf(layout: DungeonLayout, column: number, row: number, side: number): number | null {
  const [east, south] = SIDE_STEPS[side] ?? [0, 0];
  return openAt(layout, column + east, row + south) ? (row + south) * layout.columns + column + east : null;
}
