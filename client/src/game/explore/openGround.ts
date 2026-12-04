// Open ground as the page draws it: a ground the room lays (a block of a hub town's forest, a passage zone's hollow)
// shown as the islands' layer shows an island, with no sea and no continent's land round it, its heights drawn out to
// a rim past where its ground ends for a body; and the meadow of the islands' kit's grass and shrubs grown over it.
// Neither the rim nor the meadow stands anything solid, so the page alone draws them and the room's ground and blocks
// are as it lays them.
import { groundHeight, type GroundLook } from '../../islands/isleGround.ts';
import { kitOfClimate, MODULE_NAMES } from '../../islands/isleModules.ts';
import {
  gridOf,
  type IsleBlock,
  type IslePlacement,
  type IslePlan,
  type IsleShown,
  type Point2,
} from '../../islands/islePlan.ts';
import { hashOf } from '../../nature/scatter.ts';

/** Open ground as the islands' layer shows an island: its id (none of the sea's islands', which count from 1), its
 *  climate, whose kit its modules are drawn from, its floor's look where not its climate's, its ring, modules and
 *  blocks, and where a body arrives and faces and the way in it came by. */
export interface OpenGround {
  readonly id: number;
  readonly climate: string;
  readonly ground?: GroundLook;
  readonly ring: readonly Point2[];
  readonly placements: readonly IslePlacement[];
  readonly blocks: readonly IsleBlock[];
  /** Its life skills' nodes, as an island's plan lists them; none where the room stands none. */
  readonly nodes?: IslePlan['nodes'];
  readonly sites: {
    readonly arrive: Point2;
    readonly facing: number;
    readonly wayIn: { readonly at: Point2; readonly facing: number };
  };
}

/** Open ground (`OpenGround`) as the islands' layer shows an island, in its own frame at `place` in the world: its
 *  modules on its heights, drawn where a cell holds none as `drawnHeights` draws them. The rest of an island's plan
 *  (its landing, its dungeon door, its wrecks) open ground has none of, and the layer draws none of it. */
export function openIsle(open: OpenGround, heights: Float64Array, place: Point2 = [0, 0]): IsleShown {
  const reach = Math.max(1, ...open.ring.map(([x, y]) => Math.hypot(x, y)));
  const { sites } = open;
  return {
    id: open.id,
    at: place,
    climate: open.climate,
    heights: drawnHeights(heights),
    ...(open.ground ? { ground: open.ground } : {}),
    plan: {
      kind: 'cove',
      dungeon: '',
      radius: reach,
      reach,
      landing: sites.facing,
      anchorage: sites.arrive,
      spawns: [sites.arrive],
      facing: sites.facing,
      door: { at: sites.wayIn.at, facing: sites.wayIn.facing, style: '' },
      landmark: null,
      guards: [],
      camp: null,
      wrecks: [],
      ring: open.ring,
      placements: open.placements,
      ...(open.nodes ? { nodes: open.nodes } : {}),
      blocks: open.blocks,
    },
  };
}

/** A hollow's heights as the page draws them: each cell that holds none (past a wall's lip, where its ground ends for
 *  a body) drawn at the height of the nearest cell that holds one, so the rim round the hollow stands as land. The
 *  body is still predicted on the heights as they come. */
export function drawnHeights(heights: Float64Array): Float64Array {
  const drawn = heights.slice();
  const [columns, rows] = [drawn[3] ?? 0, drawn[4] ?? 0];
  const height = (cell: number): number => drawn[5 + cell] ?? Number.NaN;
  let front: number[] = [];
  for (let cell = 0; cell < columns * rows; cell++) if (Number.isFinite(height(cell))) front.push(cell);
  while (front.length > 0) {
    const next: number[] = [];
    for (const cell of front) {
      const [column, row] = [cell % columns, Math.floor(cell / columns)];
      const beside = [
        column > 0 ? cell - 1 : -1,
        column + 1 < columns ? cell + 1 : -1,
        row > 0 ? cell - columns : -1,
        row + 1 < rows ? cell + columns : -1,
      ];
      for (const other of beside) {
        if (other < 0 || Number.isFinite(height(other))) continue;
        drawn[5 + other] = height(cell);
        next.push(other);
      }
    }
    front = next;
  }
  return drawn;
}

/** How far a meadow keeps from where a body arrives, metres. */
export const CLEAR_OF_ARRIVAL_M = 3;

/** Whether a point lies inside a ring, by the crossings of a ray east from it. */
function inside(ring: readonly Point2[], [x, y]: Point2): boolean {
  let crossings = 0;
  ring.forEach(([fromX, fromY], index) => {
    const [toX, toY] = ring[(index + 1) % ring.length] ?? [fromX, fromY];
    if (fromY > y !== toY > y && x < fromX + ((y - fromY) * (toX - fromX)) / (toY - fromY)) crossings++;
  });
  return crossings % 2 === 1;
}

/** Where a meadow grows: inside its ring, through none of its blocks, as thick as `growth` says a square metre, drawn
 *  from `drawnFrom` the same each time, and wherever else `grows` allows. */
export interface MeadowGround {
  readonly drawnFrom: number;
  readonly ring: readonly Point2[];
  readonly blocks: readonly IsleBlock[];
  readonly growth: { readonly grass: number; readonly shrubs: number };
  readonly grows: (spot: Point2) => boolean;
}

/** The kit's grass and shrubs grown over open ground (`MeadowGround`) on its heights. */
export function growMeadow(ground: MeadowGround, heights: Float64Array, climate: string): IslePlacement[] {
  const { ring, blocks, growth } = ground;
  const kit = kitOfClimate(climate) ?? 'temperate';
  const [grass, ...shrubs] = [`${kit}.grass`, `${kit}.shrub.a`, `${kit}.shrub.b`].map((name) =>
    MODULE_NAMES.indexOf(name),
  );
  const [west, east] = [Math.min(...ring.map(([x]) => x)), Math.max(...ring.map(([x]) => x))];
  const [north, south] = [Math.min(...ring.map(([, y]) => y)), Math.max(...ring.map(([, y]) => y))];
  const grid = gridOf(heights);
  const drawn = (seed: number, draw: number) => hashOf(ground.drawnFrom, seed, draw) / 4294967296;
  const clear = (spot: Point2) =>
    inside(ring, spot) &&
    blocks.every(
      ([left, top, right, bottom]) => spot[0] < left || spot[0] > right || spot[1] < top || spot[1] > bottom,
    ) &&
    ground.grows(spot);
  const area = (east - west) * (south - north);
  const placed: IslePlacement[] = [];
  const grow = (count: number, modules: readonly number[], sizes: readonly [number, number], salt: number) => {
    for (let index = 0; index < count; index++) {
      const seed = salt * 1_000_003 + index;
      const spot: Point2 = [west + (east - west) * drawn(seed, 0), north + (south - north) * drawn(seed, 1)];
      const module = modules[Math.floor(drawn(seed, 2) * modules.length)] ?? -1;
      const z = groundHeight(grid, spot[0], spot[1]);
      if (module < 0 || z === null || !clear(spot)) continue;
      const scale = sizes[0] + (sizes[1] - sizes[0]) * drawn(seed, 3);
      placed.push([module, spot[0], spot[1], z, drawn(seed, 4) * 2 * Math.PI, scale, 1]);
    }
  };
  grow(Math.round(area * growth.grass), [grass ?? -1], [0.8, 1.3], 1);
  grow(Math.round(area * growth.shrubs), shrubs, [0.7, 1.2], 2);
  return placed;
}
