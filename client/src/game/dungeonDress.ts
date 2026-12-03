// What a dungeon's rooms hold worth stopping at, drawn where the rules stand them (crates/dungeon/src/dress.rs): each
// mural carved in its style's motif with a candle sconce at each end, each statue its style's figure on a plinth,
// each relic's plinth and the relic turning slowly over it in its own light, and each seal's arena dressed with a
// banner of its seal's colour on each straight wall, its sigil inlaid in the floor's middle and a tall arch round each
// doorway. Only the solids are the rules'; the rest is drawn only, no text anywhere.
import type { MeshBuilder } from '../models/model.ts';
import { arenaMesh } from './dungeonArenaDress.ts';
import {
  type Axes,
  type Flat,
  GOLD,
  OCHRE,
  oval,
  type Picture,
  type Point,
  prism,
  RED,
  rect,
  ringOf,
  round,
  SCRATCH,
  stroke,
  wornBy,
} from './dungeonDressShapes.ts';
import type { Cc0 } from './dungeonCc0.ts';
import { cc0Relief, cc0Statue } from './dungeonCc0Rooms.ts';
import { type DungeonLayout, SIDE_STEPS, STOREY_M, type StyleKey } from './dungeonLayout.ts';
import type { MuralLayout, StatueLayout } from './dungeonPieces.ts';
import { IRON } from './dungeonMesh.ts';
import { plinthMesh } from './dungeonRelics.ts';
import type { StoreyPlane } from './dungeonStoreyPlanes.ts';

/** A mural's panel (crates/dungeon/src/murals.rs): its height and how far it stands proud of its wall, its frame's
 *  width, and its sconces' shelves: their top over the panel's foot, under the candles' feet (`fixtureFlames`), and
 *  how far along and out the rules stand the candles (m). */
const MURAL = { high: 2.6, proud: 0.12, frame: 0.12, shelf: 1.54, along: 2.9, out: 0.25 } as const;
/** A statue's plinth's top (crates/dungeon/src/statues.rs) (m). */
const STATUE_PLINTH_M = 0.5;

/** Lays a storey's dressing into its mesh: its murals, statues and relics' plinths, and its seals' arenas' dress; a
 *  relief or a statue of the owner's CC0 picks where `cc0`, their pack, has come (`dungeonCc0Rooms.ts`). */
export function layDress(mesh: MeshBuilder, plane: StoreyPlane, cc0: Cc0 | null = null): void {
  const { layout, floor } = plane;
  const here = (top: number) => top - floor > 0 && top - floor <= (layout.storeyM ?? STOREY_M);
  for (const mural of layout.murals ?? []) if (here(mural.solid[4])) muralMesh(mesh, layout, mural, floor, cc0);
  for (const statue of layout.statues ?? []) if (here(statue.solid[4])) statueMesh(mesh, layout, statue, floor, cc0);
  for (const relic of layout.relics ?? []) if (here(relic.solid[4])) plinthMesh(mesh, layout, relic, floor);
  for (const seal of layout.encounters?.seals ?? []) arenaMesh(mesh, layout, seal.room, seal.kind);
}

/** A mural: a panel of its style's stone framed proud of its wall, its motif carved, scratched or painted on it, or a
 *  relief of the CC0 picks drawn for it (`cc0Relief`), and a shelf under each sconce's candles. */
export function muralMesh(
  mesh: MeshBuilder,
  layout: DungeonLayout,
  mural: MuralLayout,
  floor: number,
  cc0: Cc0 | null = null,
): void {
  const [minX, minY, maxX, maxY, top] = mural.solid;
  const [wallX, wallY] = SIDE_STEPS[mural.wall] ?? [0, -1];
  // On its wall's face at the panel's foot, `a` to the right of one facing the wall, `c` out into the room.
  const middle: Point = [
    (minX + maxX) / 2 + (wallX * MURAL.proud) / 2,
    (minY + maxY) / 2 + (wallY * MURAL.proud) / 2,
    top - floor - MURAL.high,
  ];
  const axes: Axes = { origin: middle, a: [-wallY, wallX, 0], b: [0, 0, 1], c: [-wallX, -wallY, 0] };
  const { style, trim, wall } = wornBy(layout, mural.room);
  const half = (Math.abs(maxX - minX) > Math.abs(maxY - minY) ? maxX - minX : maxY - minY) / 2;
  prism(mesh, style === 'caverns' ? wall : trim, axes, rect(-half, 0, half, MURAL.high), 0, MURAL.proud);
  const raised = (outline: readonly Flat[], depth = 0.04, picture = trim) =>
    prism(mesh, picture, axes, outline, MURAL.proud, MURAL.proud + depth, false);
  // A frame round a carved panel; a rock face, a painted one, has none.
  if (style !== 'caverns') {
    const edge = MURAL.frame;
    for (const outline of [
      rect(-half, 0, half, edge),
      rect(-half, MURAL.high - edge, half, MURAL.high),
      rect(-half, edge, -half + edge, MURAL.high - edge),
      rect(half - edge, edge, half, MURAL.high - edge),
    ])
      raised(outline, 0.05);
  }
  const panel = { ...axes, half, high: MURAL.high, proud: MURAL.proud };
  const look = { set: trim[0], wall: (style === 'caverns' ? wall : trim)[1] };
  if (!cc0Relief(mesh, cc0, style, panel, look)) MOTIFS[style](raised);
  for (const end of [-1, 1]) {
    const along = end * MURAL.along;
    prism(
      mesh,
      IRON,
      axes,
      rect(along - 0.12, MURAL.shelf - 0.04, along + 0.12, MURAL.shelf),
      MURAL.proud,
      MURAL.out + 0.15,
    );
    prism(mesh, IRON, axes, stroke(along, MURAL.shelf - 0.3, along, MURAL.shelf - 0.04, 0.04), MURAL.proud, MURAL.out);
  }
}

type Raise = (outline: readonly Flat[], depth?: number, picture?: Picture) => void;

/** Each style's motif on its panel, x along it from its middle and y up from its foot (m). */
const MOTIFS: Readonly<Record<StyleKey, (raised: Raise) => void>> = {
  // Hooded mourners walking toward a bier, a shrouded body on it.
  crypt: (raised) => {
    raised(rect(1.6, 0.3, 2.9, 0.7));
    raised(rect(1.65, 0.15, 1.75, 0.3));
    raised(rect(2.75, 0.15, 2.85, 0.3));
    raised(oval(2.25, 0.82, 0.55, 0.13, 12), 0.07);
    for (const x of [-2.6, -1.75, -0.9, -0.05]) {
      raised(
        [
          [x - 0.28, 0.2],
          [x + 0.28, 0.2],
          [x + 0.18, 1.45],
          [x - 0.18, 1.45],
        ],
        0.05,
      );
      raised(
        [
          [x - 0.17, 1.4],
          [x + 0.2, 1.4],
          [x + 0.26, 1.72],
          [x + 0.06, 1.92],
          [x - 0.15, 1.8],
        ],
        0.07,
      );
      raised(stroke(x - 0.05, 1.2, x + 0.3, 1.05, 0.12), 0.07);
    }
  },
  // A battle line of shields and spears under banners.
  halls: (raised) => {
    [-2.4, -1.2, 0, 1.2, 2.4].forEach((x, index) => {
      raised(rect(x - 0.18, 0.2, x + 0.18, 1.5));
      raised(round(x, 1.65, 0.13, 8), 0.05);
      raised(round(x - 0.05, 0.95, 0.36, 12), 0.08);
      raised(round(x - 0.05, 0.95, 0.08, 6), 0.11);
      raised(stroke(x + 0.3, 0.2, x + 0.3, 2.15, 0.05), 0.05);
      raised(
        [
          [x + 0.24, 2.15],
          [x + 0.36, 2.15],
          [x + 0.3, 2.35],
        ],
        0.05,
      );
      if (index === 0 || index === 2) {
        raised(rect(x + 0.33, 1.8, x + 0.8, 2.12), 0.03);
        raised(
          [
            [x + 0.8, 1.8],
            [x + 0.95, 1.96],
            [x + 0.8, 2.12],
          ],
          0.03,
        );
      }
    });
  },
  // A radiant figure, rays of gold round it, and pilgrims kneeling toward it from either side.
  sanctum: (raised) => {
    raised(
      [
        [-0.35, 0.2],
        [0.35, 0.2],
        [0.22, 1.55],
        [-0.22, 1.55],
      ],
      0.06,
    );
    raised(round(0, 1.72, 0.15, 10), 0.07);
    for (const side of [-1, 1]) raised(stroke(side * 0.18, 1.42, side * 0.55, 1.92, 0.1), 0.06);
    for (const piece of ringOf(0, 1.72, 0.22, 0.28, 12)) raised(piece, 0.03, GOLD);
    for (let ray = 0; ray < 11; ray++) {
      const turn = (-15 + ray * 21) * (Math.PI / 180);
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      raised(stroke(cos * 0.4, 1.72 + sin * 0.4, cos * 1.05, 1.72 + sin * 0.68, 0.05), 0.025, GOLD);
    }
    for (const x of [-2.4, -1.4, 1.4, 2.4]) {
      const toward = -Math.sign(x);
      raised(rect(x - 0.25, 0.2, x + 0.25, 0.45));
      raised(stroke(x, 0.45, x + toward * 0.18, 1.0, 0.3));
      raised(round(x + toward * 0.25, 1.15, 0.12, 8), 0.05);
      raised(stroke(x + toward * 0.15, 0.85, x + toward * 0.45, 1.1, 0.08));
    }
  },
  // Tallies scratched in fives and two figures in chains, crude: scratched, never carved.
  cells: (raised) => {
    const scratch = (fromU: number, fromV: number, toU: number, toV: number) =>
      raised(stroke(fromU, fromV, toU, toV, 0.03), 0.003, SCRATCH);
    for (const [first, y, fives] of [
      [-2.95, 1.85, 4],
      [-2.75, 1.25, 3],
      [1.6, 1.85, 4],
      [1.8, 1.25, 3],
    ] as const)
      for (let five = 0; five < fives; five++) {
        const x = first + five * 0.38;
        for (let mark = 0; mark < 4; mark++) scratch(x + mark * 0.06, y, x + mark * 0.06 + 0.02, y + 0.35);
        scratch(x - 0.04, y + 0.05, x + 0.25, y + 0.3);
      }
    for (const x of [-0.7, 0.7]) {
      for (let side = 0; side < 8; side++) {
        const [one, two] = [(side / 8) * Math.PI * 2, ((side + 1) / 8) * Math.PI * 2];
        scratch(
          x + Math.cos(one) * 0.14,
          1.7 + Math.sin(one) * 0.16,
          x + Math.cos(two) * 0.14,
          1.7 + Math.sin(two) * 0.16,
        );
      }
      scratch(x, 1.54, x, 0.85);
      scratch(x, 0.85, x - 0.25, 0.25);
      scratch(x, 0.85, x + 0.25, 0.25);
      scratch(x, 1.4, x - 0.35, 1.95);
      scratch(x, 1.4, x + 0.35, 1.95);
      for (const side of [-1, 1]) {
        scratch(x + side * 0.35, 1.95, x + side * 0.42, 2.4);
        raised(rect(x + side * 0.42 - 0.05, 2.36, x + side * 0.42 + 0.05, 2.44), 0.04, IRON);
      }
    }
  },
  // Beasts and hands painted in ochre on the rock, never carved.
  caverns: (raised) => {
    const paint = (outline: readonly Flat[], picture = OCHRE) => raised(outline, 0.003, picture);
    for (const [x, y, size, facing] of [
      [-1.6, 1.6, 1, 1],
      [0.6, 1.15, 1.2, -1],
      [2.05, 1.95, 0.8, 1],
    ] as const) {
      paint(oval(x, y, 0.5 * size, 0.22 * size, 12));
      paint(stroke(x + facing * 0.4 * size, y + 0.05 * size, x + facing * 0.72 * size, y + 0.28 * size, 0.16 * size));
      paint(oval(x + facing * 0.8 * size, y + 0.3 * size, 0.13 * size, 0.08 * size, 8));
      for (const horn of [0.06, -0.04])
        paint(
          stroke(
            x + facing * (0.8 + horn) * size,
            y + 0.36 * size,
            x + facing * (0.7 + horn) * size,
            y + 0.55 * size,
            0.04,
          ),
        );
      for (const leg of [-0.35, -0.2, 0.22, 0.36])
        paint(stroke(x + leg * size, y - 0.12 * size, x + (leg + 0.04) * size, y - 0.5 * size, 0.06 * size));
      paint(stroke(x - facing * 0.48 * size, y + 0.05 * size, x - facing * 0.65 * size, y - 0.2 * size, 0.04));
    }
    for (const [x, y, lean] of [
      [-2.6, 0.75, -0.2],
      [-0.6, 0.5, 0.1],
      [2.6, 0.7, 0.25],
      [1.0, 2.15, -0.1],
    ] as const) {
      paint(oval(x, y, 0.1, 0.12, 8), RED);
      [-0.08, -0.04, 0, 0.04, 0.08].forEach((finger, index) => {
        const length = index === 0 ? 0.12 : 0.2;
        const [fromU, fromV] = [x + finger, y + (index === 0 ? 0 : 0.08)];
        const spread = index === 0 ? -0.18 : lean + finger;
        paint(stroke(fromU, fromV, fromU + spread * length * 2, fromV + length, 0.035), RED);
      });
    }
  },
  // A miners' shrine: two ore seams carved across, gold at their knots, a shaft down to them, crossed picks and a lamp.
  mines: (raised) => {
    const seams = [
      [-3.0, 1.2, -1.8, 1.55, -0.6, 1.3, 0.6, 1.7, 1.8, 1.45, 3.0, 1.75],
      [-3.0, 2.05, -1.5, 2.3, 0, 2.05, 1.5, 2.35, 3.0, 2.1],
    ];
    for (const seam of seams) {
      for (let point = 0; point + 3 < seam.length; point += 2) {
        const [fromU, fromV, toU, toV] = [
          seam[point] ?? 0,
          seam[point + 1] ?? 0,
          seam[point + 2] ?? 0,
          seam[point + 3] ?? 0,
        ];
        raised(stroke(fromU, fromV, toU, toV, 0.12), 0.03);
        if (point > 0) raised(round(fromU, fromV, 0.09, 7), 0.045, GOLD);
      }
    }
    raised(stroke(-2.75, 0.3, -2.75, 2.3, 0.1), 0.03);
    for (let rung = 0; rung < 6; rung++) raised(rect(-2.9, 0.45 + rung * 0.3, -2.6, 0.5 + rung * 0.3), 0.04);
    for (const side of [-1, 1]) {
      const [footU, headU] = [2.2 - side * 0.35, 2.2 + side * 0.35];
      raised(stroke(footU, 0.25, headU, 0.95, 0.06), 0.05);
      raised(stroke(headU - side * 0.25, 1.0, headU + side * 0.12, 0.85, 0.07), 0.06);
    }
    raised(rect(-1.3, 0.3, -0.95, 0.65), 0.06);
    raised(
      [
        [-1.33, 0.65],
        [-0.92, 0.65],
        [-1.125, 0.85],
      ],
      0.06,
    );
    raised(stroke(-1.125, 0.85, -1.125, 0.98, 0.03), 0.04);
    raised(round(-1.125, 0.47, 0.07, 6), 0.065, GOLD);
  },
  // A horse cut long and lean in the chalk and a sun with its rays, white on white.
  chalk: (raised) => {
    raised(stroke(-2.4, 1.3, -0.4, 1.45, 0.22));
    raised(stroke(-0.45, 1.42, -0.1, 1.85, 0.14));
    raised(stroke(-0.12, 1.86, 0.28, 1.78, 0.12));
    raised(stroke(-0.05, 1.92, 0.02, 2.08, 0.05));
    for (const [fromU, toU] of [
      [-0.55, -0.32],
      [-0.85, -1.05],
      [-2.0, -1.78],
      [-2.3, -2.6],
    ] as const)
      raised(stroke(fromU, 1.38, toU, 0.65, 0.08));
    raised(stroke(-2.38, 1.32, -2.95, 1.05, 0.06));
    raised(round(2.0, 1.6, 0.4, 14), 0.05);
    for (let ray = 0; ray < 12; ray++) {
      const turn = (ray / 12) * Math.PI * 2;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      raised(stroke(2.0 + cos * 0.5, 1.6 + sin * 0.5, 2.0 + cos * 0.82, 1.6 + sin * 0.78, 0.07));
    }
  },
  // A barrow-king's face, crowned and bearded, knotwork interlaced either side of it.
  barrow: (raised) => {
    raised(oval(0, 1.3, 0.4, 0.52, 14), 0.05);
    raised(rect(-0.32, 1.42, 0.32, 1.5), 0.075);
    for (const side of [-1, 1]) raised(oval(side * 0.15, 1.36, 0.07, 0.04, 8), 0.035);
    raised(stroke(0, 1.36, 0, 1.12, 0.07), 0.08);
    raised(rect(-0.13, 1.0, 0.13, 1.04), 0.065);
    raised(
      [
        [-0.34, 0.98],
        [0.34, 0.98],
        [0, 0.35],
      ],
      0.06,
    );
    raised(rect(-0.42, 1.78, 0.42, 1.92), 0.07);
    for (const x of [-0.32, -0.16, 0, 0.16, 0.32])
      raised(
        [
          [x - 0.06, 1.92],
          [x + 0.06, 1.92],
          [x, 2.1],
        ],
        0.07,
      );
    // Two lattices of strokes, the crossing ones at two depths so each passes over and under in turn.
    const step = 0.35;
    for (const side of [-1, 1])
      for (let across = 0; across < 6; across++)
        for (let up = 0; up < 6; up++) {
          const [x, y] = [side * (0.9 + across * step), 0.3 + up * step];
          if ((across + up) % 2 !== 0 || y + step > 2.35) continue;
          const [nextU, nextV] = [x + side * step, y + step];
          raised(stroke(x, y, nextU, nextV, 0.07), across % 2 === 0 ? 0.05 : 0.03);
          if (y >= step) raised(stroke(x, y, nextU, y - step, 0.07), across % 2 === 0 ? 0.03 : 0.05);
        }
  },
};

/** A statue: its plinth in its room's trim and its style's figure on it, facing the room's middle; or the CC0 pick's
 *  figure on his own pedestal (`cc0Statue`). */
export function statueMesh(
  mesh: MeshBuilder,
  layout: DungeonLayout,
  statue: StatueLayout,
  floor: number,
  cc0: Cc0 | null = null,
): void {
  const { style, trim, wall } = wornBy(layout, statue.room);
  const stone = style === 'caverns' ? wall : trim;
  if (cc0Statue(mesh, cc0, style, statue, floor, { set: stone[0], wall: stone[1] })) return;
  const [x, y, z] = statue.at;
  const [forwardX, forwardY] = statue.facing;
  const origin: Point = [x, y, z - floor];
  // Seen from above, `a` to the figure's right and `b` ahead of it; seen from ahead, `b` up and `c` toward its eyes.
  const plan: Axes = { origin, a: [-forwardY, forwardX, 0], b: [forwardX, forwardY, 0], c: [0, 0, 1] };
  const front: Axes = { origin, a: [-forwardY, forwardX, 0], b: [0, 0, 1], c: [forwardX, forwardY, 0] };
  // The plinth square to the room as its solid is; the figure on it turned, within a circle that solid holds.
  const square = (half: number) => rect(-half, -half, half, half);
  const level: Axes = { origin, a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1] };
  prism(mesh, trim, level, square(0.6), 0, 0.1);
  prism(mesh, trim, level, square(0.52), 0.1, STATUE_PLINTH_M - 0.08);
  prism(mesh, trim, level, square(0.58), STATUE_PLINTH_M - 0.08, STATUE_PLINTH_M);
  const up = (outline: readonly Flat[], low: number, high: number, picture = stone) =>
    prism(mesh, picture, plan, outline, low, high);
  const ahead = (outline: readonly Flat[], low: number, high: number, picture = stone) =>
    prism(mesh, picture, front, outline, low, high);
  const body = (top = 2.05) => {
    up(round(0, 0, 0.34, 8), STATUE_PLINTH_M, 1.4);
    up(round(0, 0, 0.27, 8), 1.4, top);
    up(rect(-0.36, -0.14, 0.36, 0.14), top - 0.15, top + 0.05);
  };
  const head = (lean = 0.02) => up(round(0, lean, 0.13, 8), 2.1, 2.42);
  FIGURES[style]({ body, head, up, ahead });
}

/** What a statue's figure is built with: its robed body and head, and shapes stood up from the plinth or out toward
 *  where it faces. */
interface Figure {
  readonly body: (top?: number) => void;
  readonly head: (lean?: number) => void;
  readonly up: (outline: readonly Flat[], low: number, high: number, picture?: Picture) => void;
  readonly ahead: (outline: readonly Flat[], low: number, high: number, picture?: Picture) => void;
}

/** Each style's statue, up from the plinth's top (m). */
const FIGURES: Readonly<Record<StyleKey, (figure: Figure) => void>> = {
  // A hooded mourner, head bowed, hands folded.
  crypt: ({ body, up }) => {
    body();
    up(round(0, 0.05, 0.18, 8), 2.05, 2.5);
    up(rect(-0.1, 0.22, 0.1, 0.36), 1.55, 1.75);
  },
  // A warrior: a round shield on the left arm, a spear upright in the right hand, a helm.
  halls: ({ body, head, up, ahead }) => {
    body();
    head();
    up(round(0, 0.02, 0.15, 8), 2.3, 2.48);
    ahead(round(-0.15, 1.45, 0.3, 12), 0.28, 0.36);
    ahead(round(-0.15, 1.45, 0.07, 6), 0.36, 0.4);
    up(rect(0.37, -0.03, 0.43, 0.03), STATUE_PLINTH_M, 2.55);
    ahead(
      [
        [0.35, 2.55],
        [0.45, 2.55],
        [0.4, 2.7],
      ],
      -0.02,
      0.02,
    );
  },
  // A robed figure, arms raised, a gold halo behind its head.
  sanctum: ({ body, head, ahead }) => {
    body();
    head();
    for (const side of [-1, 1]) ahead(stroke(side * 0.3, 1.95, side * 0.52, 2.45, 0.1), -0.06, 0.06);
    for (const piece of ringOf(0, 2.28, 0.22, 0.29, 12)) ahead(piece, -0.14, -0.1, GOLD);
  },
  // A prisoner bowed under chains run from its wrists to the plinth's corners.
  cells: ({ up, ahead }) => {
    up(round(0, 0, 0.34, 8), STATUE_PLINTH_M, 1.2);
    up(round(0, 0.08, 0.27, 8), 1.2, 1.75);
    up(round(0, 0.2, 0.13, 8), 1.7, 2.0);
    for (const side of [-1, 1]) {
      ahead(stroke(side * 0.25, 1.65, side * 0.3, 1.35, 0.09), 0.08, 0.18);
      ahead(stroke(side * 0.3, 1.35, side * 0.52, STATUE_PLINTH_M + 0.02, 0.035), 0.12, 0.15, IRON);
      ahead(rect(side * 0.3 - 0.06, 1.3, side * 0.3 + 0.06, 1.38), 0.07, 0.19, IRON);
    }
  },
  // A rough idol of stacked stones, its rock its cave's own.
  caverns: ({ up }) => {
    up(oval(0.02, 0, 0.4, 0.34, 7), STATUE_PLINTH_M, 1.25);
    up(oval(-0.03, 0.04, 0.32, 0.28, 7), 1.25, 1.9);
    up(oval(0.02, 0.06, 0.2, 0.18, 6), 1.9, 2.35);
  },
  // A miner in his cap, a pick over his shoulder.
  mines: ({ body, head, up, ahead }) => {
    body();
    head();
    up(round(0, 0.03, 0.2, 8), 2.34, 2.38);
    up(round(0, 0.02, 0.14, 8), 2.38, 2.5);
    ahead(stroke(0.32, 1.55, 0.05, 2.45, 0.06), 0, 0.06);
    ahead(stroke(-0.2, 2.42, 0.25, 2.6, 0.07), 0, 0.06);
  },
  // A slender figure cut from the chalk, arms held out and down.
  chalk: ({ head, up, ahead }) => {
    up(round(0, 0, 0.28, 8), STATUE_PLINTH_M, 1.45);
    up(round(0, 0, 0.22, 8), 1.45, 2.1);
    head();
    for (const side of [-1, 1]) ahead(stroke(side * 0.2, 1.98, side * 0.5, 1.55, 0.09), -0.05, 0.05);
  },
  // A barrow-king, crowned in gold, his hands on a sword's pommel, its point down before him.
  barrow: ({ body, head, up, ahead }) => {
    body();
    head();
    up(round(0, 0.02, 0.15, 8), 2.4, 2.47, GOLD);
    for (const turn of [0, 1, 2, 3, 4, 5]) {
      const [cos, sin] = [Math.cos((turn / 6) * Math.PI * 2), Math.sin((turn / 6) * Math.PI * 2)];
      up(round(cos * 0.13, 0.02 + sin * 0.13, 0.025, 4), 2.47, 2.56, GOLD);
    }
    ahead(rect(-0.035, STATUE_PLINTH_M + 0.02, 0.035, 1.5), 0.36, 0.4);
    ahead(rect(-0.18, 1.5, 0.18, 1.56), 0.34, 0.42);
    ahead(rect(-0.1, 1.56, 0.1, 1.74), 0.3, 0.44);
  },
};
