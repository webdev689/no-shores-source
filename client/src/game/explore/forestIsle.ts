// Explore's forest as the page shows it: a tract the room module lays (`forestRules.ts`) shown as the islands' layer
// shows open ground (`openGround.ts`), on a grove's leaf litter, with a grove's meadow of the kit's grass and shrubs
// grown over it, off the trail, off its banks' rock, out from under a cave's roof, out of its pond and clear of where a
// body arrives. The meadow stands nothing solid, so the page alone draws it and the room's ground and blocks are as it
// lays them.
import { groundHeight } from '../../islands/isleGround.ts';
import { gridOf, type IsleShown, type Point2 } from '../../islands/islePlan.ts';
import { type ForestTract, tractBlocks } from '../../rules/forestRules.ts';
import type { GroundLook } from '../../islands/isleGround.ts';
import { CLEAR_OF_ARRIVAL_M, drawnHeights, growMeadow, openIsle } from './openGround.ts';

/** A grove's floor, leaf litter however high it lies, and its meadow's grass and shrubs a square metre, thickest of
 *  any open ground's. */
const LEAF_LITTER = [0.36, 0.28, 0.18] as const;
export const GROVE_GROUND: GroundLook = { inland: LEAF_LITTER, high: LEAF_LITTER, snowM: 1e4 };
export const GROVE_GROWTH = { grass: 0.2, shrubs: 0.03 } as const;

/** How steep ground may be for the meadow to grow on it, its rise over its run: where the islands' ground begins
 *  to turn to rock (`isleShader.ts`, its ground by its slope). */
const SOIL_SLOPE = 0.55;

/** The distance from a point to a segment, metres. */
function toSegment([x, y]: Point2, [fromX, fromY]: Point2, [toX, toY]: Point2): number {
  const [east, south] = [toX - fromX, toY - fromY];
  const length = east * east + south * south;
  const share = length > 0 ? Math.min(1, Math.max(0, ((x - fromX) * east + (y - fromY) * south) / length)) : 0;
  return Math.hypot(x - (fromX + east * share), y - (fromY + south * share));
}

/** A tract's meadow: a grove's, over its ground where it is not rock, off the trail's bare ground, out of its bare
 *  grounds and its pond's reach, and clear of where a body arrives; drawn from its depth, the same each time. */
export function forestMeadow(tract: ForestTract, heights: Float64Array) {
  const { trail, trailHalf, bare, sites, pond } = tract;
  const grid = gridOf(heights);
  const offTrail = (spot: Point2) =>
    trail.slice(1).every((to, turn) => toSegment(spot, trail[turn] ?? to, to) > trailHalf);
  // Its slope over a cell's breadth round it; none where any of it has no ground.
  const soil = ([x, y]: Point2) => {
    const [west, east, north, south] = [
      groundHeight(grid, x - 1, y),
      groundHeight(grid, x + 1, y),
      groundHeight(grid, x, y - 1),
      groundHeight(grid, x, y + 1),
    ];
    if (west === null || east === null || north === null || south === null) return false;
    return Math.hypot((east - west) / 2, (south - north) / 2) < SOIL_SLOPE;
  };
  return growMeadow(
    {
      drawnFrom: tract.stop.depth,
      ring: tract.ring,
      blocks: tractBlocks(tract),
      growth: GROVE_GROWTH,
      grows: (spot) =>
        Math.hypot(spot[0] - sites.arrive[0], spot[1] - sites.arrive[1]) >= CLEAR_OF_ARRIVAL_M &&
        offTrail(spot) &&
        soil(spot) &&
        bare.every(({ at, reach }) => Math.hypot(spot[0] - at[0], spot[1] - at[1]) >= reach) &&
        (!pond || Math.hypot(spot[0] - pond.at[0], spot[1] - pond.at[1]) >= pond.reach),
    },
    heights,
    tract.climate,
  );
}

/** A tract as the islands' layer shows an island, in its own frame at `place` in the world: its modules, its
 *  dungeon's door where it has one, and its meadow on its heights, its floor a grove's leaf litter; and its nodes, so
 *  its trees and ferns are worked and shown worked as an island's are. A block with a pond draws its ground at half
 *  its cells (`finer`), so its bowl's slopes lie where the room's ground and the pond's water have them. */
export function tractIsle(tract: ForestTract, heights: Float64Array, place: Point2 = [0, 0]): IsleShown {
  return openIsle(
    {
      // A tract's id, from -10 001 down by its depth, is none of the sea's islands' nor a hollow's.
      id: -10_000 - tract.stop.depth,
      climate: tract.climate,
      ground: GROVE_GROUND,
      ring: tract.ring,
      placements: [
        ...tract.placements,
        ...(tract.door?.module ? [tract.door.module] : []),
        ...forestMeadow(tract, heights),
      ],
      blocks: tractBlocks(tract),
      nodes: tract.nodes,
      sites: tract.sites,
    },
    tract.pond ? finer(heights) : heights,
    place,
  );
}

/** Ground drawn at half its cells, a vertex at each of the room's cells' middles and one between each two: the room
 *  blends its ground evenly across each square of four middles, so the islands' mesh (a vertex a cell, each square
 *  split in two) then stands a quarter as far off it as at the room's own cells, where across a bowl's steep corners
 *  it would stand a quarter of their fall off. */
export function finer(heights: Float64Array): Float64Array {
  const grid = gridOf(drawnHeights(heights));
  const [columns, rows, cell] = [grid.columns * 2 - 1, grid.rows * 2 - 1, grid.cell / 2];
  const [west, north] = [grid.west + cell / 2, grid.north + cell / 2];
  const out = new Float64Array(5 + columns * rows);
  out.set([west, north, cell, columns, rows]);
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++)
      out[5 + row * columns + column] =
        groundHeight(grid, west + (column + 0.5) * cell, north + (row + 0.5) * cell) ?? Number.NaN;
  return out;
}
