// A dungeon's relics as the rules set them (crates/dungeon/src/relics.rs): each on a plinth of its room's trim, its
// style's own small precious thing turning slowly over it in its own light, in a mesh of its own written again at
// each step of its turn, so the dungeon's mesh is never written again.
import type { ForgedModel, MeshBuilder } from '../models/model.ts';
import { meshBuilder } from '../models/model.ts';
import type { Cc0 } from './dungeonCc0.ts';
import { cc0Relic, cc0Wheels } from './dungeonCc0Rooms.ts';
import type { DungeonLayout, StyleKey } from './dungeonLayout.ts';
import type { RelicLayout } from './dungeonPieces.ts';
import {
  type Axes,
  BONE,
  CRYSTAL,
  type Flat,
  GOLD,
  oval,
  type Picture,
  prism,
  rect,
  ringOf,
  round,
  SCRATCH,
  stroke,
  wornBy,
} from './dungeonDressShapes.ts';
import { IRON } from './dungeonMesh.ts';

/** A relic's plinth's half width (crates/dungeon/src/relics.rs) (m). */
const RELIC_HALF_M = 0.3;
/** A relic's turn: the seconds a whole turn takes and the steps it is drawn at, each a fresh angle. */
export const RELIC_TURN = { seconds: 18, steps: 120 } as const;

/** A relic's plinth: a stone post of its room's trim under the relic, with a base and a cap. */
export function plinthMesh(mesh: MeshBuilder, layout: DungeonLayout, relic: RelicLayout, floor: number): void {
  const [x, y, top] = relic.at;
  const plan: Axes = { origin: [x, y, top - floor], a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1] };
  const { trim } = wornBy(layout, relic.room);
  const square = (half: number) => rect(-half, -half, half, half);
  const high = top - floor;
  prism(mesh, trim, plan, square(RELIC_HALF_M), -high, -high + 0.12);
  prism(mesh, trim, plan, square(RELIC_HALF_M - 0.07), -high + 0.12, -0.1);
  prism(mesh, trim, plan, square(RELIC_HALF_M), -0.1, 0);
}

/** The step of a relic's turn at `time` (s), 0 to RELIC_TURN.steps - 1. */
export function relicStep(time: number): number {
  const steps = RELIC_TURN.steps;
  return ((Math.floor((time / RELIC_TURN.seconds) * steps) % steps) + steps) % steps;
}

/** Every relic as it stands turned to `step` of its turn, over its plinth at its own height in the whole layout (its
 *  own buffer, drawn again each step), a CC0 pick where `cc0`, their pack, has come and the mines' waterfalls' mill
 *  wheels turning with them; null in a dungeon that holds none. */
export function relicsMesh(layout: DungeonLayout, step: number, cc0: Cc0 | null = null): ForgedModel | null {
  const relics = layout.relics ?? [];
  const mesh = meshBuilder();
  const wheels = cc0Wheels(mesh, layout, step / RELIC_TURN.steps, cc0);
  if (relics.length === 0 && !wheels) return null;
  const turn = (step / RELIC_TURN.steps) * Math.PI * 2;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (const relic of relics) {
    const { style, trim, wall } = wornBy(layout, relic.room);
    const origin = relic.at;
    if (cc0Relic(mesh, cc0, style, origin, turn, { set: trim[0], wall: wall[1] })) continue;
    const plan: Axes = { origin, a: [cos, sin, 0], b: [-sin, cos, 0], c: [0, 0, 1] };
    const front: Axes = { origin, a: [cos, sin, 0], b: [0, 0, 1], c: [-sin, cos, 0] };
    RELICS[style]({
      up: (outline, low, high, picture) => prism(mesh, picture, plan, outline, low, high),
      ahead: (outline, low, high, picture) => prism(mesh, picture, front, outline, low, high),
      trim,
      wall,
    });
  }
  return mesh.model();
}

/** What a relic is built with: shapes stood up from its plinth or out toward its face, and its room's stones. */
interface Shaping {
  readonly up: (outline: readonly Flat[], low: number, high: number, picture: Picture) => void;
  readonly ahead: (outline: readonly Flat[], low: number, high: number, picture: Picture) => void;
  readonly trim: Picture;
  readonly wall: Picture;
}

/** Each style's relic, up from its plinth's top (m): small, precious and catching its light as it turns. */
const RELICS: Readonly<Record<StyleKey, (shaping: Shaping) => void>> = {
  // A crowned skull.
  crypt: ({ up, ahead }) => {
    up(round(0, -0.01, 0.1, 10), 0.05, 0.19, BONE);
    up(rect(-0.07, 0.02, 0.07, 0.11), 0, 0.08, BONE);
    for (const side of [-1, 1])
      ahead(rect(side * 0.04 - 0.022, 0.1, side * 0.04 + 0.022, 0.135), 0.095, 0.112, SCRATCH);
    up(round(0, -0.01, 0.106, 10), 0.165, 0.2, GOLD);
    for (let point = 0; point < 6; point++) {
      const angle = (point / 6) * Math.PI * 2;
      up(round(Math.cos(angle) * 0.095, -0.01 + Math.sin(angle) * 0.095, 0.018, 4), 0.2, 0.25, GOLD);
    }
  },
  // A war-horn on its side, notched, banded in gold at its mouth.
  halls: ({ up }) => {
    for (let piece = 0; piece < 7; piece++) {
      const angle = (-100 + piece * 30) * (Math.PI / 180);
      const radius = 0.065 - piece * 0.007;
      const [x, y] = [Math.cos(angle) * 0.17, Math.sin(angle) * 0.17];
      up(round(x, y, radius, 7), 0.01, 0.01 + radius * 2, piece === 0 ? GOLD : BONE);
      if (piece === 2 || piece === 4)
        up(rect(x - 0.03, y - 0.006, x + 0.03, y + 0.006), radius * 2, radius * 2 + 0.014, SCRATCH);
    }
  },
  // A golden reliquary: a casket under a gabled lid, gems set in its sides.
  sanctum: ({ up, ahead }) => {
    for (const [east, south] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      up(rect(east * 0.13 - 0.02, south * 0.08 - 0.02, east * 0.13 + 0.02, south * 0.08 + 0.02), 0, 0.03, GOLD);
    up(rect(-0.15, -0.1, 0.15, 0.1), 0.03, 0.18, GOLD);
    ahead(
      [
        [-0.16, 0.18],
        [0.16, 0.18],
        [0, 0.27],
      ],
      -0.11,
      0.11,
      GOLD,
    );
    up(round(0, 0, 0.022, 6), 0.27, 0.33, GOLD);
    for (const side of [-1, 1]) ahead(round(side * 0.07, 0.1, 0.025, 6), 0.1, 0.112, CRYSTAL);
  },
  // A ring of iron keys.
  cells: ({ ahead }) => {
    for (const piece of ringOf(0, 0.25, 0.1, 0.12, 12)) ahead(piece, -0.012, 0.012, IRON);
    for (const [x, lean] of [
      [-0.08, -0.06],
      [-0.03, -0.02],
      [0.03, 0.02],
      [0.08, 0.06],
    ] as const) {
      ahead(stroke(x, 0.15, x + lean, 0.04, 0.018), -0.01, 0.01, IRON);
      ahead(rect(x + lean - 0.002, 0.01, x + lean + 0.03, 0.045), -0.008, 0.008, IRON);
    }
  },
  // A geode split open, its rock its cave's own, crystals glowing inside.
  caverns: ({ up, wall }) => {
    up(oval(0, 0, 0.15, 0.13, 9), 0, 0.11, wall);
    for (let crystal = 0; crystal < 7; crystal++) {
      const angle = crystal * 2.4;
      const out = crystal === 0 ? 0 : 0.07;
      up(round(Math.cos(angle) * out, Math.sin(angle) * out, 0.022, 5), 0.08, 0.16 + (crystal % 3) * 0.03, CRYSTAL);
    }
  },
  // An idol of gold nuggets.
  mines: ({ up, ahead }) => {
    up(oval(0.01, 0, 0.1, 0.08, 7), 0, 0.09, GOLD);
    up(oval(-0.01, 0.01, 0.075, 0.065, 7), 0.09, 0.21, GOLD);
    up(oval(0.005, 0.005, 0.05, 0.045, 7), 0.21, 0.3, GOLD);
    for (const side of [-1, 1]) ahead(stroke(side * 0.06, 0.18, side * 0.11, 0.12, 0.035), -0.02, 0.02, GOLD);
  },
  // A figurine carved from the chalk.
  chalk: ({ up, ahead, trim }) => {
    up(rect(-0.07, -0.07, 0.07, 0.07), 0, 0.03, trim);
    up(round(0, 0, 0.055, 8), 0.03, 0.2, trim);
    up(round(0, 0, 0.04, 8), 0.2, 0.28, trim);
    for (const side of [-1, 1]) ahead(stroke(side * 0.04, 0.18, side * 0.09, 0.1, 0.025), -0.015, 0.015, trim);
  },
  // A torc of twisted gold standing on its open ends.
  barrow: ({ ahead }) => {
    const pieces = 14;
    const [from, to] = [Math.PI * 0.62, Math.PI * 2.38];
    for (let piece = 0; piece < pieces; piece++) {
      const [one, two] = [from + ((to - from) * piece) / pieces, from + ((to - from) * (piece + 1)) / pieces];
      const point = (turn: number): Flat => [Math.cos(turn) * 0.12, 0.15 + Math.sin(turn) * 0.12];
      const [[fromU, fromV], [toU, toV]] = [point(one), point(two)];
      const twist = piece % 2 === 0 ? 0.006 : -0.006;
      ahead(stroke(fromU, fromV, toU, toV, 0.032), -0.014 + twist, 0.014 + twist, GOLD);
    }
    for (const end of [from, to])
      ahead(round(Math.cos(end) * 0.12, 0.15 + Math.sin(end) * 0.12, 0.028, 8), -0.022, 0.022, GOLD);
  },
};
