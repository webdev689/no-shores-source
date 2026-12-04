// What joins a dungeon's storeys, as the mesh draws it: its flights (`dungeonFlights.ts`), and its open air, a hall
// rising through the storeys over it, and a great space's ledges in it. Under open air the hall keeps its floor but no
// ceiling; its walls go on up to the open air's ceiling where rock stands beside it, up to a gallery's floor where a
// gallery stands over the rock, and from the next room's ceiling up where a room stands beside it; a gallery's edge
// over the open air is closed by its balustrade, waist high, unless a kit's balustrade stands there or it is a great
// space's landing, which has none. A ledge is dressed stone, as an Ascent's pads are (`encounterMesh.ts`).
import type { MeshBuilder } from '../models/model.ts';
import { closeEdge, ceilingHeights } from './dungeonCeilings.ts';
import { flightsMesh } from './dungeonFlights.ts';
import { type Box, type DungeonLayout, floorOf, ROCK, SIDE_STEPS, STAIR, storeysOf, VOID } from './dungeonLayout.ts';
import { platformAt } from './dungeonPlatforms.ts';
import { box, face, type Kitted, lookAt, lookOf, ROLE, wall } from './dungeonMesh.ts';

type Point = readonly [number, number, number];
type Height = (x: number, y: number) => number;

/** A gallery's balustrade, metres: its height (a body's waist, which a body climbs) and how deep it stands on the
 *  gallery's floor from the edge; its plinth's and its rail's height, and its balusters, how many to a cell and how
 *  wide. The rules stand a solid of its height and depth along the edge. */
export const BALUSTRADE = { height: 1, depth: 0.25, plinth: 0.15, rail: 0.12, balusters: 7, baluster: 0.12 } as const;
/** A ledge's trim band under its top (m), as an Ascent's pad's. */
const LEDGE_TRIM_M = 0.08;

/** What a storey's own drawing leaves to the joins, by its plane's cells: the cells under open air, which keep only
 *  their floor, and the landings' sides that open onto a flight, `cell * 4 + side`; every other side meeting a
 *  flight is walled as rock. */
export interface Joined {
  readonly opened: ReadonlySet<number>;
  readonly landings: ReadonlySet<number>;
}

/** Each storey's joins, by its number. */
export function joinedOn(layout: DungeonLayout): (storey: number) => Joined {
  const plane = layout.columns * layout.rows;
  const kind = (storey: number, cell: number) => layout.cells[storey * plane + cell] ?? ROCK;
  const sideTo = (from: number, to: number) =>
    SIDE_STEPS.findIndex(([east, south]) => from + east + south * layout.columns === to);
  return (storey) => {
    const opened = new Set<number>();
    if (storey > 0) for (let cell = 0; cell < plane; cell++) if (kind(storey - 1, cell) === VOID) opened.add(cell);
    const landings = new Set<number>();
    for (const stair of layout.stairs ?? []) {
      const [first, last] = [stair.cells[0] ?? 0, stair.cells[stair.cells.length - 1] ?? 0];
      if (stair.upper === storey) landings.add(stair.top * 4 + sideTo(stair.top, first));
      if (stair.upper + 1 === storey) landings.add(stair.bottom * 4 + sideTo(stair.bottom, last));
    }
    return { opened, landings };
  };
}

/** The flights and the open air of a layout, drawn into `mesh` at their own heights: a hall's open air up through
 *  every storey of open air stacked over it, as a great space's, with its one ceiling at the top. */
export function joinsMesh(mesh: MeshBuilder, layout: DungeonLayout, kitted: Kitted): void {
  flightsMesh(mesh, layout, kitted.arches, kitted.courses);
  const plane = layout.columns * layout.rows;
  const heightOf = ceilingHeights(layout);
  const joined = joinedOn(layout);
  const landed = spaceLandings(layout);
  const { columns, rows, cell } = layout;
  const kindAt = (storey: number, index: number) => layout.cells[storey * plane + index] ?? ROCK;
  for (let storey = 1; storey < storeysOf(layout); storey++) {
    const base = floorOf(layout, storey);
    const { landings } = joined(storey);
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++) {
        const index = row * columns + column;
        const hallKind = kindAt(storey, index);
        if (kindAt(storey - 1, index) !== VOID || hallKind === ROCK || hallKind === STAIR || hallKind === VOID)
          continue;
        let highest = storey - 1;
        while (highest > 0 && kindAt(highest - 1, index) === VOID) highest--;
        const air = highest * plane + index;
        const top = floorOf(layout, highest) + (layout.ceilings[air] ?? 0);
        const hallLook = lookAt(layout, storey * plane + index);
        const [west, north] = [column * cell, row * cell];
        const square: Point[] = [
          [west, north, top],
          [west + cell, north, top],
          [west + cell, north + cell, top],
          [west, north + cell, top],
        ];
        face(mesh, [lookAt(layout, air).set, ROLE.ceiling], square, [0, 0, -1], top);
        SIDE_STEPS.forEach(([east, south], side) => {
          const [nextColumn, nextRow] = [column + east, row + south];
          const inside = nextColumn >= 0 && nextRow >= 0 && nextColumn < columns && nextRow < rows;
          const next = nextRow * columns + nextColumn;
          const kindOf = (level: number) => (inside ? kindAt(level, next) : ROCK);
          const where = { column, row, side, cell };
          const half = cell / 2;
          const [edgeX, edgeY] = [(column + 0.5) * cell + east * half, (row + 0.5) * cell + south * half];
          const edge = {
            from: [edgeX - south * half, edgeY + east * half] as const,
            to: [edgeX + south * half, edgeY - east * half] as const,
            facing: [-east, -south, 0] as const,
            top,
          };
          // What is still to close on this side, from the hall's floor up, storey by storey: a wall from a height,
          // or the edge over the next room's ceiling; ended where the side opens.
          let run: { from: number; look: typeof hallLook; foot: boolean } | { over: Height } | null = null;
          const end = (to: number) => {
            if (run && 'over' in run) closeEdge(mesh, [hallLook.set, hallLook.wall], edge, run.over, () => to);
            else if (run) wall(mesh, run.look, where, [run.from, to], { foot: run.foot, head: true, top });
            run = null;
          };
          // A flight is open to its landing alone; open air is open only over what is open under it.
          const lower = kindOf(storey);
          let under = lower !== ROCK && (lower !== STAIR || landings.has(index * 4 + side));
          if (!under) run = { from: base, look: hallLook, foot: true };
          else if (kindOf(storey - 1) !== VOID) {
            const ceiling = heightOf(storey * plane + next);
            run = { over: (x, y) => base + ceiling(x, y) };
          }
          for (let level = storey - 1; level >= highest; level--) {
            const [kind, floor] = [kindOf(level), floorOf(layout, level)];
            const airLook = lookAt(layout, level * plane + index);
            under = kind !== ROCK && kind !== STAIR && (kind !== VOID || under);
            if (!under) run ??= { from: floor, look: airLook, foot: false };
            else if (kind === VOID) end(floor);
            else {
              end(floor);
              const gallery = level * plane + next;
              const railed = kitted.rails?.has(gallery * 4 + ((side + 2) % 4)) || landed.has(gallery);
              if (!railed) balustrade(mesh, layout, gallery, edge, floor);
              run = { from: floor + (layout.ceilings[gallery] ?? 0), look: airLook, foot: false };
            }
          }
          end(top);
        });
      }
  }
}

/** The landings of a layout's great spaces, cells of the whole layout: open onto the open air, but never railed. */
function spaceLandings(layout: DungeonLayout): Set<number> {
  return new Set((layout.spaces ?? []).flatMap((space) => [space.entry, space.exit]));
}

/** A gallery's code-drawn balustrade on its edge over open air (`edge` faces into the air), on its floor `floor`: a
 *  plinth, balusters and a rail, in the gallery's trim. */
function balustrade(
  mesh: MeshBuilder,
  layout: DungeonLayout,
  gallery: number,
  edge: { readonly from: readonly [number, number]; readonly to: readonly [number, number]; readonly facing: Point },
  floor: number,
): void {
  const trim = [lookAt(layout, gallery).set, ROLE.trim] as const;
  const [inX, inY] = [-edge.facing[0], -edge.facing[1]];
  // A box along the edge from `start` to `end` of its length (0 to 1), `from` to `to` deep into the gallery.
  const piece = (start: number, end: number, from: number, to: number, low: number, high: number) => {
    const along = (share: number) => [
      edge.from[0] + (edge.to[0] - edge.from[0]) * share,
      edge.from[1] + (edge.to[1] - edge.from[1]) * share,
    ];
    const points = [along(start), along(end)].flatMap(([x = 0, y = 0]) => [
      [x + inX * from, y + inY * from],
      [x + inX * to, y + inY * to],
    ]);
    const [eastings, southings] = [points.map(([x = 0]) => x), points.map(([, y = 0]) => y)];
    box(
      mesh,
      trim,
      [Math.min(...eastings), Math.min(...southings), floor + low],
      [Math.max(...eastings), Math.max(...southings), floor + high],
    );
  };
  const { height, depth, plinth, rail, balusters, baluster } = BALUSTRADE;
  const length = layout.cell;
  piece(0, 1, 0, depth, 0, plinth);
  piece(0, 1, 0, depth, height - rail, height);
  const [inset, thick] = [(depth - baluster) / 2, baluster / length];
  for (let index = 0; index < balusters; index++) {
    const middle = (index + 0.5) / balusters;
    piece(middle - thick / 2, middle + thick / 2, inset, inset + baluster, plinth, height - rail);
  }
}

/** A layout's great spaces' ledges, each from its own floor: dressed stone in its space's floor room's set, a band of
 *  trim round its top, its top in the floor's picture and its underside in the wall's, seen from under it. */
export function ledgesMesh(mesh: MeshBuilder, layout: DungeonLayout): void {
  for (const space of layout.spaces ?? []) {
    const set = lookOf(layout, space.floor, layout.rooms[space.floor]?.look ?? 0).set;
    for (const ledge of space.ledges) ledgeMesh(mesh, set, ledge);
  }
}

/** A Chasm's moving platform at the room's tick `tick` (`dungeonPlatforms.ts`), in the whole layout's metres: its
 *  space's stones' own dressed stone. */
export function platformsMesh(mesh: MeshBuilder, layout: DungeonLayout, tick: number): void {
  for (const space of layout.spaces ?? []) {
    if (!space.platform) continue;
    const set = lookOf(layout, space.floor, layout.rooms[space.floor]?.look ?? 0).set;
    ledgeMesh(mesh, set, platformAt(space.platform, tick));
  }
}

/** One ledge in its set's dressed stone. */
function ledgeMesh(mesh: MeshBuilder, set: number, [minX, minY, maxX, maxY, bottom, top]: Box): void {
  const corners = (z: number): Point[] => [
    [minX, minY, z],
    [maxX, minY, z],
    [maxX, maxY, z],
    [minX, maxY, z],
  ];
  const band = Math.max(bottom, top - LEDGE_TRIM_M);
  box(mesh, [set, ROLE.wall], [minX, minY, bottom], [maxX, maxY, band], false);
  box(mesh, [set, ROLE.trim], [minX, minY, band], [maxX, maxY, top], false);
  face(mesh, [set, ROLE.floor], corners(top), [0, 0, 1], top);
  face(mesh, [set, ROLE.wall], corners(bottom), [0, 0, -1], top);
}
