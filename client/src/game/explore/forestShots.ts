// Pictures of Explore's forest for judging its look, drawn headless through the game's own renderer: a tract of a
// hub town's week's trip, laid by the room module as the room lays it, drawn as a passage's hollow is (the islands'
// ground and modules and the land's own plants, lit by the sky over the region), and its pond's water as the game's
// scene draws it. The game never imports it.
import { type Gpu, TEXTURE_USAGE } from '../../gpu.ts';
import { gridOf } from '../../islands/islePlan.ts';
import { groundHeight } from '../../islands/isleGround.ts';
import { type ForestTract, startForestDoors } from '../../rules/forestRules.ts';
import type { Shot } from '../camera.ts';
import { hollowFrames, readBack } from '../passages/passageShots.ts';
import { PieceView } from '../passages/pieceView.ts';
import { tractIsle } from './forestIsle.ts';
import { pondField } from './forestPond.ts';

/** The hub town whose forest is pictured: Underbough's, on the Beacon Shore. */
const HUB = 'underbough';

/** What a tract's picture asks: the week and depth of the trip, `width` by `height` pixels, the world's hour, and the
 *  eye: over the whole tract (`above`), at its pond (`pond`: `back` metres from its middle on the arrival's side,
 *  facing it), or on the trail a share of the way along it (`along`, 0 at the arrival) facing on; `back` metres
 *  behind and `up` metres over the ground, pitched `pitch` down (a rider's on the trail, unless said).
 *  `packs` reads the kits' packs from a prefix of the page's in place of the published ones: pieces not yet published,
 *  built into `client/public`. */
export interface ForestAsked {
  readonly week: number;
  readonly depth: number;
  readonly view?: { readonly width: number; readonly height: number };
  readonly hour?: number;
  readonly above?: boolean;
  readonly along?: number;
  readonly pond?: boolean;
  readonly eye?: { readonly back: number; readonly up: number; readonly pitch: number };
  readonly packs?: string;
}

/** A rider's eye: over a horse's back, a little behind the rider's head, looking a little up the trees. */
const RIDER = { back: 4, up: 3.2, pitch: -0.12 };
/** One on foot at a pond's shore, where a cast is taken from: looking down onto its water. */
const ON_SHORE = { back: 5, up: 1.7, pitch: 0.3 };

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
  throw new Error('the trail has no way through');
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
  if (asked.pond) {
    if (!tract.pond) throw new Error(`no pond at depth ${tract.stop.depth}`);
    const { at } = tract.pond;
    const yaw = Math.atan2(at[0] - tract.sites.arrive[0], -(at[1] - tract.sites.arrive[1]));
    const { back, up, pitch } = asked.eye ?? ON_SHORE;
    const [x, y] = [at[0] - Math.sin(yaw) * back, at[1] + Math.cos(yaw) * back];
    return { eye: [x, y, (floor(x, y) ?? 0) + up], yaw, pitch, ...lens };
  }
  const { at, yaw } =
    asked.along === undefined ? { at: tract.sites.arrive, yaw: tract.sites.facing } : alongTrail(tract, asked.along);
  const { back, up, pitch } = asked.eye ?? RIDER;
  const [x, y] = [at[0] - Math.sin(yaw) * back, at[1] + Math.cos(yaw) * back];
  return { eye: [x, y, (floor(at[0], at[1]) ?? 0) + up], yaw, pitch, ...lens };
}

/** A tract of the week's trip at `depth`, drawn as the game draws ground, from the eye `asked` stands, as a PNG's data
 *  URL. */
export async function forestShot(asked: ForestAsked): Promise<string> {
  const view = asked.view ?? { width: 1280, height: 720 };
  const answer = await fetch('/room.wasm');
  const doors = startForestDoors((await WebAssembly.instantiate(await answer.arrayBuffer(), {})).instance);
  const tract = doors.tract(HUB, asked.week, asked.depth);
  const heights = doors.heights(HUB, asked.week, asked.depth);
  if (!tract || !heights) throw new Error(`no forest at depth ${asked.depth} of week ${asked.week}`);
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('no GPU adapter');
  const device = await adapter.requestDevice();
  // A device let go however the picture ends, so the software GPU keeps room for the next picture's.
  try {
    return await drawn(device, tract, heights, asked, view);
  } finally {
    device.destroy();
  }
}

/** The picture of a tract drawn on `device` from the eye `asked` stands, as a PNG's data URL. */
async function drawn(
  device: GPUDevice,
  tract: ForestTract,
  heights: Float64Array,
  asked: ForestAsked,
  view: { readonly width: number; readonly height: number },
): Promise<string> {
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
  const lit = {
    at: tract.regionAt,
    hour: asked.hour ?? 11,
    ...(tract.pond && { still: pondField(tract.pond, heights) }),
  };
  await hollowFrames(gpu, tractIsle(tract, heights), shot, lit, () => pieces, asked.packs ?? null);
  return readBack(device, target);
}
