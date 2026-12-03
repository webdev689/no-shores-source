// Pictures of Explore's forest for judging its look, drawn headless through the game's own renderer: a tract of a
// region's week's trip, laid by the room module as the room lays it, drawn as a passage's hollow is (the islands'
// ground and modules and the land's own plants, lit by the sky over the region). The game never imports it.
import { type Gpu, TEXTURE_USAGE } from '../../gpu.ts';
import { gridOf, type IsleShown } from '../../islands/islePlan.ts';
import { groundHeight } from '../../islands/isleGround.ts';
import { type ForestTract, startForestDoors } from '../../rules/forestRules.ts';
import type { Shot } from '../camera.ts';
import { hollowGround } from '../passages/hollowLook.ts';
import { hollowFrames, readBack } from '../passages/passageShots.ts';
import { drawnHeights } from '../passages/passageZone.ts';
import { PieceView } from '../passages/pieceView.ts';

const REGION = 'The Beacon Shore';
/** Where the region lies in the world (content/world/regions.json, its centre), whose sky lights its forest. */
const REGION_AT: readonly [number, number] = [2_807_193, 1_207_454];

/** What a tract's picture asks: the week and depth of the trip, `width` by `height` pixels, the world's hour, and the
 *  eye: over the whole tract (`above`), or on the trail a share of the way along it (`along`, 0 at the arrival)
 *  facing on, `back` metres behind and `up` metres over the ground, pitched `pitch` down (a rider's, unless said).
 *  `packs` reads the kits' packs from a prefix of the page's in place of the published ones: pieces not yet published,
 *  built into `client/public`. */
export interface ForestAsked {
  readonly week: number;
  readonly depth: number;
  readonly view?: { readonly width: number; readonly height: number };
  readonly hour?: number;
  readonly above?: boolean;
  readonly along?: number;
  readonly eye?: { readonly back: number; readonly up: number; readonly pitch: number };
  readonly packs?: string;
}

/** A rider's eye: over a horse's back, a little behind the rider's head, looking a little up the trees. */
const RIDER = { back: 4, up: 3.2, pitch: -0.12 };

/** The point a share of the way along the trail from the arrival, and the bearing the trail runs there. */
function alongTrail(
  tract: ForestTract,
  share: number,
): { readonly at: readonly [number, number]; readonly yaw: number } {
  const { trail } = tract;
  const runs = trail.slice(1).map((to, turn) => {
    const from = trail[turn] ?? to;
    return { from, to, run: Math.hypot(to[0] - from[0], to[1] - from[1]) };
  });
  let left = Math.min(1, Math.max(0, share)) * runs.reduce((sum, each) => sum + each.run, 0);
  for (const [number, { from, to, run }] of runs.entries()) {
    if (left <= run || number === runs.length - 1) {
      const into = run > 0 ? Math.min(1, left / run) : 0;
      const spot: [number, number] = [from[0] + (to[0] - from[0]) * into, from[1] + (to[1] - from[1]) * into];
      return { at: spot, yaw: Math.atan2(to[0] - from[0], -(to[1] - from[1])) };
    }
    left -= run;
  }
  return { at: tract.sites.arrive, yaw: tract.sites.facing };
}

/** The eye a tract's picture is drawn from, as `asked` stands it. */
function forestEye(tract: ForestTract, floor: (x: number, y: number) => number | null, asked: ForestAsked): Shot {
  const lens = { fov: 1.1, near: 0.1, far: 2_000 };
  if (asked.above) {
    const [easts, souths] = [tract.ring.map(([x]) => x), tract.ring.map(([, y]) => y)];
    const [width, depth] = [Math.max(...easts) - Math.min(...easts), Math.max(...souths) - Math.min(...souths)];
    const reach = Math.max(width, depth) / 2;
    const yaw = tract.sites.facing;
    const [x, y] = [-Math.sin(yaw) * reach * 0.75, Math.cos(yaw) * reach * 0.75];
    return { eye: [x, y, (floor(0, 0) ?? 0) + reach * 0.9], yaw, pitch: 0.7, ...lens };
  }
  const { at, yaw } =
    asked.along === undefined ? { at: tract.sites.arrive, yaw: tract.sites.facing } : alongTrail(tract, asked.along);
  const { back, up, pitch } = asked.eye ?? RIDER;
  const [x, y] = [at[0] - Math.sin(yaw) * back, at[1] + Math.cos(yaw) * back];
  return { eye: [x, y, (floor(at[0], at[1]) ?? 0) + up], yaw, pitch, ...lens };
}

/** A tract as the islands' layer shows an island, in its own frame: its modules on its heights, its floor the
 *  forest's leaf litter. */
function tractIsle(tract: ForestTract, heights: Float64Array): IsleShown {
  const reach = Math.max(1, ...tract.ring.map(([x, y]) => Math.hypot(x, y)));
  const { sites } = tract;
  return {
    id: -10_000 - tract.stop.depth,
    at: [0, 0],
    climate: tract.climate,
    heights: drawnHeights(heights),
    ground: hollowGround('grove', tract.stop.name, tract.climate),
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
      nodes: [],
      ring: tract.ring,
      placements: tract.placements,
      blocks: tract.blocks,
    },
  };
}

/** A tract of the week's trip at `depth`, drawn as the game draws ground, from the eye `asked` stands, as a PNG's data
 *  URL. */
export async function forestShot(asked: ForestAsked): Promise<string> {
  const view = asked.view ?? { width: 1280, height: 720 };
  const answer = await fetch('/room.wasm');
  const doors = startForestDoors((await WebAssembly.instantiate(await answer.arrayBuffer(), {})).instance);
  const tract = doors.tract(REGION, asked.week, asked.depth);
  const heights = doors.heights(REGION, asked.week, asked.depth);
  if (!tract || !heights) throw new Error(`no forest at depth ${asked.depth} of week ${asked.week}`);
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('no GPU adapter');
  const device = await adapter.requestDevice();
  const format: GPUTextureFormat = 'rgba8unorm';
  const target = device.createTexture({
    size: [view.width, view.height],
    format,
    usage: TEXTURE_USAGE.renderAttachment | TEXTURE_USAGE.copySource,
  });
  const gpu = { device, format, context: { getCurrentTexture: () => target } } as unknown as Gpu;
  const grid = gridOf(heights);
  const shot = forestEye(tract, (x, y) => groundHeight(grid, x, y), asked);
  const pieces = new PieceView(gpu);
  const lit = { at: REGION_AT, hour: asked.hour ?? 11 };
  await hollowFrames(gpu, tractIsle(tract, heights), shot, lit, () => pieces, asked.packs ?? null);
  const picture = await readBack(device, target);
  // A device let go, so the software GPU keeps room for the next picture's.
  device.destroy();
  return picture;
}
