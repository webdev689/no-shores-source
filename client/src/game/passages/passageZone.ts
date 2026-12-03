// A passage zone as the page draws and stands it: under ground its layout, drawn by the dungeon's renderer as a
// dungeon is; above ground its hollow, drawn by the islands' layer as an island's ground and modules are, with no sea
// and no continent's land round it; and in both the floor a body is predicted on, as the room stands it.
import { type DungeonLayout, readDungeon } from '../dungeonLayout.ts';
import { groundHeight, type GroundLook } from '../../islands/isleGround.ts';
import {
  gridOf,
  type IsleBlock,
  type IslePlacement,
  type IslePlan,
  type IsleShown,
  type Point2,
} from '../../islands/islePlan.ts';
import { MODULE_NAMES } from '../../islands/isleModules.ts';
import type { PassagePlan } from '../../rules/passageRules.ts';
import { hollowGround, meadow } from './hollowLook.ts';
import { pieceModule, type PieceState } from './passagePieces.ts';

/** The floor of every passage under ground, as the Forge lays it (crates/dungeon `FLOOR_M`). */
export const UNDER_FLOOR_M = 0;

/** A zone under ground's layout for the dungeon's renderer; null for one above ground. */
export const zoneLayout = (plan: PassagePlan): DungeonLayout | null =>
  plan.ground.kind === 'under' ? readDungeon(plan.ground.layout) : null;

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

/** A zone above ground as the islands' layer shows an island (`openIsle`), in the zone's own frame at `at` in the
 *  world: its modules and its meadow on its heights (`room_passage_heights`), drawn from the kit of the climate the
 *  room dressed it in. Null for a zone under ground. */
export function zoneIsle(plan: PassagePlan, heights: Float64Array, place: Point2 = [0, 0]): IsleShown | null {
  const ground = plan.ground;
  if (ground.kind !== 'open') return null;
  return openIsle(
    {
      // A hollow's id, from 0 down, is none of the sea's islands'.
      id: -plan.zone.number,
      climate: plan.climate,
      ...(plan.zone.ground.kind === 'open'
        ? { ground: hollowGround(plan.zone.ground.form, plan.zone.name, plan.climate) }
        : {}),
      ring: ground.ring,
      placements: [...ground.placements, ...meadow(plan, heights, plan.climate)],
      blocks: ground.blocks,
      sites: plan.sites,
    },
    heights,
    place,
  );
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

/** The floor a body stands on at (x, y) of the zone's frame, as the room stands it: the Forge's floor under ground,
 *  the hollow's heights above (null off its ground). */
export function floorOf(plan: PassagePlan, heights: Float64Array | null): (x: number, y: number) => number | null {
  if (plan.ground.kind === 'under') return () => UNDER_FLOOR_M;
  if (!heights) throw new Error(`zone ${plan.zone.number} is above ground and was given no heights`);
  const grid = gridOf(heights);
  return (x, y) => groundHeight(grid, x, y);
}

/** A hollow with the passages' pieces standing in it as the islands' kit's modules, each as the deal stands for the
 *  player (`pieceModule`): `done` whether the deal is done; the lamp's and a dead lamp's lantern cold till lit. */
export function withPieces(isle: IsleShown, plan: PassagePlan, state: PieceState, done: boolean): IsleShown {
  const placed = plan.pieces.flatMap((piece): IslePlacement[] => {
    const module = MODULE_NAMES.indexOf(pieceModule(piece, state, done) ?? '');
    const lit = piece.kind === 'lamp' ? state.lampLit : piece.kind !== 'kindle' || state.kindled.includes(piece.number);
    return module < 0 ? [] : [[module, piece.at[0], piece.at[1], piece.at[2], piece.facing, 1, 1, lit ? 0 : 1]];
  });
  return { ...isle, plan: { ...isle.plan, placements: [...isle.plan.placements, ...placed] } };
}
