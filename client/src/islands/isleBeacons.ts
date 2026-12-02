// A storehouse's beacon seen far off at night: a glowing point at its fire basket, drawn as a far ship's lantern and a
// lit city's lamps are (`GlowPoints`), never under a few pixels across however far off, so it reads from the sea
// kilometres away; near, its fire burns on the basket's coals and lights the tower (isleLights.ts, plumes.ts).
import type { Gpu } from '../gpu.ts';
import { type GlowPoint, GlowPoints } from '../sky/glowPoints.ts';
import { lampsLit, seedAt } from '../sky/lamps.ts';
import { SKY_NOW } from '../sky/skyDriver.ts';
import { MODULE_NAMES } from './isleModules.ts';
import type { IsleShown } from './islePlan.ts';
import { placedPoint } from './islePlaced.ts';

type Point = readonly [number, number, number];

/** The beacon's tower, and its fire's middle over the basket's coals in its frame
 *  (tools/islands/kits/storehouse.py). */
const TOWER = 'common.storehouse.tower';
const FIRE: Point = [0, 0, 12.2];
/** The point's colour, a pitch brazier's flame brighter than a lantern's, its glow's size across, metres, and the
 *  fewest pixels its middle is drawn across, its halo three times that, so it stands plain 6 km off and more. */
const BEACON_COLOUR = [1.9, 1.15, 0.5] as const;
const BEACON_GLOW_M = 10;
const BEACON_LEAST_PX = 6;

/** The glowing point of each beacon the shown islands burn, at its fire. */
export function beaconsOf(isles: readonly IsleShown[]): GlowPoint[] {
  const tower = MODULE_NAMES.indexOf(TOWER);
  return isles.flatMap((isle) =>
    isle.plan.placements.flatMap((placement) => {
      if (placement[0] !== tower) return [];
      const [x, y, z] = placedPoint(FIRE, placement);
      const fire: Point = [x + isle.at[0], y + isle.at[1], z];
      return [{ at: fire, colour: BEACON_COLOUR, sizeM: BEACON_GLOW_M, seed: seedAt(fire), leastPx: BEACON_LEAST_PX }];
    }),
  );
}

/** The beacons' points over the frames, drawn over the water after it as the night comes. */
export class IsleBeacons {
  private readonly gpu: Gpu;
  private glows: GlowPoints | null = null;
  private eye: Point = [0, 0, 0];

  constructor(gpu: Gpu) {
    this.gpu = gpu;
  }

  /** Lays `beacons` for this frame, seen from `eye`. */
  light(beacons: readonly GlowPoint[], eye: Point): void {
    this.eye = eye;
    this.glows ??= new GlowPoints(this.gpu, [], [eye[0], eye[1]]);
    this.glows.set(beacons, [eye[0], eye[1]]);
  }

  /** The points over the finished picture `target`, hidden where the scene's `depth` stands nearer. */
  overWater(encoder: GPUCommandEncoder, target: GPUTextureView, fromEye: Float32Array, depth: GPUTexture): void {
    const lit = lampsLit(SKY_NOW.current.look.daylight);
    this.glows?.draw(encoder, target, depth, fromEye, this.eye, lit, SKY_NOW.current.worldS % 3600);
  }
}
