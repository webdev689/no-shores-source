// Layouts drawn by the city layer: the layouts near the eye gathered into one plan of placed pieces (every building
// and prop where its layout stood it) and solids (plinths, set pieces, works and rooms), on a grid of cells just large
// enough to hold them. Its cells carry no plates: what stands in them stands on the land. A village's ways and squares
// and the paths are the terrain's to draw (the game's groundPaint.ts).
import { type CityPlan, CELL_M, type Pad, type PlanCell, type Piece } from '../city/plan.ts';
import { type NodeLayout, PATH_WIDTH_M } from './layouts.ts';
import { breakablesOf } from './smashing.ts';

/** How far round a building nothing wild grows, metres: its yard, its eaves' drip and the lane past its door. */
const YARD_CLEAR_M = 10;
/** How much of each kind of area's reach is open ground nothing wild grows on; a kind not listed keeps its wild. */
const CLEARED_SHARE: Readonly<Record<string, number>> = {
  landing: 0.9,
  entrance: 0.7,
  gate: 0.45,
  camp: 0.65,
  wilds: 0.5,
  arena: 0.7,
  tower: 0.6,
  lighthouse: 0.7,
  dock: 0.7,
  mill: 0.6,
  quarry: 0.7,
  bones: 0.55,
  causeway: 0.6,
  cave: 0.4,
  farm: 0.85,
  graveyard: 0.75,
  shrine: 0.6,
  ruin: 0.45,
  keep: 0.6,
  hamlet: 0.55,
};
/** How far past a village way's edge nothing wild grows, metres, as round a city's (`cityGround.ts`). */
const WAY_CLEAR_M = 1;

/** A run's ground nothing wild grows on: its beats whole, and its way every few metres. */
function runClearings(
  run: NonNullable<NodeLayout['runs']>[number],
): { at: readonly [number, number]; radius: number }[] {
  const along = run.line.slice(1).flatMap((to, k) => {
    const from = run.line[k] ?? to;
    const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / RUN_CLEAR_EVERY_M));
    return Array.from({ length: steps }, (_unused, step) => ({
      at: [from[0] + ((to[0] - from[0]) * step) / steps, from[1] + ((to[1] - from[1]) * step) / steps] as const,
      radius: RUN_CLEAR_M,
    }));
  });
  return [...run.beats.map((beat) => ({ at: beat.at, radius: beat.radius + 2 })), ...along];
}

/** A path or a village's way kept clear of the wild where the land paints it (game/groundPaint.ts): circles as wide
 *  as it (a way's to a metre past its edges), a half-width apart along it, so no grass or plant grows on a track, a
 *  footpath, a street or a lane. */
function pathClearings(layout: NodeLayout): { at: readonly [number, number]; radius: number }[] {
  const lines = [
    ...layout.paths.map((path) => ({ points: path.points, half: PATH_WIDTH_M[path.tier] / 2 })),
    ...layout.ways.map((way) => ({ points: way.points, half: way.width / 2 + WAY_CLEAR_M })),
  ];
  return lines.flatMap(({ points, half }) => {
    return points.slice(1).flatMap((to, k) => {
      const from = points[k] ?? to;
      const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / half));
      return Array.from({ length: steps + 1 }, (_unused, step) => ({
        at: [from[0] + ((to[0] - from[0]) * step) / steps, from[1] + ((to[1] - from[1]) * step) / steps] as const,
        radius: half,
      }));
    });
  });
}

/** How far round a run's way nothing wild grows, metres, and how far apart its clearings are laid. */
const RUN_CLEAR_M = 6;
const RUN_CLEAR_EVERY_M = 5;

/** The ground round each building kept clear of the wild, as rects: what nature keeps off. */
function yards(layouts: readonly NodeLayout[]): Pad[] {
  return layouts.flatMap((layout) =>
    layout.buildings.map((building) => {
      const [west, north, east, south] = building.footprint;
      return {
        bounds: [west - YARD_CLEAR_M, north - YARD_CLEAR_M, east + YARD_CLEAR_M, south + YARD_CLEAR_M],
        level: building.at[2],
      };
    }),
  );
}

/** The layouts as one plan the city layer draws, or null when they hold nothing to draw; `breakingApart`, leaving
 *  out each patrol's props that break, which the game draws as they stand or lie smashed (game/patrolBreakables.ts). */
export function planOfLayouts(layouts: readonly NodeLayout[], breakingApart = false): CityPlan | null {
  const pieces: Piece[] = layouts.flatMap((layout) => {
    const breaking = new Set(breakingApart ? breakablesOf(layout).flatMap((each) => each.prop ?? []) : []);
    const props = layout.props.filter((_prop, number) => !breaking.has(number));
    return [...layout.buildings, ...props].map((seated) => ({
      model: seated.model,
      building: seated.building,
      open: seated.open,
      at: seated.at,
      yaw: seated.yaw,
    }));
  });
  // An explore hub's town stands as a city's social space does, so its walks' flagstones keep their grain
  // (walkGrain.ts); the first near, as one town stands in reach of the eye.
  const town = layouts.find((layout) => layout.hub);
  // Rubble wears the zone's own stone where its brief names one (pictures.ts CHALK).
  const solids = layouts.flatMap((layout) =>
    [...(layout === town ? [] : layout.solids), ...layout.rooms].map((solid) =>
      layout.stone === 'chalk' && solid.material === 'rubble' ? { ...solid, material: 'chalk' as const } : solid,
    ),
  );
  const social = town?.hub ? { solids: town.solids, grains: town.hub.grains } : { solids: [] };
  const spots = [
    ...pieces.map((piece) => [piece.at[0], piece.at[1]] as const),
    ...[...solids, ...social.solids].map((solid) => [solid.at[0], solid.at[1]] as const),
  ];
  if (!spots.length) return null;
  const [west, north, east, south] = spots.reduce(
    ([west, north, east, south], [x, y]) => [
      Math.min(west, x),
      Math.min(north, y),
      Math.max(east, x),
      Math.max(south, y),
    ],
    [Infinity, Infinity, -Infinity, -Infinity],
  );
  const centre = [(west + east) / 2, (north + south) / 2] as const;
  // a cell spare each way, and an odd count so the grid's middle cell sits on the centre as the city's does
  const side = 2 * Math.ceil(Math.max(east - west, south - north) / CELL_M / 2) + 3;
  const grid = { west: centre[0] - (side * CELL_M) / 2, north: centre[1] - (side * CELL_M) / 2 };
  const levels = new Map<string, PlanCell & { level: number }>();
  for (const piece of pieces) {
    const [column, row] = [
      Math.floor((piece.at[0] - grid.west) / CELL_M),
      Math.floor((piece.at[1] - grid.north) / CELL_M),
    ];
    const key = `${column},${row}`;
    const known = levels.get(key);
    if (!known || piece.at[2] < known.level)
      levels.set(key, { column, row, ground: 'level', level: piece.at[2], use: 'pieces' });
  }
  // a village's squares kept clear of the wild, each to the box round its ring
  const squareRects: Pad[] = layouts.flatMap((layout) =>
    layout.squares.map(({ ring, level }) => {
      const [eastings, southings] = [ring.map((point) => point[0]), ring.map((point) => point[1])];
      return {
        bounds: [Math.min(...eastings), Math.min(...southings), Math.max(...eastings), Math.max(...southings)],
        level,
      };
    }),
  );
  return {
    id: 'layouts',
    name: 'Layouts',
    motif: '',
    centre,
    grid,
    cells: [...levels.values()],
    gates: [],
    harbour: null,
    landmark: [],
    works: solids,
    social: { bounds: [0, 0, 0, 0], level: 0, ring: [], spawns: [], ...social },
    pads: [...layouts.flatMap((layout) => layout.pads), ...squareRects, ...yards(layouts)],
    pieces,
    clearings: layouts.flatMap((layout) => [
      ...layout.areas.flatMap((area) => {
        const share = CLEARED_SHARE[area.kind];
        return share ? [{ at: area.at, radius: area.radius * share }] : [];
      }),
      ...(layout.runs ?? []).flatMap(runClearings),
      ...pathClearings(layout),
    ]),
  };
}

/** What the layouts planted, as nature places it (nature/scatter.ts `planted`): each planted kind's name and point,
 *  and how much it is grown where it is, by the nature tile `tileM` metres a side it stands in. */
export function plantedOf(
  layouts: readonly NodeLayout[],
  tileM: number,
): (
  tileX: number,
  tileY: number,
) => readonly { readonly kind: string; readonly at: readonly [number, number]; readonly scale?: number }[] {
  const byTile = new Map<string, { kind: string; at: readonly [number, number]; scale?: number }[]>();
  for (const { kind, points, scale } of layouts.flatMap((layout) => layout.plantings ?? [])) {
    for (const point of points) {
      const key = `${Math.floor(point[0] / tileM)},${Math.floor(point[1] / tileM)}`;
      const tile = byTile.get(key) ?? [];
      byTile.set(key, tile);
      tile.push(scale === undefined ? { kind, at: point } : { kind, at: point, scale });
    }
  }
  return (tileX, tileY) => byTile.get(`${tileX},${tileY}`) ?? [];
}
