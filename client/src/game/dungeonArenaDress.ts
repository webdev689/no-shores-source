// A seal's arena dressed as Destiny's encounter rooms are (crates/dungeon/src/arena_dress.rs stands its great
// braziers): drawn only, a banner of its seal's colour, its mark worked on it in gold, its sigil in the floor and a
// tall arch round each doorway.
import type { MeshBuilder } from '../models/model.ts';
import { SEAL_KIND } from '../network/encounterMessages.ts';
import { type DungeonLayout, SIDE_STEPS } from './dungeonLayout.ts';
import { COLOUR, IRON } from './dungeonMesh.ts';
import {
  type Axes,
  type Flat,
  GOLD,
  type Picture,
  type Point,
  prism,
  rect,
  ringOf,
  stroke,
  oval,
  wornBy,
} from './dungeonDressShapes.ts';

/** An arena's dress (m): its banners' width, foot and head and how far off the wall; its sigil's ring, outer radius
 *  and band, inlaid under the rite's gilt (encounterMesh.ts); and its arches' posts, how far proud and how high over
 *  each doorway's head. */
const BANNER = { wide: 1.4, foot: 3.4, head: 6.3, off: 0.05, thick: 0.02 } as const;
const SIGIL = { radius: 2, band: 0.2, inlay: 0.005, segments: 32 } as const;
const ARCH = { post: 0.36, proud: 0.1, over: 1.0, lintel: 0.4 } as const;

/** Each seal's cloth, by its kind (`SEAL_KIND`). */
const CLOTH: Readonly<Record<number, Picture>> = {
  [SEAL_KIND.litany]: [COLOUR.litany, 0],
  [SEAL_KIND.weighing]: [COLOUR.weighing, 0],
  [SEAL_KIND.ascent]: [COLOUR.ascent, 0],
  [SEAL_KIND.holdfast]: [COLOUR.holdfast, 0],
};

/** A seal's arena dressed: a banner of its seal's colour on each straight wall, the mark worked on it in gold, its
 *  sigil inlaid in the floor's middle and a tall arch of its trim round each doorway. */
export function arenaMesh(mesh: MeshBuilder, layout: DungeonLayout, room: number, kind: number): void {
  const found = layout.rooms[room];
  if (!found) return;
  const { trim } = wornBy(layout, room);
  const cloth = CLOTH[kind] ?? [COLOUR.shroud, 0];
  const cell = layout.cell;
  const doorways = layout.frames.filter(([spot]) => layout.cells[spot] === room);
  const middle: Point = [(found.x + found.width / 2) * cell, (found.y + found.depth / 2) * cell, 0];
  // A straight wall's middle: the cell along each side nearest its middle with rock past it and no doorway.
  SIDE_STEPS.forEach(([east, south], side) => {
    const cells = Array.from({ length: found.width * found.depth }, (_unused, index) => {
      const [column, row] = [found.x + (index % found.width), found.y + Math.floor(index / found.width)];
      return row * layout.columns + column;
    }).filter((spot) => {
      const [column, row] = [spot % layout.columns, Math.floor(spot / layout.columns)];
      const past = (row + south) * layout.columns + column + east;
      const outside =
        column + east < 0 || row + south < 0 || column + east >= layout.columns || row + south >= layout.rows;
      const rock = outside || (layout.cells[past] ?? -2) === -2;
      return layout.cells[spot] === room && rock && !doorways.some(([door, way]) => door === spot && way === side);
    });
    const [best, next] = cells
      .map((spot) => {
        const [x, y] = [((spot % layout.columns) + 0.5) * cell, (Math.floor(spot / layout.columns) + 0.5) * cell];
        return { x, y, away: Math.abs((x - middle[0]) * south) + Math.abs((y - middle[1]) * east) };
      })
      .sort((one, two) => one.away - two.away);
    if (!best) return;
    // Between the two middle cells of an even wall where both are free, else on the free cell nearest its middle.
    const both = next !== undefined && Math.abs(next.away - best.away) < 1e-6;
    const [x, y] = both ? [(best.x + next.x) / 2, (best.y + next.y) / 2] : [best.x, best.y];
    const wall: Point = [x + (east * cell) / 2, y + (south * cell) / 2, 0];
    const axes: Axes = { origin: wall, a: [-south, east, 0], b: [0, 0, 1], c: [-east, -south, 0] };
    const half = BANNER.wide / 2;
    prism(mesh, IRON, axes, rect(-half - 0.12, BANNER.head, half + 0.12, BANNER.head + 0.06), 0.02, BANNER.off + 0.06);
    prism(mesh, cloth, axes, rect(-half, BANNER.foot, half, BANNER.head), BANNER.off, BANNER.off + BANNER.thick);
    for (const tail of [-1, 1])
      prism(
        mesh,
        cloth,
        axes,
        [
          [tail < 0 ? -half : 0, BANNER.foot],
          [tail < 0 ? 0 : half, BANNER.foot],
          [tail * half * 0.5, BANNER.foot - 0.45],
        ],
        BANNER.off,
        BANNER.off + BANNER.thick,
      );
    const worked = (outline: readonly Flat[]) =>
      prism(mesh, GOLD, axes, outline, BANNER.off + BANNER.thick, BANNER.off + BANNER.thick + 0.006);
    markOf(kind, 0, (BANNER.foot + BANNER.head) / 2, 0.9, worked);
  });
  const floor: Axes = { origin: [middle[0], middle[1], 0], a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1] };
  const inlaid = (outline: readonly Flat[]) => prism(mesh, trim, floor, outline, 0, SIGIL.inlay);
  for (const piece of ringOf(0, 0, SIGIL.radius - SIGIL.band, SIGIL.radius, SIGIL.segments)) inlaid(piece);
  // The floor's mark reads from the doorway one comes in by, north up on the map.
  markOf(kind, 0, 0, 1.1, (outline) => inlaid(outline.map(([x, y]) => [x, -y] as const)));
  for (const [door, side, height] of doorways) {
    const [east, south] = SIDE_STEPS[side] ?? [0, 0];
    const [x, y] = [((door % layout.columns) + 0.5) * cell, (Math.floor(door / layout.columns) + 0.5) * cell];
    const axes: Axes = {
      origin: [x + (east * cell) / 2, y + (south * cell) / 2, 0],
      a: [-south, east, 0],
      b: [0, 0, 1],
      c: [-east, -south, 0],
    };
    const inner = layout.doorway.half;
    const top = height + ARCH.over;
    for (const post of [-1, 1]) {
      const [near, far] = [post * inner, post * (inner + ARCH.post)];
      prism(mesh, trim, axes, rect(Math.min(near, far), 0, Math.max(near, far), top), 0, ARCH.proud);
    }
    const span = inner + ARCH.post;
    prism(mesh, trim, axes, rect(-span, top - ARCH.lintel, span, top), 0, ARCH.proud);
    prism(mesh, trim, axes, rect(-0.2, top, 0.2, top + 0.3), 0, ARCH.proud + 0.04);
  }
}

/** A seal's mark, `size` metres tall round (x, y), each piece a convex outline: the Litany's rune, the Weighing's
 *  scales, the Ascent's stair and the Holdfast's shield. */
function markOf(kind: number, x: number, y: number, size: number, lay: (outline: readonly Flat[]) => void) {
  const half = size / 2;
  const line = (fromU: number, fromV: number, toU: number, toV: number) =>
    lay(stroke(x + fromU * half, y + fromV * half, x + toU * half, y + toV * half, 0.16 * half));
  if (kind === SEAL_KIND.litany) {
    line(0, -1, 0, 1);
    line(0, 0.55, 0.55, 1);
    line(0, 0.55, -0.55, 1);
    line(0, -0.1, 0.5, -0.55);
    line(0, -0.1, -0.5, -0.55);
  } else if (kind === SEAL_KIND.weighing) {
    line(0, -1, 0, 0.85);
    line(-0.8, 0.7, 0.8, 0.7);
    line(-0.45, -1, 0.45, -1);
    for (const side of [-1, 1]) {
      line(side * 0.8, 0.7, side * 0.55, 0);
      line(side * 0.8, 0.7, side * 1.05, 0);
      lay(oval(x + side * 0.8 * half, y - 0.05 * half, 0.3 * half, 0.08 * half, 8));
    }
  } else if (kind === SEAL_KIND.ascent) {
    for (let tread = 0; tread < 4; tread++) {
      const left = -1 + tread * 0.5;
      lay(
        rect(x + left * half, y + (-1 + tread * 0.5) * half, x + (left + 0.5) * half, y + (-0.5 + tread * 0.5) * half),
      );
      lay(rect(x + left * half, y - half, x + (left + 0.5) * half, y + (-1 + tread * 0.5) * half));
    }
  } else {
    lay([
      [x - 0.8 * half, y + 0.9 * half],
      [x + 0.8 * half, y + 0.9 * half],
      [x + 0.75 * half, y - 0.1 * half],
      [x, y - half],
      [x - 0.75 * half, y - 0.1 * half],
    ]);
  }
}
