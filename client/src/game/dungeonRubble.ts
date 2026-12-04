// Rubble across a dungeon's corridor, drawn as the room's snapshot says it stands (crates/room/src/breakables.rs):
// rough rock in a cave or a mine and dressed blocks elsewhere, a lit crack through it, spilling low as it is cleared,
// drawn the same every time from its number over the 1.5 s a break takes (`CRUMBLE_S`).
import type { MeshBuilder } from '../models/model.ts';
import { randomFromSeed } from '../models/random.ts';
import type { Cc0 } from './dungeonCc0.ts';
import { cc0Heap } from './dungeonCc0Rooms.ts';
import { bar, cellAt, type Coming, CRUMBLE_S, ease, plus, stone } from './dungeonCollapses.ts';
import { type DungeonLayout, ROCK } from './dungeonLayout.ts';
import { COLOUR, face, lookAt, ROLE } from './dungeonMesh.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

const GRAVITY = 9.8;
/** The rubble's stones: their courses up the heap, how far each course stands back from the one under it, how high
 *  one lies at most once cleared, and how wide its crack opens between them (m). */
const COURSES = 5;
const STEP_BACK_M = 0.22;
const SPILL_M = 0.25;
const CRACK_M = 0.12;

/** Rubble across a corridor: a heap of rough rock in a cave or a mine and of dressed blocks elsewhere, wall to wall
 *  and up past a body's head, each course standing back from the one under it along the corridor, and a crack down
 *  through it lit from within, as the light past it would show; cleared, its stones tumble from the top down and
 *  spill low along the corridor, and the crack is gone; heaped of the CC0 picks' rocks where `cc0` has come. */
export function rubbleMesh(mesh: MeshBuilder, layout: DungeonLayout, shown: Coming, cc0: Cc0 | null = null): void {
  const [minX, minY, maxX, maxY, floor, top] = shown.solid;
  const seconds = shown.fallen === null ? null : shown.fallen * CRUMBLE_S;
  const cell = cellAt(layout, [(minX + maxX) / 2, (minY + maxY) / 2, floor]);
  const look = lookAt(layout, cell);
  const style = layout.looks[layout.cellLooks[cell] ?? 0]?.style;
  const rough = style === 'caverns' || style === 'mines';
  const picture: Picture = [look.set, rough ? look.wall : ROLE.trim];
  // The corridor runs east and west where it opens either way, else north and south.
  const plane = layout.columns * layout.rows;
  const [column, row] = [(cell % plane) % layout.columns, Math.floor((cell % plane) / layout.columns)];
  const open = (east: number, south: number) => {
    const [across, down] = [column + east, row + south];
    const inside = across >= 0 && across < layout.columns && down >= 0 && down < layout.rows;
    return inside && (layout.cells[cell + east + south * layout.columns] ?? ROCK) !== ROCK;
  };
  const eastward = open(1, 0) || open(-1, 0);
  // Cleared, it spills only the ways the corridor goes on, never into the rock at a bend.
  const [before, after] = eastward ? [open(-1, 0), open(1, 0)] : [open(0, -1), open(0, 1)];
  // A point in the heap's own measure: along the corridor from its near end, across it from its one wall, up.
  const [length, width] = eastward ? [maxX - minX, maxY - minY] : [maxY - minY, maxX - minX];
  const place = (along: number, across: number, up: number): Point =>
    eastward ? [minX + along, minY + across, up] : [minX + across, minY + along, up];
  const draw = randomFromSeed(5_381 + shown.index * 37).next;
  const high = (top - floor) / COURSES;
  const crack = width * (0.35 + draw() * 0.3);
  // The crack's light: a glowing sheet across it at the heap's middle, seen from either end down the crack only,
  // as wide as the crack, so the stones either side frame it.
  if (seconds === null) {
    const [low, raised] = [floor, floor + high * (COURSES - 0.5)];
    const [left, right] = [crack - CRACK_M / 2, crack + CRACK_M / 2];
    for (const side of [-1, 1]) {
      const along = length / 2 + side * 0.005;
      const corners = [place(along, left, low), place(along, right, low), place(along, right, raised)];
      const normal: Point = eastward ? [side, 0, 0] : [0, side, 0];
      face(mesh, [COLOUR.ember, 0], [...corners, place(along, left, raised)], normal, raised);
    }
  }
  const cleared = { seconds, index: shown.index, picture, place, length, width, floor, top };
  const crackAt = [crack - CRACK_M / 2, crack + CRACK_M / 2] as const;
  if (cc0Heap(mesh, cc0, { ...cleared, crack: crackAt, open: [before, after] })) return;
  for (let course = 0; course < COURSES; course += 1) {
    const back = course * STEP_BACK_M;
    const count = Math.max(1, 4 - Math.floor(course * 0.7));
    // Each course's stones lie either side of the crack, so it runs up through the heap.
    const sides: readonly (readonly [number, number])[] = [
      [0, crack - CRACK_M / 2],
      [crack + CRACK_M / 2, width],
    ];
    for (let along = 0; along < count; along += 1)
      for (const [from, to] of sides) {
        const across = Math.max(1, Math.round((count * (to - from)) / width));
        // Each stone a little narrower than its place across, so the crack stays open between them.
        const [slot, deep] = [(to - from) / across, (length - 2 * back) / count];
        const [wide, long] = [slot * (0.72 + draw() * 0.2), deep * (0.8 + draw() * 0.35)];
        const size: Point = [eastward ? long : wide, eastward ? wide : long, high * (1.05 + draw() * 0.35)];
        for (let nth = 0; nth < across; nth += 1) {
          const [first, side] = [
            back + ((length - 2 * back) * (along + 0.5)) / count + (draw() - 0.5) * 0.2,
            from + slot * (nth + 0.5) + (draw() - 0.5) * 0.06,
          ];
          const start = place(first, side, floor + high * (course + 0.5));
          const turn = (draw() - 0.5) * (rough ? 0.9 : 0.4);
          // Cleared, the top courses fall first, each tumbling out along the corridor to lie low.
          const delay = ((COURSES - 1 - course) / COURSES) * 0.3 + draw() * 0.08;
          const flown = Math.max(0, (seconds ?? 0) - delay);
          const spill = Math.min(SPILL_M, size[2] / 3);
          const restUp = floor + spill / 2;
          const landS = Math.sqrt((2 * Math.max(0, start[2] - restUp)) / GRAVITY);
          const share = seconds === null ? 0 : landS > 0 ? ease(flown / landS) : 1;
          const thrown = (draw() - 0.5) * 3.2;
          // Lying, it keeps between the corridor's walls and short of a closed end, however it turned.
          const reach = (rough ? 0.625 : 0.5) * Math.hypot(size[0], size[1]);
          const [nearest, farthest] = [before ? -Infinity : reach, after ? Infinity : length - reach];
          const rest = Math.min(farthest, Math.max(nearest, first + ((thrown > 0 ? after : before) ? thrown : 0)));
          const lies = Math.min(width - reach, Math.max(reach, side));
          const lowered: Point = [size[0], size[1], size[2] + (spill - size[2]) * share];
          const middle = place(
            first + (rest - first) * share,
            side + (lies - side) * share,
            Math.max(restUp, start[2] - 0.5 * GRAVITY * flown * flown),
          );
          if (rough) stone(mesh, picture, middle, lowered, turn + share * draw(), draw);
          else {
            const half: Point = [(Math.cos(turn) * lowered[0]) / 2, (Math.sin(turn) * lowered[0]) / 2, 0];
            bar(mesh, picture, [plus(middle, half, -1), plus(middle, half)], [lowered[1] / 2, lowered[2] / 2]);
          }
        }
      }
  }
}
