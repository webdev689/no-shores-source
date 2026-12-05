import { cataloguePiece } from './catalogue.ts';
import {
  type Asked,
  DECOR_GRID_M,
  LIFT_LEAST,
  LIFT_MOST,
  SIZE_LEAST,
  SIZE_MOST,
  SIZE_STEP,
  type Space,
  footprintOf,
} from './decorLaw.ts';

/**
 * Where the placer stands a piece: at the spot the player aims at, nudged, snapped to the grid where it is on, and
 * set against a wall it reaches, as DFO's placer did. A piece near a wall stands with its back to it, the grid
 * snapping it along the wall, never into it; one that hangs goes onto the wall nearest the aim, facing out of it.
 * The law (`decorLaw.ts`) still judges where it lands: the placer only proposes.
 */

/** How near a wall a piece's side comes before it is set against it, metres. */
export const WALL_SNAP_M = 0.3;
/** How high a piece that hangs is lifted at first, metres. */
export const HUNG_AT_M = 1.6;
/** A wall of a space's floor: which side, and the turn that faces a piece out of it. */
type Wall = { readonly side: 'west' | 'north' | 'east' | 'south'; readonly turn: number };
const WALLS: readonly Wall[] = [
  { side: 'north', turn: 0 },
  { side: 'east', turn: 90 },
  { side: 'south', turn: 180 },
  { side: 'west', turn: 270 },
];

/** A number to the centimetre. */
export const centimetre = (value: number): number => Math.round(value * 100) / 100;
const snapped = (value: number, step: number) => centimetre(Math.round(value / step) * step);

/** How the placer holds a piece: its turn, size, lift (over the floor, or a hanging piece's height on its wall), its
 *  nudge from the aim, and whether the grid is on. */
export interface Holding {
  readonly turn: number;
  readonly size: number;
  readonly lift: number;
  readonly nudge: readonly [number, number];
  readonly grid: boolean;
}

/** The wall of a floor nearest a point. */
function nearestWall(space: Space, [x, y]: readonly [number, number]): Wall {
  const [west, north, east, south] = space.floor;
  const away = { west: x - west, north: y - north, east: east - x, south: south - y };
  return WALLS.reduce((best, wall) => (away[wall.side] < away[best.side] ? wall : best));
}

/** Where a piece stands for an aim at (`x`, `y`) on the floor, held so, on a storey whose floor is at `level`: its
 *  spot, as a batch asks for it, but its id. */
export function standAt(space: Space, id: string, aim: readonly [number, number], held: Holding, level = 0): Asked {
  const piece = cataloguePiece(id);
  const [west, north, east, south] = space.floor;
  let [x, y] = [aim[0] + held.nudge[0], aim[1] + held.nudge[1]];
  if (held.grid) [x, y] = [snapped(x, DECOR_GRID_M), snapped(y, DECOR_GRID_M)];
  const base = { id: '', piece: id, z: centimetre(level + held.lift), size: held.size };
  if (piece?.hangs) {
    const wall = nearestWall(space, [x, y]);
    // Along its wall, kept clear of the walls either side by half its width.
    const half = (piece.size[0] * held.size) / 2;
    const along = (value: number, low: number, high: number) => Math.min(high - half, Math.max(low + half, value));
    if (wall.side === 'north' || wall.side === 'south')
      return {
        ...base,
        x: centimetre(along(x, west, east)),
        y: wall.side === 'north' ? north : south,
        turn: wall.turn,
      };
    return { ...base, x: wall.side === 'west' ? west : east, y: centimetre(along(y, north, south)), turn: wall.turn };
  }
  const turn = held.turn;
  const [footWest, footNorth, footEast, footSouth] = footprintOf({ piece: id, x, y, turn, size: held.size });
  // Against a wall it reaches or nearly does: moved square off it until its side lies on it.
  if (footWest < west + WALL_SNAP_M) x += west - footWest;
  else if (footEast > east - WALL_SNAP_M) x -= footEast - east;
  if (footNorth < north + WALL_SNAP_M) y += north - footNorth;
  else if (footSouth > south - WALL_SNAP_M) y -= footSouth - south;
  return { ...base, x: centimetre(x), y: centimetre(y), turn };
}

/** A turn turned so many `degrees`, kept within a whole turn. */
export const turnedBy = (turn: number, degrees: number): number => (((turn + degrees) % 360) + 360) % 360;

/** A size a step larger or smaller, to the hundredth, within half to twice. */
export function sizedBy(size: number, larger: boolean): number {
  const next = Math.round((larger ? size * SIZE_STEP : size / SIZE_STEP) * 100) / 100;
  return Math.min(SIZE_MOST, Math.max(SIZE_LEAST, next));
}

/** A lift raised or lowered so many `metres`, to the centimetre, within its bounds. */
export const liftedBy = (lift: number, metres: number): number =>
  Math.min(LIFT_MOST, Math.max(LIFT_LEAST, centimetre(lift + metres)));

/** A nudge's step `step` metres toward `toward` (left, right, forward, back) as the player facing `yaw` (radians
 *  clockwise from north) sees it, along the floor's axis nearest that way, so a gridded piece stays on the grid. */
export function nudgeStep(yaw: number, toward: 'left' | 'right' | 'forward' | 'back', step: number) {
  const sideways = toward === 'left' || toward === 'right';
  const sign = toward === 'left' || toward === 'back' ? -1 : 1;
  const way = sideways ? [Math.cos(yaw), Math.sin(yaw)] : [Math.sin(yaw), -Math.cos(yaw)];
  const [east = 0, southward = 0] = way;
  return Math.abs(east) >= Math.abs(southward)
    ? ([Math.sign(east) * sign * step, 0] as const)
    : ([0, Math.sign(southward) * sign * step] as const);
}

/** A new piece's id: eight lowercase letters or digits from `random`. */
export function mintId(random: () => number = Math.random): string {
  let id = '';
  for (let character = 0; character < 8; character += 1) id += Math.floor(random() * 36).toString(36);
  return id;
}
