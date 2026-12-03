// How much of a city is drawn how: each cell's buildings whole near the eye, as their masses further out, and as one
// hull a building past that, with a band at each change where the two dither into each other so nothing pops. Every
// test is on the eye's distance to the cell's middle at its level, the same on the CPU and in the shaders.

/** Within this the cells are whole (forged models and props); the band below it dithers them into masses. A city's
 *  dense middle stands its rows within it of the plaza, and past it each terrace is one mass. */
export const NEAR_M = 260;
export const NEAR_BAND_M = 52;
/** Within this the cells are masses; past it each building is one hull. */
export const FAR_M = 2600;
export const FAR_BAND_M = 400;

/** Marked beside a model instance's tier: a building, its model's y its height over its floor, so its walls gather
 *  grime toward the ground and its roofs moss (cityShaders.ts `weathered`). */
export const FOOTED = 16;

/** A ruin's middle-distance crystal: how far from the eye a chunk's is drawn, metres (past the near cells, to where a
 *  heavily overtaken building's crystal is a few pixels; crystalInstances.ts). */
export const MIDDLE_M = 1200;
/** The band short of `MIDDLE_M` over which it fades out, dithered as the buildings' tiers are, so none pops. */
export const MIDDLE_BAND_M = 300;

/** How far a middle-distance formation `distance` metres from the eye has faded out: 0 whole, 1 gone. The city's
 *  shaders fade it alike (cityShaders.ts `crystal_fade`). */
export const middleFade = (distance: number): number =>
  Math.min(1, Math.max(0, (distance - (MIDDLE_M - MIDDLE_BAND_M)) / MIDDLE_BAND_M));

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** How far a cell has turned from whole to masses (0 whole, 1 masses), and from masses to hulls. */
export function tierFades(distance: number): { toMasses: number; toHulls: number } {
  return {
    toMasses: clamp01((distance - (NEAR_M - NEAR_BAND_M)) / NEAR_BAND_M),
    toHulls: clamp01((distance - (FAR_M - FAR_BAND_M)) / FAR_BAND_M),
  };
}

export type Tier = 'whole' | 'masses' | 'hulls';

/** The tiers a cell at this distance is drawn in: one, or two inside a band. */
export function tiersAt(distance: number): Tier[] {
  const { toMasses, toHulls } = tierFades(distance);
  const tiers: Tier[] = [];
  if (toMasses < 1) tiers.push('whole');
  if (toMasses > 0 && toHulls < 1) tiers.push('masses');
  if (toHulls > 0) tiers.push('hulls');
  return tiers;
}

/** Whether a pixel whose dither threshold (0 to 1) is `threshold` keeps a tier's fragment: of two tiers in a band
 *  exactly one does, so the pair always covers the pixel once. */
export function keeps(tier: Tier, distance: number, threshold: number): boolean {
  const { toMasses, toHulls } = tierFades(distance);
  if (tier === 'whole') return threshold >= toMasses;
  if (tier === 'masses') return threshold < toMasses && threshold >= toHulls;
  return threshold < toHulls;
}

/** How near and far a box comes to the eye. */
export interface Reach {
  nearest: number;
  farthest: number;
}

/** The nearest and farthest a box (low and high corners, measured from the eye) reaches. */
export function boxReach(low: readonly number[], high: readonly number[]): Reach {
  return reachFrom(low, high, ORIGIN, { nearest: 0, farthest: 0 });
}

const ORIGIN = [0, 0, 0] as const;

/** The nearest and farthest a box (its low and high corners, as `eye` is measured) reaches from `eye`, laid into
 *  `out`, which a frame keeps for every box it asks of. */
export function reachFrom(low: readonly number[], high: readonly number[], eye: readonly number[], out: Reach): Reach {
  let nearest = 0,
    farthest = 0;
  for (let axis = 0; axis < 3; axis++) {
    const from = low[axis] - eye[axis];
    const to = high[axis] - eye[axis];
    const gap = Math.max(from, 0, -to);
    nearest += gap * gap;
    const most = Math.max(Math.abs(from), Math.abs(to));
    farthest += most * most;
  }
  out.nearest = Math.sqrt(nearest);
  out.farthest = Math.sqrt(farthest);
  return out;
}

/** Whether cells whose middles come from `nearest` to `farthest` of the eye may need each tier. */
export const reachesWhole = (nearest: number): boolean => nearest < NEAR_M;
export const reachesMasses = (nearest: number, farthest: number): boolean =>
  nearest < FAR_M && farthest > NEAR_M - NEAR_BAND_M;
export const reachesHulls = (farthest: number): boolean => farthest > FAR_M - FAR_BAND_M;

/** The tiers a group of cells may need, from how near and far its cells' middles come. */
export function tiersReached(nearest: number, farthest: number): Set<Tier> {
  const reached = new Set<Tier>();
  if (reachesWhole(nearest)) reached.add('whole');
  if (reachesMasses(nearest, farthest)) reached.add('masses');
  if (reachesHulls(farthest)) reached.add('hulls');
  return reached;
}
