// Pictures of the life skills' work on an island, headless, for `tools/uiShot.mjs` (`tools/workShots.json`): an
// island's node as the room module plans it, worked as its act's answer draws it (a tree falling or down to its stump,
// a rock cracked, a patch reaped, or a node spent), by the islands' own drawers and the fight's marks (the cut, the
// stump's top, the pieces and chips), as `passageShots.ts` `hollowFrames` draws them. The game never imports it.
import { TEXTURE_USAGE, type Gpu } from '../../gpu.ts';
import { type IsleShown, gridOf, readIslePlan } from '../../islands/islePlan.ts';
import { groundHeight } from '../../islands/isleGround.ts';
import { islePlanner } from '../../network/islePlans.ts';
import { rockCrackSeed } from '../../veinCrack.ts';
import type { Shot } from '../camera.ts';
import { hollowFrames, readBack } from '../passages/passageShots.ts';
import { PieceView } from '../passages/pieceView.ts';
import type { Vec3 } from './contact.ts';
import { isleNodeLook, type NodeLook } from './nodeShapes.ts';
import type { SkillAct, WorkShown } from './skillAct.ts';
import { FALL } from './treeFall.ts';
import { type WorkDrawn, WorkScene } from './workShown.ts';

/** What a picture asks: the island's climate and first seed tried, the node's growth (0 a tree, 1 a rock, 2 a shrub),
 *  the work shown (`share` of the way through it: the fall, the crack, the plants reaped), the eye `back` m from the
 *  node and `up` m over the ground there, and the world's hour. */
export interface WorkAsked {
  readonly climate: string;
  readonly growth: 0 | 1 | 2;
  readonly work: 'whole' | 'working' | 'felled' | 'spent';
  readonly share?: number;
  readonly seed?: number;
  readonly back?: number;
  readonly up?: number;
  readonly hour?: number;
}

/** The work drawn on `look`, the eye looking from `toward` (along the ground, unit): a tree's fall `share` of the way
 *  down, a rock's crack `share` open, a patch's plants `share` reaped. */
function workOn(
  look: NodeLook,
  asked: WorkAsked,
  toward: readonly [number, number],
  floor: (east: number, south: number) => number,
): WorkDrawn {
  const scene = new WorkScene();
  const share = asked.share ?? 0.5;
  const shape = look.shape;
  const still: Vec3 = [0, 0, 0];
  const drawnAt = (now: number, work: WorkShown | null, spent: readonly NodeLook[] = []) => {
    const act = work && ({ skill: look.skill, work, middle: still } as unknown as SkillAct);
    return scene.frame({ now, act, look, step: null, spent, standing: new Set(), eye: still, feet: still, floor });
  };
  if (asked.work === 'spent') return drawnAt(0, null, [look]);
  if (asked.work === 'whole' || !shape) return drawnAt(0, null);
  if (shape.kind === 'rock')
    return drawnAt(0, { kind: 'rock', crack: share, seed: rockCrackSeed(shape.middle), broken: false, face: null });
  if (shape.kind === 'patch') {
    const down = shape.plants.map((_plant, index) => index).slice(0, Math.round(share * shape.plants.length));
    return drawnAt(0, { kind: 'patch', down });
  }
  // Felled across the view, to its left.
  drawnAt(0, { kind: 'tree', cut: null, shudder: null, felled: { way: [-toward[1], toward[0]], since: 0 } });
  return drawnAt(asked.work === 'felled' ? FALL.seconds + 1 : FALL.seconds * share, null);
}

/** An island's first node of the growth asked, worked as asked and drawn as the game draws it, as a PNG's data URL. */
export async function workShot(asked: WorkAsked): Promise<string> {
  const planner = islePlanner((await WebAssembly.instantiateStreaming(fetch('/room.wasm'), {})).instance);
  for (let seed = asked.seed ?? 1; seed < (asked.seed ?? 1) + 200; seed++) {
    const built = planner(String(seed), asked.climate, [0, 0]);
    const plan = built && readIslePlan(built.json);
    const node = plan?.nodes?.findIndex(([, growth]) => growth === asked.growth) ?? -1;
    if (!built || !plan || node < 0) continue;
    const shown: IsleShown = { id: seed, at: [0, 0], climate: asked.climate, plan, heights: built.heights };
    const look = isleNodeLook(shown, node);
    const shape = look?.shape;
    if (!look || !shape) continue;
    const spot = shape.kind === 'tree' ? shape.foot : shape.kind === 'rock' ? shape.middle : (shape.plants[0] ?? null);
    if (!spot) continue;
    // From the island's middle side of it, as the room stands its gatherer.
    const apart = Math.hypot(spot[0], spot[1]) || 1;
    const toward = [-spot[0] / apart, -spot[1] / apart] as const;
    const [back, up] = [asked.back ?? 7, asked.up ?? 1.7];
    const [eyeX, eyeY] = [spot[0] + toward[0] * back, spot[1] + toward[1] * back];
    const grid = gridOf(built.heights);
    const ground = (east: number, south: number) => groundHeight(grid, east, south) ?? spot[2];
    const floor = ground(eyeX, eyeY);
    const aim = spot[2] + (shape.kind === 'tree' ? shape.height / 3 : 0.3);
    const eye: [number, number, number] = [eyeX, eyeY, floor + up];
    const shot: Shot = {
      eye,
      yaw: Math.atan2(spot[0] - eyeX, -(spot[1] - eyeY)),
      pitch: Math.atan2(eye[2] - aim, back),
      fov: 1.1,
      near: 0.1,
      far: 2_000,
    };
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) throw new Error('no GPU adapter');
    const device = await adapter.requestDevice();
    const usage = TEXTURE_USAGE.renderAttachment | TEXTURE_USAGE.copySource;
    const target = device.createTexture({ size: [960, 540], format: 'rgba8unorm', usage });
    const gpu = { device, format: 'rgba8unorm', context: { getCurrentTexture: () => target } } as unknown as Gpu;
    const pieces = new PieceView(gpu);
    const lit = { at: [0, 0] as const, hour: asked.hour ?? 11 };
    await hollowFrames(gpu, shown, shot, lit, () => pieces, null, workOn(look, asked, toward, ground));
    const picture = await readBack(device, target);
    device.destroy();
    return picture;
  }
  throw new Error(`no island of ${asked.climate} has a node of growth ${asked.growth}`);
}
