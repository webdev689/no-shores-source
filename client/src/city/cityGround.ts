// The city's ground: a paved plate at the level of each cell the city keeps level (the landmark's and the
// forecourts'), with a skirt down its open sides, so the land's 1 km smoothing never shows a terrace floating or
// buried; the town stands on the land itself, its ways painted on it (the game's groundPaint.ts). And what of the land
// the city keeps clear: its pads, every solid's footprint and its ways.
import { addPolygon, type MeshData } from './mesh.ts';
import { CELL_M, type CityPlan, type PlanCell, type Solid, solidReach } from './plan.ts';
import { SOLID_TEXELS_PER_METRE } from './solidMesh.ts';
import { finished } from './steps.ts';
import { inDense, inRing, offRing, townGround } from './townGround.ts';

/** How far a plate's skirt reaches under it where nothing built stands beside it. */
const SKIRT_M = 30;
/** A tile's turns that mark it paved: laid in the paving picture over the whole plate. */
export const PAVED_TILE = 4;
/** Tiles along a cell's side, and a tile's side in metres: the plates' paving is laid a tile at a time. */
export const TILES = 16;
export const TILE_M = CELL_M / TILES;
/** How far past a way's edge nothing wild grows, metres. */
const WAY_CLEAR_M = 1;

/** The cells a plan's grid holds along each side. */
export const sideOf = (plan: CityPlan): number => Math.round((2 * (plan.centre[0] - plan.grid.west)) / CELL_M);

/** A cell's place in the list of every cell, row by row. */
export const cellIndex = (side: number, column: number, row: number): number => row * side + column;

/** Every levelled cell by its place, with its level. */
export function levelledCells(plan: CityPlan): Map<number, PlanCell & { level: number }> {
  const side = sideOf(plan);
  const levelled = new Map<number, PlanCell & { level: number }>();
  for (const cell of plan.cells)
    if (cell.ground === 'level' && cell.level !== undefined)
      levelled.set(cellIndex(side, cell.column, cell.row), { ...cell, level: cell.level });
  return levelled;
}

/** The cells the drawing indexes by place: every levelled cell, and each other cell of the grid a piece stands in,
 *  levelled for the tiers at its lowest piece's height. */
export function drawnCells(plan: CityPlan): Map<number, PlanCell & { level: number }> {
  const side = sideOf(plan);
  const drawn = levelledCells(plan);
  const byPlace = new Map(plan.cells.map((cell) => [cellIndex(side, cell.column, cell.row), cell]));
  for (const piece of plan.pieces ?? []) {
    const [column, row] = [
      Math.floor((piece.at[0] - plan.grid.west) / CELL_M),
      Math.floor((piece.at[1] - plan.grid.north) / CELL_M),
    ];
    if (column < 0 || row < 0 || column >= side || row >= side) continue;
    const index = cellIndex(side, column, row);
    const known = drawn.get(index);
    if (known && (known.ground === 'level' || known.level <= piece.at[2])) continue;
    const cell = byPlace.get(index) ?? { column, row, ground: 'steep', use: 'open' };
    drawn.set(index, { ...cell, level: piece.at[2] });
  }
  return drawn;
}

/** The levelled cells that stand on a plate of their own: the landmark's and the forecourts', which the city sets to
 *  their level; every other stands on the land. */
function platedCells(plan: CityPlan): Map<number, PlanCell & { level: number }> {
  const plated = levelledCells(plan);
  for (const [index, cell] of plated) if (cell.use !== 'landmark' && cell.use !== 'forecourt') plated.delete(index);
  return plated;
}

/** The plates' tops (positions only, from the city's origin), and their tiles: per tile its layer and quarter turns,
 *  (side x 16) tiles a row, every plate paved. */
export function groundPlates(plan: CityPlan, paving: number): { tops: Float32Array; tiles: Uint8Array; width: number } {
  return finished(groundPlateSteps(plan, paving));
}

/** The plates as `groundPlates` lays them, a cell a step (`steps.ts`). */
export function* groundPlateSteps(
  plan: CityPlan,
  paving: number,
): Generator<void, { tops: Float32Array; tiles: Uint8Array; width: number }> {
  const side = sideOf(plan);
  const byPlace = platedCells(plan);
  // A plan with no plates (a layout's) has a tile texture of one texel, not the grid's whole square, which for layouts
  // spread over kilometres runs to many megabytes and past the device's texture limit.
  const width = byPlace.size ? side * TILES : 1;
  const tiles = new Uint8Array(width * width * 2);
  const tops: number[] = [];
  const ramps = rampRects(plan);
  for (const cell of byPlace.values()) {
    const [west, north] = [
      cell.column * CELL_M + plan.grid.west - plan.centre[0],
      cell.row * CELL_M + plan.grid.north - plan.centre[1],
    ];
    // wound to face up as the city's other faces are, round every ramp laid over the cell
    for (const [left, top, right, bottom] of uncut([west, north, west + CELL_M, north + CELL_M], ramps))
      tops.push(
        ...[left, top, right, bottom, left, bottom, left, top, right, top, right, bottom]
          .map((value, k) => (k % 2 === 0 ? [value] : [value, cell.level]))
          .flat(),
      );
    for (let row = 0; row < TILES; row++)
      for (let column = 0; column < TILES; column++) {
        const slot = ((cell.row * TILES + row) * width + cell.column * TILES + column) * 2;
        tiles[slot] = paving;
        tiles[slot + 1] = PAVED_TILE;
      }
    yield;
  }
  return { tops: new Float32Array(tops), tiles, width };
}

type Rect = readonly [number, number, number, number];

/** The ramps' rectangles (west, north, east, south) from the city's middle, as the plates are laid. */
function rampRects(plan: CityPlan): Rect[] {
  const [x, y] = plan.centre;
  return (plan.ramps ?? []).map(({ bounds: [west, north, east, south] }) => [west - x, north - y, east - x, south - y]);
}

/** What of a rectangle (west, north, east, south) no cut covers, as rectangles: it split along every cut's edges
 *  inside it, the pieces under a cut left out. */
export function uncut(rect: Rect, cuts: readonly Rect[]): Rect[] {
  const within = cuts.filter((cut) => cut[2] > rect[0] && cut[0] < rect[2] && cut[3] > rect[1] && cut[1] < rect[3]);
  if (!within.length) return [rect];
  const lines = (low: number, high: number, sides: number[]): number[] =>
    [...new Set([low, high, ...sides.map((side) => Math.min(high, Math.max(low, side)))])].sort((a, b) => a - b);
  const across = lines(
    rect[0],
    rect[2],
    within.flatMap((cut) => [cut[0], cut[2]]),
  );
  const down = lines(
    rect[1],
    rect[3],
    within.flatMap((cut) => [cut[1], cut[3]]),
  );
  const kept: Rect[] = [];
  for (let i = 0; i + 1 < across.length; i++)
    for (let j = 0; j + 1 < down.length; j++) {
      const [x, y] = [(across[i] + across[i + 1]) / 2, (down[j] + down[j + 1]) / 2];
      if (!within.some((cut) => x > cut[0] && x < cut[2] && y > cut[1] && y < cut[3]))
        kept.push([across[i], down[j], across[i + 1], down[j + 1]]);
    }
  return kept;
}

/** The skirts down each plate's sides that no plate as high stands beside, wound out of the plate. */
export function plateSkirts(
  plan: CityPlan,
  layer: number,
  picture: { width: number; height: number },
  into: (cell: PlanCell) => MeshData,
): void {
  finished(plateSkirtSteps(plan, layer, picture, into));
}

/** The skirts as `plateSkirts` lays them, a cell a step (`steps.ts`). */
export function* plateSkirtSteps(
  plan: CityPlan,
  layer: number,
  picture: { width: number; height: number },
  into: (cell: PlanCell) => MeshData,
): Generator<void, void> {
  const side = sideOf(plan);
  const levelled = platedCells(plan);
  const [scaleU, scaleV] = [SOLID_TEXELS_PER_METRE / picture.width, SOLID_TEXELS_PER_METRE / picture.height];
  const sides = [
    { step: [0, -1], from: [0, 0], to: [1, 0], out: [0, -1, 0] },
    { step: [1, 0], from: [1, 0], to: [1, 1], out: [1, 0, 0] },
    { step: [0, 1], from: [1, 1], to: [0, 1], out: [0, 1, 0] },
    { step: [-1, 0], from: [0, 1], to: [0, 0], out: [-1, 0, 0] },
  ] as const;
  const ramps = rampRects(plan);
  for (const cell of levelled.values()) {
    const [west, north] = [
      cell.column * CELL_M + plan.grid.west - plan.centre[0],
      cell.row * CELL_M + plan.grid.north - plan.centre[1],
    ];
    for (const { step, from, to, out } of sides) {
      const [column, row] = [cell.column + step[0], cell.row + step[1]];
      const beside =
        column >= 0 && row >= 0 && column < side && row < side ? levelled.get(cellIndex(side, column, row)) : undefined;
      if (beside && beside.level >= cell.level) continue;
      const bottom = Math.max(cell.level - SKIRT_M, beside ? beside.level : -Infinity);
      const along = (point: number[]): number => (point[0] - west + point[1] - north) * scaleU;
      for (const [a, b] of skirtSpans(
        [west + from[0] * CELL_M, north + from[1] * CELL_M],
        [west + to[0] * CELL_M, north + to[1] * CELL_M],
        ramps,
      ))
        addPolygon(
          into(cell),
          [
            [a[0], a[1], bottom],
            [b[0], b[1], bottom],
            [b[0], b[1], cell.level],
            [a[0], a[1], cell.level],
          ],
          [out],
          [
            [along(a), -bottom * scaleV],
            [along(b), -bottom * scaleV],
            [along(b), -cell.level * scaleV],
            [along(a), -cell.level * scaleV],
          ],
          layer,
          out,
        );
    }
    yield;
  }
}

/** The pieces of a plate's side from `a` to `b` (square to the world) that no ramp crosses, in the same order. */
function skirtSpans(a: [number, number], b: [number, number], ramps: readonly Rect[]): [number, number][][] {
  const axis = a[1] === b[1] ? 0 : 1;
  const line = a[1 - axis];
  const [low, high] = [Math.min(a[axis], b[axis]), Math.max(a[axis], b[axis])];
  const crossing = ramps.filter((ramp) => ramp[1 - axis] < line && ramp[3 - axis] > line);
  const cuts = crossing.map((ramp): Rect => (axis === 0 ? [ramp[0], -1, ramp[2], 1] : [-1, ramp[1], 1, ramp[3]]));
  const pieces = uncut(axis === 0 ? [low, -1, high, 1] : [-1, low, 1, high], cuts).map((piece) =>
    axis === 0 ? [piece[0], piece[2]] : [piece[1], piece[3]],
  );
  const forward = b[axis] > a[axis];
  const point = (where: number): [number, number] => (axis === 0 ? [where, line] : [line, where]);
  return pieces
    .sort((one, two) => (forward ? one[0] - two[0] : two[0] - one[0]))
    .map(([from, to]) => (forward ? [point(from), point(to)] : [point(to), point(from)]));
}

/** Buckets of the clear ground, this many metres a side. */
const BUCKET_M = 64;

/** Whether a world point lies on the city's pads, under any of its solids, on its squares or on its ways (to a metre
 *  past their edges), or within `reach` metres of them, or in its dense middle but out of its gardens, for nature to
 *  keep off. */
export function clearedGround(plan: CityPlan): (x: number, y: number, reach?: number) => boolean {
  return finished(clearedGroundSteps(plan));
}

/** Solids bucketed a step (`steps.ts`). */
const CLEARED_STEP = 256;

/** The clear ground as `clearedGround` finds it, its solids bucketed a few hundred a step. */
export function* clearedGroundSteps(
  plan: CityPlan,
): Generator<void, (x: number, y: number, reach?: number) => boolean> {
  // the pads, and the box round each square of the town
  const rects: (readonly [number, number, number, number])[] = [
    ...plan.pads.map((pad) => pad.bounds),
    ...(plan.squares ?? []).map(({ ring }) => {
      const [eastings, southings] = [ring.map((point) => point[0]), ring.map((point) => point[1])];
      return [Math.min(...eastings), Math.min(...southings), Math.max(...eastings), Math.max(...southings)] as const;
    }),
  ];
  const solids: Solid[] = [...plan.works, ...plan.landmark, ...plan.social.solids];
  type Entry = { rects: number[]; solids: number[]; clearings: number[]; ways: number[]; gardens: number[] };
  // By row, then column: numbers, never text, as nature asks thousands of points a tile.
  const buckets = new Map<number, Map<number, Entry>>();
  const bucketAt = (column: number, row: number) => buckets.get(row)?.get(column);
  const bucket = (column: number, row: number) => {
    let found = bucketAt(column, row);
    if (!found) {
      found = { rects: [], solids: [], clearings: [], ways: [], gardens: [] };
      const inRow = buckets.get(row) ?? new Map<number, Entry>();
      buckets.set(row, inRow.set(column, found));
    }
    return found;
  };
  const spread = (bounds: readonly number[], add: (entry: Entry) => void): void => {
    for (let row = Math.floor(bounds[1] / BUCKET_M); row <= Math.floor(bounds[3] / BUCKET_M); row++)
      for (let column = Math.floor(bounds[0] / BUCKET_M); column <= Math.floor(bounds[2] / BUCKET_M); column++)
        add(bucket(column, row));
  };
  rects.forEach((rect, k) => spread(rect, (entry) => entry.rects.push(k)));
  yield;
  const clearings = plan.clearings ?? [];
  const reaches = solids.map(solidReach);
  const [cosines, sines] = [solids.map((solid) => Math.cos(solid.turn)), solids.map((solid) => Math.sin(solid.turn))];
  for (const [k, solid] of solids.entries()) {
    spread(
      [solid.at[0] - reaches[k], solid.at[1] - reaches[k], solid.at[0] + reaches[k], solid.at[1] + reaches[k]],
      (entry) => entry.solids.push(k),
    );
    if (k % CLEARED_STEP === CLEARED_STEP - 1) yield;
  }
  clearings.forEach(({ at, radius }, k) =>
    spread([at[0] - radius, at[1] - radius, at[0] + radius, at[1] + radius], (entry) => entry.clearings.push(k)),
  );
  // each way's every length, as its two ends and how far round its line is kept clear
  const lengths: (readonly [number, number, number, number, number])[] = [];
  for (const way of plan.ways ?? []) {
    const reach = way.width / 2 + WAY_CLEAR_M;
    for (let k = 0; k + 1 < way.points.length; k++) {
      const [from, to] = [way.points[k], way.points[k + 1]];
      const [west, east] = [Math.min(from[0], to[0]) - reach, Math.max(from[0], to[0]) + reach];
      const [north, south] = [Math.min(from[1], to[1]) - reach, Math.max(from[1], to[1]) + reach];
      spread([west, north, east, south], (entry) => entry.ways.push(lengths.length));
      lengths.push([from[0], from[1], to[0], to[1], reach]);
    }
    yield;
  }
  // Whether the point is within `out` of what one bucket holds: a box is grown by `out`, its corners square.
  const near = (entry: Entry, x: number, y: number, out: number): boolean => {
    // Counted loops, no iterator: this is asked of thousands of points a tile, from its first call.
    for (let index = 0; index < entry.ways.length; index++) {
      const way = lengths[entry.ways[index]!];
      const fromX = way[0];
      const fromY = way[1];
      const toX = way[2];
      const toY = way[3];
      const reach = way[4];
      const spanX = toX - fromX;
      const spanY = toY - fromY;
      const span = spanX * spanX + spanY * spanY;
      const along = span > 0 ? Math.min(1, Math.max(0, ((x - fromX) * spanX + (y - fromY) * spanY) / span)) : 0;
      if (Math.hypot(x - fromX - spanX * along, y - fromY - spanY * along) <= reach + out) return true;
    }
    for (let index = 0; index < entry.rects.length; index++) {
      const rect = rects[entry.rects[index]!];
      if (x >= rect[0] - out && x <= rect[2] + out && y >= rect[1] - out && y <= rect[3] + out) return true;
    }
    for (let index = 0; index < entry.clearings.length; index++) {
      const { at, radius } = clearings[entry.clearings[index]!];
      if (Math.hypot(x - at[0], y - at[1]) <= radius + out) return true;
    }
    for (let index = 0; index < entry.solids.length; index++) {
      const k = entry.solids[index]!;
      const solid = solids[k];
      const east = x - solid.at[0];
      const south = y - solid.at[1];
      if (solid.lean || solid.roll) {
        if (Math.hypot(east, south) <= reaches[k] + out) return true;
        continue;
      }
      const cosine = cosines[k]!;
      const sine = sines[k]!;
      const across = east * cosine + south * sine;
      const along = -east * sine + south * cosine;
      if (Math.abs(across) <= solid.size[0] / 2 + out && Math.abs(along) <= solid.size[1] / 2 + out) return true;
    }
    return false;
  };
  // In the dense middle the wild grows only in the gardens, a crown wholly inside one; past it, anywhere off what
  // stands.
  const ground = townGround(plan);
  yield;
  const gardens = ground?.gardens ?? [];
  for (const [k, ring] of gardens.entries()) {
    const [eastings, southings] = [ring.map((point) => point[0]), ring.map((point) => point[1])];
    spread([Math.min(...eastings), Math.min(...southings), Math.max(...eastings), Math.max(...southings)], (entry) =>
      entry.gardens.push(k),
    );
    if (k % CLEARED_STEP === CLEARED_STEP - 1) yield;
  }
  const inGarden = (x: number, y: number, out: number) =>
    (bucketAt(Math.floor(x / BUCKET_M), Math.floor(y / BUCKET_M))?.gardens ?? []).some(
      (k) => inRing([x, y], gardens[k]) && offRing([x, y], gardens[k]) >= out,
    );
  // A crown reaching `out` is read in every bucket it spreads over.
  return (x, y, out = 0) => {
    for (let row = Math.floor((y - out) / BUCKET_M); row <= Math.floor((y + out) / BUCKET_M); row++)
      for (let column = Math.floor((x - out) / BUCKET_M); column <= Math.floor((x + out) / BUCKET_M); column++) {
        const entry = bucketAt(column, row);
        if (entry && near(entry, x, y, out)) return true;
      }
    return !!ground && inDense([x, y], ground) && inRing([x, y], ground.inside) && !inGarden(x, y, out);
  };
}
