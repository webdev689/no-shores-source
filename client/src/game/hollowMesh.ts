// The Saltworm Warrens' hollow wall as it gave way (crates/room/src/saltfang.rs): a ragged bore broken through the wall
// face the room chose, its dark mouth rimmed with broken stones of the wall's own rock, and rubble fallen out across
// the floor before it. Laid as a dungeon's dressing laid again when it changes (`DungeonView.setPieces`), from the
// room's word.
import type { MeshBuilder } from '../models/model.ts';
import type { Hollow } from '../network/bossRingMessages.ts';
import { COLOUR, lookAt } from './dungeonMesh.ts';
import { add, drawer, stone } from './dungeonDigShapes.ts';
import { cellAt } from './dungeonCells.ts';
import { type DungeonLayout, storeyAt } from './dungeonLayout.ts';
import { uvOf } from './dungeonUv.ts';

type Point = readonly [number, number, number];
const midpoint = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: Point): Point => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** How far the wall's foe stood off its face (crates/room/src/saltfang.rs `OFF_WALL_M`), and the bore, metres: its
 *  half width and half height, how high its middle stands, its rim's points, and how far its throat stands out of the
 *  wall to its lip, flaring wider by `flare` there (the wall's face is solid, so the bore's depth is laid before
 *  it). */
export const OFF_WALL_M = 0.45;
export const BORE = { half: 0.8, tall: 1.05, middle: 1.15, points: 24, deep: 0.7, flare: 1.15 } as const;
/** How far proud of the wall's face the mouth's dark is laid, so the face never shows through it (m). */
const PROUD_M = 0.03;
/** The rubble fallen out before it: how many stones, and how far out across the floor they lie at most (m). */
const RUBBLE = { count: 7, out: 1.4 } as const;
/** The dark the bore runs into. */
const DARK = [COLOUR.soot, 0] as const;

/** The bore's rim on the wall's face, each point ragged by its own draw: middle, the way out of the wall, across. */
export function rimOf(hollow: Hollow): { face: Point; out: Point; across: Point; rim: Point[] } {
  const out: Point = [Math.sin(hollow.facing), -Math.cos(hollow.facing), 0];
  const across: Point = [-out[1], out[0], 0];
  const [x, y, z] = hollow.at;
  const face: Point = [x - out[0] * OFF_WALL_M, y - out[1] * OFF_WALL_M, z + BORE.middle];
  const draw = drawer(Math.floor(x * 31 + y * 17));
  const rim = Array.from({ length: BORE.points }, (unused, nth): Point => {
    const turn = (nth / BORE.points) * Math.PI * 2;
    const ragged = 0.8 + draw() * 0.3;
    return add(add(face, across, Math.cos(turn) * BORE.half * ragged), [0, 0, 1], Math.sin(turn) * BORE.tall * ragged);
  });
  return { face, out, across, rim };
}

/** Lays the bore where the hollow wall gave way into `mesh`, over the wall's own face (which stays laid): its mouth's
 *  dark a hair proud of the face, its throat walled out from it to a flared lip, soot deep and the wall's own rock
 *  toward the lip, broken stones of that rock jutting round the lip and collared round its outside on the face, and
 *  rubble fallen out across the floor before it. */
export function layHollow(layout: DungeonLayout, hollow: Hollow): (mesh: MeshBuilder) => void {
  return (mesh) => {
    const { face, out, across, rim } = rimOf(hollow);
    const plane = layout.columns * layout.rows;
    const cell = storeyAt(layout, hollow.at[2]) * plane + cellAt(layout, hollow.at[0], hollow.at[1]);
    const found = lookAt(layout, cell);
    const rock = [found.set, found.wall] as const;
    const top = face[2] + BORE.tall;
    const middle = add(face, out, PROUD_M);
    rim.forEach((point, nth) => {
      const next = rim[(nth + 1) % rim.length] ?? point;
      const corners = [middle, add(point, out, PROUD_M), add(next, out, PROUD_M)];
      // Its far end turned from the room's light, the darkest of it, so it reads deepest; a face to the light read
      // nearer.
      mesh.tri(DARK, corners, [-out[0], -out[1], -out[2]], corners.map(uvOf(out, top)));
    });
    // The throat: a ring a step out and wider, soot from the mouth to halfway, the wall's rock on to the lip.
    const ring = (point: Point, step: number): Point =>
      add(add(face, sub(point, face), 1 + (BORE.flare - 1) * step), out, PROUD_M + BORE.deep * step);
    rim.forEach((point, nth) => {
      const next = rim[(nth + 1) % rim.length] ?? point;
      for (const [from, to, look] of [
        [0, 0.5, DARK],
        [0.5, 1, rock],
      ] as const) {
        const quad = [ring(point, from), ring(next, from), ring(next, to), ring(point, to)] as const;
        const inward = unit(add(sub(face, midpoint(point, next)), out, 0.5));
        for (const corners of [
          [quad[0], quad[1], quad[2]],
          [quad[0], quad[2], quad[3]],
          [quad[0], quad[2], quad[1]],
          [quad[0], quad[3], quad[2]],
        ]) {
          mesh.tri(look, corners, inward, corners.map(uvOf(inward, top)));
        }
      }
    });
    const draw = drawer(Math.floor(hollow.at[0] * 7 + hollow.at[1] * 13));
    // The lip's broken stones, about each rim point and between, and a collar of them round its outside on the face.
    const lip = [...rim, ...rim.map((point, nth) => midpoint(point, rim[(nth + 1) % rim.length] ?? point))].map(
      (point) => ring(point, 1),
    );
    const collar = rim.map((point) => add(add(face, sub(point, face), BORE.flare * 1.1), out, BORE.deep * 0.4));
    for (const point of [...lip, ...collar]) {
      const size = 0.18 + draw() * 0.14;
      // Set outward of the lip by most of its size, so the throat's walls show inside the stones, not behind them.
      const lie: Point = add(add(point, unit(sub(point, add(face, out, BORE.deep))), size * 0.7), out, size * 0.2);
      stone(
        mesh,
        rock,
        [lie[0], lie[1], lie[2] - size * 0.4],
        [size * 1.4, size, size * 0.9],
        draw() * Math.PI,
        Math.floor(draw() * 1e6),
      );
    }
    for (let nth = 0; nth < RUBBLE.count; nth++) {
      const along = (draw() - 0.5) * BORE.half * 2.4;
      const off = 0.1 + draw() * RUBBLE.out;
      const lie: Point = add(add([face[0], face[1], hollow.at[2]], out, off), across, along);
      const size = 0.12 + draw() * 0.22;
      stone(mesh, rock, lie, [size * 1.3, size, size * 0.8], draw() * Math.PI, Math.floor(draw() * 1e6));
    }
  };
}
