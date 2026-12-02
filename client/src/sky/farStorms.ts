// The storms at sea round the eye, as the sky draws them far off and the held map shades them: the rules' storm field
// (crates/sky/src/sea_storm.rs) sampled on a grid 64 km a side round the eye every few seconds, each patch of it past
// the storm at sea's threshold gathered into one storm: where its middle is, how wide it is and how hard at its heart.
// The nearest within sight become towers of cloud the sky draws on the horizon (`FAR_STORMS_WGSL`), each moving from
// its last place to its new over the seconds between samples, so a storm is seen to drift with the field, and lit from
// within by the strikes that fall under it. The page decides nothing: a storm stands where the field runs high.
import type { SkyLaw, Strike } from './skyLaw.ts';

/** The grid sampled: its cells' width, metres, and how many a side (64 km round the eye). */
export const GRID_CELL_M = 2_000;
export const GRID_CELLS = 32;
/** How often the field is sampled again, world seconds. */
export const SAMPLE_EVERY_S = 3;
/** How far off a storm is drawn as a tower, metres: seen coming from 20 km, its edge from a little farther. */
export const TOWER_SIGHT_M = 24_000;
/** The most towers drawn at once, the nearest first. */
export const TOWERS_MOST = 6;
/** How far the held map shades the storms round the ship, metres. */
export const MAP_REACH_M = 30_000;

/** A storm gathered from the grid: its middle (world metres), its radius as wide as its patch, how hard at its
 *  heart (0 to 1) and how many cells it holds. */
export interface Storm {
  readonly x: number;
  readonly y: number;
  readonly radiusM: number;
  readonly peak: number;
  readonly cells: number;
}

/** A tower as the sky draws it: its middle from the eye (east, south, metres), its radius, its strength, the light of
 *  the strikes in it now, and its own seed for its billows. */
export interface Tower {
  readonly east: number;
  readonly south: number;
  readonly radiusM: number;
  readonly strength: number;
  readonly flash: number;
  readonly seed: number;
}

/** The storms in a grid `cells` (row by row, `GRID_CELLS` a side, its north-west corner at `corner`) past
 *  `threshold`: each connected patch of cells over it, its middle weighted by how far each cell stands past it. */
export function stormsOf(cells: ArrayLike<number>, corner: readonly [number, number], threshold: number): Storm[] {
  const seen = new Uint8Array(GRID_CELLS * GRID_CELLS);
  const over = (index: number) => (cells[index] ?? 0) > threshold;
  const storms: Storm[] = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || !over(start)) continue;
    let [weight, east, south, peak, count] = [0, 0, 0, 0, 0];
    const waiting = [start];
    seen[start] = 1;
    while (waiting.length > 0) {
      const index = waiting.pop() ?? 0;
      const [column, row] = [index % GRID_CELLS, Math.floor(index / GRID_CELLS)];
      const storm = cells[index] ?? 0;
      const share = storm - threshold;
      weight += share;
      east += share * (column + 0.5);
      south += share * (row + 0.5);
      peak = Math.max(peak, storm);
      count += 1;
      for (const [across, down] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const [next, nextRow] = [column + across, row + down];
        const neighbour = nextRow * GRID_CELLS + next;
        const outside = next < 0 || next >= GRID_CELLS || nextRow < 0 || nextRow >= GRID_CELLS;
        if (outside || seen[neighbour] || !over(neighbour)) continue;
        seen[neighbour] = 1;
        waiting.push(neighbour);
      }
    }
    const middle = [corner[0] + (east / weight) * GRID_CELL_M, corner[1] + (south / weight) * GRID_CELL_M] as const;
    const radiusM = Math.sqrt((count * GRID_CELL_M * GRID_CELL_M) / Math.PI);
    storms.push({ x: middle[0], y: middle[1], radiusM, peak, cells: count });
  }
  return storms;
}

/** How a strike lights its cloud `ageS` after it falls, from beside it (`skyDriver.ts` `flashOf`, near). */
export type StrikeLight = (strike: Strike, ageS: number) => number;

/** How bright the strikes under a storm are at `worldS`, as seen from inside its cloud: at most 1. */
export function flashInside(
  storm: Pick<Storm, 'x' | 'y' | 'radiusM'>,
  strikes: readonly Strike[],
  worldS: number,
  light: StrikeLight,
): number {
  let flash = 0;
  for (const strike of strikes) {
    if (Math.hypot(strike.x - storm.x, strike.y - storm.y) > storm.radiusM * 1.2) continue;
    flash += light(strike, worldS - strike.atS);
  }
  return Math.min(1, flash);
}

/** A storm's seed for its billows, the same for the same patch in every browser while it stands where it does. */
const seedOf = (storm: Storm) =>
  (Math.abs(Math.round(storm.x / 5_000) * 31 + Math.round(storm.y / 5_000) * 17) % 97) / 97;

/** The storms round the eye, sampled every few seconds, and the towers drawn from them each frame. */
export class FarStorms {
  /** The storms of the last sample and the one before, and when the last was taken. */
  private storms: Storm[] = [];
  private before: Storm[] = [];
  private sampledS = Number.NEGATIVE_INFINITY;
  /** The last grid, its corner and threshold, for the held map. */
  grid: {
    readonly cells: Float64Array;
    readonly corner: readonly [number, number];
    readonly threshold: number;
  } | null = null;

  /** Samples the field round `eye` once the last sample is old, a jump in the clock or a long sail away starting
   *  afresh. */
  sample(law: Pick<SkyLaw, 'seaStorms'>, eye: readonly [number, number], worldS: number): void {
    const age = worldS - this.sampledS;
    if (age >= 0 && age < SAMPLE_EVERY_S) return;
    const half = (GRID_CELL_M * GRID_CELLS) / 2;
    const corner = [eye[0] - half, eye[1] - half] as const;
    const read = law.seaStorms(corner[0], corner[1], GRID_CELL_M, GRID_CELLS, GRID_CELLS, worldS);
    if (!read) return;
    const fresh = age < 0 || age > SAMPLE_EVERY_S * 3;
    this.before = fresh ? [] : this.storms;
    this.storms = stormsOf(read.cells, corner, read.threshold);
    this.grid = { cells: read.cells, corner, threshold: read.threshold };
    this.sampledS = worldS;
  }

  /** The storms now, each eased from where its nearest in the sample before stood, over the seconds between. */
  now(worldS: number): Storm[] {
    const share = Math.min(1, Math.max(0, (worldS - this.sampledS) / SAMPLE_EVERY_S));
    return this.storms.map((storm) => {
      const was = this.before.find((old) => Math.hypot(old.x - storm.x, old.y - storm.y) < storm.radiusM + old.radiusM);
      if (!was) return storm;
      const mix = (from: number, to: number) => from + (to - from) * share;
      return { ...storm, x: mix(was.x, storm.x), y: mix(was.y, storm.y), radiusM: mix(was.radiusM, storm.radiusM) };
    });
  }

  /** The towers the sky draws for an eye at `eye`: the nearest storms in sight, at most `TOWERS_MOST`. */
  towers(eye: readonly [number, number], worldS: number, strikes: readonly Strike[], light: StrikeLight): Tower[] {
    return this.now(worldS)
      .map((storm) => ({ storm, away: Math.hypot(storm.x - eye[0], storm.y - eye[1]) - storm.radiusM }))
      .filter(({ away }) => away <= TOWER_SIGHT_M)
      .sort((one, other) => one.away - other.away)
      .slice(0, TOWERS_MOST)
      .map(({ storm }) => ({
        east: storm.x - eye[0],
        south: storm.y - eye[1],
        radiusM: storm.radiusM,
        strength: storm.peak,
        flash: flashInside(storm, strikes, worldS, light),
        seed: seedOf(storm),
      }));
  }
}

/** The storms of a sampled grid within `MAP_REACH_M` of `from`, as the held map shades them. */
export function stormsNear(
  grid: FarStorms['grid'] | undefined,
  from: readonly [number, number],
): { readonly at: readonly [number, number]; readonly radiusM: number }[] {
  if (!grid) return [];
  return stormsOf(grid.cells, grid.corner, grid.threshold)
    .filter((storm) => Math.hypot(storm.x - from[0], storm.y - from[1]) - storm.radiusM <= MAP_REACH_M)
    .map((storm) => ({ at: [storm.x, storm.y] as const, radiusM: storm.radiusM }));
}
