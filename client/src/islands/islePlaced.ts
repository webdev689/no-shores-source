// Where an island's modules stand: a module's point turned, scaled and stood at its placement, and the box round all
// an island draws.
import { sizeOf } from './isleModules.ts';
import type { IsleGrid, IslePlacement } from './islePlan.ts';

/** A module's turn and scale on the island, as the shader does it: its point turned clockwise from north (x east,
 *  y south: x' = x cos t - y sin t, y' = x sin t + y cos t), scaled, its height lifted again, then stood at its place.
 *  What `isle::dressing::blocks` does to a solid's middle. */
export function placedPoint(
  [x, y, z]: readonly [number, number, number],
  [, atX, atY, atZ, turn, scale, lift]: IslePlacement,
): [number, number, number] {
  const [sine, cosine] = [Math.sin(turn), Math.cos(turn)];
  return [atX + (x * cosine - y * sine) * scale, atY + (x * sine + y * cosine) * scale, atZ + z * scale * lift];
}

/** How far below its foot a module's skirt reaches, a share of its height's scale (Island Modules' 0.8 m). */
const SKIRT_M = 0.8;

/** The box round everything an island draws, in its own frame (west, north, low, then east, south, high): its whole
 *  ground and every module placed on it, each its contract's size about its place, however it is turned. Made once
 *  an island, for every view that culls it. */
export function isleBox(
  grid: IsleGrid,
  placements: readonly IslePlacement[],
): [number, number, number, number, number, number] {
  const box = [
    grid.west,
    grid.north,
    Infinity,
    grid.west + grid.columns * grid.cell,
    grid.north + grid.rows * grid.cell,
    -Infinity,
  ];
  for (const height of grid.heights)
    if (Number.isFinite(height)) [box[2], box[5]] = [Math.min(box[2] ?? 0, height), Math.max(box[5] ?? 0, height)];
  for (const [module, x, y, z, , scale, lift] of placements) {
    const [width = 0, depth = 0, height = 0] = sizeOf(module) ?? [];
    const reach = (Math.hypot(width, depth) / 2) * scale;
    const [foot, top] = [z - SKIRT_M * scale * lift, z + height * scale * lift];
    box[0] = Math.min(box[0] ?? 0, x - reach);
    box[1] = Math.min(box[1] ?? 0, y - reach);
    box[2] = Math.min(box[2] ?? 0, foot, top);
    box[3] = Math.max(box[3] ?? 0, x + reach);
    box[4] = Math.max(box[4] ?? 0, y + reach);
    box[5] = Math.max(box[5] ?? 0, foot, top);
  }
  if (box[2] === Infinity) [box[2], box[5]] = [0, 0];
  return [box[0] ?? 0, box[1] ?? 0, box[2] ?? 0, box[3] ?? 0, box[4] ?? 0, box[5] ?? 0];
}
