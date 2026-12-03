// The ground inside a city's wall: in its dense middle, where the town stands in rows, every street, lane and market
// paved in cobbles, each road in laid with large flags, and the yards round its buildings packed earth; past the dense
// middle toward the wall the land keeps its own grass, its gardens and fields, its streets trodden earth. In the dense
// middle the wild's plants grow only in the gardens; past it, as on the land. The terrain paints it (the game's
// groundPaint.ts) and nature keeps off it (cityGround.ts `clearedGround`).
import type { CityPlan } from './plan.ts';

/** How far past a market square's edge its paving runs, metres: the shops' fronts round it. */
export const MARKET_PAVED_M = 12;
/** How far past each side of a road in its paving runs, metres. */
export const ROAD_BAND_M = 4;
/** How far round a building in the dense middle its yard of packed earth runs past its walls, metres, its walls
 *  read as a square of a middling house's half from its middle: rows back to back share theirs, and ground no
 *  building stands by keeps the land's own. */
export const YARD_M = 8;
const HOUSE_HALF_M = 5;

type Ring = readonly (readonly [number, number])[];

/** A walled city's ground: the ring inside its wall, its dense middle, its yards there, the paved rings round its
 *  markets, and its gardens. */
export type TownGround = {
  readonly inside: Ring;
  readonly yards: readonly Ring[];
  readonly dense: { readonly at: readonly [number, number]; readonly radius: number };
  readonly markets: readonly Ring[];
  readonly gardens: readonly Ring[];
};

/** A city's ground inside its wall, or null for a plan with no wall (a layout's). */
export function townGround(plan: CityPlan): TownGround | null {
  const footprint = plan.footprint;
  if (!footprint?.rays.length) return null;
  const inside = footprint.rays.map(({ direction, reach }): [number, number] => [
    footprint.centre[0] + direction[0] * reach,
    footprint.centre[1] + direction[1] * reach,
  ]);
  const markets = (plan.squares ?? []).flatMap(({ kind, ring }): Ring[] => {
    if (kind !== 'Market') return [];
    const [eastings, southings] = [ring.map((point) => point[0]), ring.map((point) => point[1])];
    const [west, north] = [Math.min(...eastings) - MARKET_PAVED_M, Math.min(...southings) - MARKET_PAVED_M];
    const [east, south] = [Math.max(...eastings) + MARKET_PAVED_M, Math.max(...southings) + MARKET_PAVED_M];
    return [
      [
        [west, north],
        [east, north],
        [east, south],
        [west, south],
      ],
    ];
  });
  const dense = { at: plan.centre, radius: plan.dense ?? 0 };
  // each building's middle, a square round it turned with it, out past its walls by the yard
  const yards = (plan.pieces ?? []).flatMap(({ building, at, yaw }): Ring[] => {
    if (!building || Math.hypot(at[0] - dense.at[0], at[1] - dense.at[1]) > dense.radius) return [];
    const [sine, cosine] = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
    const half = HOUSE_HALF_M + YARD_M;
    return [
      [
        [-half, -half],
        [half, -half],
        [half, half],
        [-half, half],
      ].map(([x, z]): [number, number] => [at[0] + x * cosine - z * sine, at[1] + x * sine + z * cosine]),
    ];
  });
  return {
    inside,
    yards,
    dense,
    markets,
    gardens: (plan.gardens ?? []).map((garden) => garden.map(([east, south]): [number, number] => [east, south])),
  };
}

/** Whether a point lies inside a ring of corners (the even-odd rule). */
export function inRing(point: readonly number[], ring: Ring): boolean {
  let inside = false;
  for (let k = 0, last = ring.length - 1; k < ring.length; last = k++) {
    const [a, b] = [ring[k], ring[last]];
    if (a[1] > point[1] !== b[1] > point[1] && point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0])
      inside = !inside;
  }
  return inside;
}

/** How far a point lies from a ring's nearest edge. */
export function offRing(point: readonly number[], ring: Ring): number {
  let nearest = Infinity;
  for (let k = 0, last = ring.length - 1; k < ring.length; last = k++) {
    const [from, to] = [ring[last], ring[k]];
    const [spanX, spanY] = [to[0] - from[0], to[1] - from[1]];
    const length = spanX * spanX + spanY * spanY;
    const along =
      length > 0 ? Math.min(1, Math.max(0, ((point[0] - from[0]) * spanX + (point[1] - from[1]) * spanY) / length)) : 0;
    nearest = Math.min(nearest, Math.hypot(point[0] - from[0] - spanX * along, point[1] - from[1] - spanY * along));
  }
  return nearest;
}

/** Whether a point lies in a city's dense middle. */
export function inDense(point: readonly number[], ground: TownGround): boolean {
  return Math.hypot(point[0] - ground.dense.at[0], point[1] - ground.dense.at[1]) <= ground.dense.radius;
}
