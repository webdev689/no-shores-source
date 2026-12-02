// The unique pieces of decoration (`content/decor/unique.json`), each a model of its own made on the page as its look
// reads: a few dozen boxes, frustums, tapered runs and balls in the props' own materials (bible Decorating), in a
// module's frame (x across, y toward its front, z up), its foot's middle at its origin and all of it within the size
// the list gives. Brass, bronze and copper are worn as the props' gilt; a flame as the props' fire, a cold flame, an
// arc or a glyph as the ghost-light, the Lattice's crystal as its own. Each stands still.
import unique from '../../../../content/decor/unique.json' with { type: 'json' };
import { Built, packBuilt, type Point } from '../builtModule.ts';
import type { Coded } from '../codedModules.ts';
import type { Material } from '../eventPropsPack.ts';
import { SEA_BUILDS, SEA_LAMPS } from './uniqueLooksAtSea.ts';
import { ANGLER_BUILDS, ANGLER_LAMPS } from './uniqueLooksAngler.ts';

/** A unique piece as its list gives it: its id, name, where it is found, its look in words and its size. */
export interface UniqueLook {
  readonly id: string;
  readonly name: string;
  readonly source: string;
  readonly look: string;
  readonly size: Point;
}

/** Every unique piece, in its list's order. */
export const UNIQUE_LOOKS: readonly UniqueLook[] = unique.pieces as unknown as readonly UniqueLook[];

/** Three legs splayed from `foot` out at the floor to `top` out at `high`, the first toward the front. */
function legs(built: Built, material: Material, [foot, top]: readonly number[], high: number, thick: number): void {
  for (let leg = 0; leg < 3; leg++) {
    const turn = Math.PI / 2 + (leg / 3) * 2 * Math.PI;
    const spot = (out: number, up: number): Point => [out * Math.cos(turn), out * Math.sin(turn), up];
    // Each on a pad, its square end tilted with it clear of the floor.
    built.frustum(material, 4, [thick * 2, thick * 1.6], [0, thick * 1.2], true, [spot(foot, 0)[0], spot(foot, 0)[1]]);
    built.run(material, spot(foot, thick), spot(top, high), thick, thick * 0.8);
  }
}

/** A banner's stand: a cross of feet, a pole at `poleX`, a gilt finial, its crossbar out to `barTo`, `barZ` high. */
function bannerStand(built: Built, poleX: number, barTo: number, barZ: number, high: number): void {
  built.box('iron', [poleX - 0.2, -0.04, 0], [poleX + 0.2, 0.04, 0.05]);
  built.box('iron', [poleX - 0.04, -0.22, 0], [poleX + 0.04, 0.22, 0.05]);
  built.frustum('timber', 6, [0.035, 0.028], [0.05, high - 0.08], false, [poleX, 0]);
  built.ball('gold', [poleX, 0, high - 0.05], 0.05, 0);
  built.box('timber', [poleX - 0.03, -0.025, barZ], [barTo, 0.025, barZ + 0.05]);
}

/** A flat sheet of cloth through four corners round, `thick` deep along y. */
function sheet(built: Built, material: Material, corners: readonly Point[], thick = 0.012): void {
  const shifted = (shift: number) => corners.map(([x, y, z]) => [x, y + shift, z] as Point);
  built.hull(material, shifted(-thick / 2), shifted(thick / 2));
}

/** A candle in its cup: the cup's foot at `spot`, the wax `tall`, the flame over it. */
function candle(built: Built, [x, y, z]: Point, tall: number): void {
  built.frustum('gold', 6, [0.022, 0.034], [z, z + 0.03], true, [x, y]);
  built.frustum('bone', 6, [0.018, 0.018], [z + 0.03, z + 0.03 + tall], true, [x, y]);
  built.frustum('glow', 4, [0.02, 0.003], [z + 0.03 + tall, z + 0.1 + tall], true, [x, y]);
}

/** How each piece is built, by its id. */
const BUILDS: Readonly<Record<string, (built: Built) => void>> = {
  'lightning-rod-lamp'(built) {
    legs(built, 'iron', [0.3, 0.04], 0.9, 0.025);
    built.frustum('iron', 6, [0.03, 0.02], [0.6, 1.76], true);
    built.frustum('gold', 6, [0.05, 0.05], [0.86, 0.94], true);
    // Two prongs at its tip, the pale arc leaping between them.
    built.run('gold', [0, 0, 1.74], [-0.14, 0, 1.86], 0.015, 0.01);
    built.run('gold', [0, 0, 1.74], [0.14, 0, 1.86], 0.015, 0.01);
    const arc: Point[] = [
      [-0.14, 0, 1.86],
      [-0.08, 0.02, 1.95],
      [-0.02, -0.02, 1.9],
      [0.04, 0.02, 1.97],
      [0.09, -0.01, 1.91],
      [0.14, 0, 1.86],
    ];
    for (let k = 1; k < arc.length; k++) built.run('ghostlight', arc[k - 1]!, arc[k]!, 0.012, 0.012);
  },
  'squall-banner'(built) {
    built.box('iron', [-0.44, -0.04, 0], [-0.04, 0.04, 0.05]);
    built.box('iron', [-0.28, -0.22, 0], [-0.2, 0.22, 0.05]);
    built.frustum('timber', 6, [0.035, 0.028], [0.05, 2.52], false, [-0.24, 0]);
    built.ball('gold', [-0.24, 0, 2.55], 0.05, 0);
    // Its cloth flown out from the pole on a wind that never drops, its free end lifted higher than its hoist and
    // rippled in two folds.
    sheet(built, 'stormcaller_blue', [
      [-0.22, 0, 2.42],
      [0.02, 0.06, 2.46],
      [0.02, 0.06, 1.86],
      [-0.22, 0, 1.78],
    ]);
    sheet(built, 'stormcaller_blue', [
      [0.02, 0.06, 2.46],
      [0.24, -0.04, 2.52],
      [0.24, -0.04, 1.96],
      [0.02, 0.06, 1.86],
    ]);
    sheet(built, 'stormcaller_blue', [
      [0.24, -0.04, 2.52],
      [0.44, 0.04, 2.58],
      [0.44, 0.04, 2.1],
      [0.24, -0.04, 1.96],
    ]);
  },
  'thunderhead-basin'(built) {
    legs(built, 'gold', [0.36, 0.22], 0.66, 0.025);
    built.frustum('gold', 12, [0.2, 0.38], [0.64, 0.86], true);
    built.frustum('gold', 12, [0.39, 0.39], [0.84, 0.88]);
    // A small grey thunderhead hanging just over the basin's rim, its top domed and its foot
    // spread wide.
    for (const [x, y, z, radius] of [
      [0, 0, 0.95, 0.144],
      [0.17, 0.06, 0.92, 0.108],
      [-0.16, -0.05, 0.92, 0.108],
      [0.04, -0.17, 0.91, 0.099],
      [-0.06, 0.16, 0.92, 0.099],
      [0.14, -0.12, 0.92, 0.081],
      [-0.13, 0.12, 0.91, 0.081],
      [0.05, 0.05, 0.99, 0.09],
    ] as const)
      built.ball('stone', [x, y, z], radius, 0);
  },
  'votive-rack'(built) {
    for (const side of [-1, 1]) {
      built.box('iron', [side * 0.48 - 0.02, -0.19, 0], [side * 0.48 + 0.02, 0.19, 0.04]);
      built.box('iron', [side * 0.48 - 0.02, -0.17, 0.04], [side * 0.48 + 0.02, -0.13, 1.05]);
    }
    built.box('iron', [-0.5, -0.17, 1.05], [0.5, -0.13, 1.09]);
    // Three tiers stepping back as they climb, a row of candles on each.
    const tiers = [
      [0.4, 0.1, 5],
      [0.62, -0.02, 4],
      [0.84, -0.12, 3],
    ] as const;
    for (const [high, middle, count] of tiers) {
      built.box('iron', [-0.46, middle - 0.06, high - 0.03], [0.46, middle + 0.06, high]);
      built.box('iron', [-0.46, middle - 0.06, high - 0.03], [-0.44, -0.13, high]);
      built.box('iron', [0.44, middle - 0.06, high - 0.03], [0.46, -0.13, high]);
      for (let k = 0; k < count; k++)
        candle(built, [-0.36 + (0.72 * (k + 0.5)) / count, middle, high], 0.06 + (k % 2) * 0.03);
    }
  },
  'dawn-lantern'(built) {
    built.frustum('gold', 4, [0.33, 0.2], [0, 0.08], true);
    built.frustum('gold', 6, [0.04, 0.035], [0.08, 1.12], false);
    built.frustum('gold', 4, [0.2, 0.2], [1.1, 1.16], true);
    // Its gold glass, lit, between four gilt corners.
    built.box('glow', [-0.11, -0.11, 1.16], [0.11, 0.11, 1.56]);
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      built.box('gold', [x * 0.12 - 0.02, y * 0.12 - 0.02, 1.16], [x * 0.12 + 0.02, y * 0.12 + 0.02, 1.58]);
    built.frustum('gold', 4, [0.27, 0.04], [1.56, 1.72], true);
    built.frustum('gold', 6, [0.03, 0.03], [1.72, 1.8], true);
  },
  'lamplighters-lectern'(built) {
    built.box('timber', [-0.24, -0.2, 0], [0.24, 0.2, 0.06]);
    built.frustum('timber', 8, [0.08, 0.06], [0.06, 1.02], false);
    // Carved: rings turned on its post.
    for (const spot of [0.2, 0.5, 0.8]) built.frustum('timber', 8, [0.085, 0.085], [spot, spot + 0.05], true);
    // Its desk sloping down toward its reader, a lip at its foot, the book open on it.
    const desk = (lift: number, inset: number): Point[] => [
      [-0.3 + inset, -0.26 + inset, 1.16 + lift],
      [0.3 - inset, -0.26 + inset, 1.16 + lift],
      [0.3 - inset, 0.22 - inset, 0.94 + lift],
      [-0.3 + inset, 0.22 - inset, 0.94 + lift],
    ];
    built.hull('timber', desk(-0.04, 0), desk(0, 0));
    built.box('timber', [-0.3, 0.2, 0.9], [0.3, 0.25, 0.99]);
    built.hull('crimson', desk(0, 0.05), desk(0.012, 0.05));
    built.hull('linen', desk(0.012, 0.07), desk(0.03, 0.07));
    // The lamp at its rest, on an arm at the desk's top corner.
    built.box('gold', [0.22, -0.29, 1.12], [0.32, -0.21, 1.15]);
    built.frustum('gold', 6, [0.04, 0.03], [1.15, 1.18], true, [0.27, -0.25]);
    built.frustum('glow', 6, [0.025, 0.01], [1.18, 1.27], true, [0.27, -0.25]);
    built.frustum('gold', 6, [0.03, 0.015], [1.27, 1.3], true, [0.27, -0.25]);
  },
  'veiled-screen'(built) {
    const posts: readonly [number, number][] = [
      [-0.86, -0.12],
      [-0.29, 0.12],
      [0.29, -0.12],
      [0.86, 0.12],
    ];
    for (const [x, y] of posts) {
      built.frustum('timber', 6, [0.03, 0.025], [0, 1.74], true, [x, y]);
      built.ball('gold', [x, y, 1.76], 0.035, 0);
    }
    for (let k = 1; k < posts.length; k++) {
      const [[xLow, yLow], [xHigh, yHigh]] = [posts[k - 1]!, posts[k]!];
      const cloth = (shift: number): Point[] => [
        [xLow, yLow + shift, 0.12],
        [xHigh, yHigh + shift, 0.12],
        [xHigh, yHigh + shift, 1.66],
        [xLow, yLow + shift, 1.66],
      ];
      built.hull('black', cloth(-0.008), cloth(0.008));
      // Its panels edged in the Veiled's dusk, where they smoke.
      built.run('veiled_dusk', [xLow, yLow, 1.66], [xHigh, yHigh, 1.66], 0.018, 0.018);
      built.run('veiled_dusk', [xLow, yLow, 0.12], [xHigh, yHigh, 0.12], 0.018, 0.018);
    }
  },
  'shadow-mirror'(built) {
    for (const side of [-1, 1]) {
      built.box('timber', [side * 0.36 - 0.04, -0.19, 0], [side * 0.36 + 0.04, 0.19, 0.06]);
      built.box('timber', [side * 0.36 - 0.03, -0.03, 0.06], [side * 0.36 + 0.03, 0.03, 1.7]);
      built.ball('gold', [side * 0.36, 0, 1.74], 0.035, 0);
    }
    // The glass, showing only the dark, in its gilt frame.
    built.box('black', [-0.27, -0.008, 0.36], [0.27, 0.008, 1.64]);
    built.box('gold', [-0.33, -0.025, 0.3], [-0.27, 0.025, 1.7]);
    built.box('gold', [0.27, -0.025, 0.3], [0.33, 0.025, 1.7]);
    built.box('gold', [-0.27, -0.025, 0.3], [0.27, 0.025, 0.36]);
    built.box('gold', [-0.27, -0.025, 1.64], [0.27, 0.025, 1.7]);
    built.frustum('gold', 6, [0.08, 0.02], [1.7, 1.82], true);
  },
  'hooded-brazier'(built) {
    legs(built, 'iron', [0.34, 0.2], 0.6, 0.03);
    built.frustum('iron', 10, [0.18, 0.32], [0.56, 0.76], true);
    // Its fire low and dim, the Veiled's violet, under an iron hood held on three rods.
    built.frustum('veiled_dusk', 6, [0.2, 0.03], [0.76, 1.04], true);
    built.ball('veiled_dusk', [0.08, 0.04, 0.82], 0.08, 0);
    built.ball('veiled_dusk', [-0.07, -0.05, 0.81], 0.07, 0);
    for (let rod = 0; rod < 3; rod++) {
      const turn = -Math.PI / 2 + (rod / 3) * 2 * Math.PI;
      const spot = (out: number, up: number): Point => [out * Math.cos(turn), out * Math.sin(turn), up];
      built.run('iron', spot(0.3, 0.76), spot(0.3, 1.18), 0.015, 0.015);
    }
    built.frustum('iron', 10, [0.38, 0.08], [1.16, 1.42], true);
    built.frustum('iron', 6, [0.06, 0.06], [1.4, 1.5], true);
  },
  'seal-stone'(built) {
    built.box('stone', [-0.4, -0.25, 0], [0.4, 0.25, 0.12]);
    built.box('stone', [-0.34, -0.18, 0.12], [0.34, 0.18, 0.9]);
    built.box('trim', [-0.37, -0.21, 0.9], [0.37, 0.21, 0.98]);
    built.frustum('trim', 4, [0.2, 0.02], [0.98, 1.0], true);
    // The seal's rune on its face, faintly lit: a ring of four strokes about an upright and a cross-stroke.
    const rune = (xLow: number, zLow: number, xHigh: number, zHigh: number) =>
      built.box('ghostlight', [xLow, 0.18, zLow], [xHigh, 0.19, zHigh]);
    rune(-0.16, 0.3, 0.16, 0.33);
    rune(-0.16, 0.72, 0.16, 0.75);
    rune(-0.16, 0.33, -0.13, 0.72);
    rune(0.13, 0.33, 0.16, 0.72);
    rune(-0.015, 0.36, 0.015, 0.69);
    rune(-0.1, 0.51, 0.1, 0.54);
  },
  'weighing-scales'(built) {
    built.box('stone', [-0.3, -0.25, 0], [0.3, 0.25, 0.42]);
    built.box('trim', [-0.32, -0.27, 0.42], [0.32, 0.27, 0.5]);
    built.frustum('gold', 8, [0.06, 0.045], [0.5, 1.46], true);
    built.box('gold', [-0.48, -0.025, 1.44], [0.48, 0.025, 1.5]);
    built.frustum('gold', 6, [0.06, 0.01], [1.5, 1.7], true);
    // A pan hung on three chains from each end of the beam, level, as the seal holds.
    for (const side of [-1, 1]) {
      const middle = side * 0.42;
      built.frustum('gold', 10, [0.07, 0.15], [0.84, 0.92], true, [middle, 0]);
      for (let chain = 0; chain < 3; chain++) {
        const turn = (chain / 3) * 2 * Math.PI;
        const rim: Point = [middle + 0.14 * Math.cos(turn), 0.14 * Math.sin(turn), 0.92];
        built.run('gold', rim, [middle, 0, 1.44], 0.006, 0.006);
      }
    }
  },
  'court-seat'(built) {
    built.box('stone', [-0.5, -0.45, 0], [0.5, 0.45, 0.12]);
    built.box('stone', [-0.4, -0.3, 0.12], [0.4, 0.4, 0.5]);
    built.box('trim', [-0.4, 0.38, 0.44], [0.4, 0.42, 0.52]);
    built.box('stone', [-0.42, -0.45, 0.12], [0.42, -0.28, 1.8]);
    for (const side of [-1, 1]) {
      built.box('stone', [side * 0.45 - 0.05, -0.3, 0.12], [side * 0.45 + 0.05, 0.36, 0.78]);
      built.ball('trim', [side * 0.45, 0.32, 0.82], 0.05, 0);
      built.frustum('trim', 4, [0.07, 0.07], [1.8, 1.86], true, [side * 0.35, -0.365]);
      built.frustum('trim', 4, [0.06, 0.005], [1.86, 2.0], true, [side * 0.35, -0.365]);
    }
    // Its high back peaked as the Court's throne, a band of gilt stone across it.
    built.hull(
      'stone',
      [
        [-0.28, -0.45, 1.8],
        [0.28, -0.45, 1.8],
        [0.28, -0.28, 1.8],
        [-0.28, -0.28, 1.8],
      ],
      [
        [-0.04, -0.45, 2.0],
        [0.04, -0.45, 2.0],
        [0.04, -0.28, 2.0],
        [-0.04, -0.28, 2.0],
      ],
    );
    built.box('trim', [-0.42, -0.28, 1.36], [0.42, -0.26, 1.44]);
  },
  'abyssal-obelisk'(built) {
    built.box('basalt', [-0.3, -0.3, 0], [0.3, 0.3, 0.15]);
    const half = (up: number) => 0.2 - (0.08 * (up - 0.15)) / 1.8;
    built.frustum('basalt', 4, [0.2 * Math.SQRT2, 0.12 * Math.SQRT2], [0.15, 1.95]);
    built.frustum('basalt', 4, [0.12 * Math.SQRT2, 0.005], [1.95, 2.2]);
    // Two rings of glyphs round it, three to a face.
    for (const up of [0.8, 1.45]) {
      const face = half(up + 0.06) - 0.004;
      for (const along of [-0.08, 0, 0.08]) {
        const [low, high] = [up + (along === 0 ? 0 : 0.02), up + (along === 0 ? 0.12 : 0.09)];
        built.box('ghostlight', [along - 0.015, face, low], [along + 0.015, face + 0.012, high]);
        built.box('ghostlight', [along - 0.015, -face - 0.012, low], [along + 0.015, -face, high]);
        built.box('ghostlight', [face, along - 0.015, low], [face + 0.012, along + 0.015, high]);
        built.box('ghostlight', [-face - 0.012, along - 0.015, low], [-face, along + 0.015, high]);
      }
    }
  },
  'deep-lantern'(built) {
    built.frustum('iron', 4, [0.18 * Math.SQRT2, 0.16 * Math.SQRT2], [0, 0.08], true);
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      built.box('iron', [x * 0.13 - 0.015, y * 0.13 - 0.015, 0.08], [x * 0.13 + 0.015, y * 0.13 + 0.015, 0.62]);
    built.box('iron', [-0.15, -0.15, 0.34], [0.15, 0.15, 0.36]);
    // Its cold blue flame, burning in the open cage.
    built.frustum('iron', 6, [0.05, 0.05], [0.08, 0.14], true);
    built.frustum('ghostlight', 6, [0.05, 0.004], [0.14, 0.46], true);
    built.frustum('iron', 4, [0.17 * Math.SQRT2, 0.17 * Math.SQRT2], [0.62, 0.66], true);
    built.frustum('iron', 4, [0.17 * Math.SQRT2, 0.03], [0.66, 0.8], true);
    built.run('iron', [-0.08, 0, 0.78], [-0.06, 0, 0.878], 0.012, 0.012);
    built.run('iron', [0.08, 0, 0.78], [0.06, 0, 0.878], 0.012, 0.012);
    built.box('iron', [-0.07, -0.012, 0.866], [0.07, 0.012, 0.89]);
  },
  'fissure-crystals'(built) {
    built.frustum('stone', 12, [0.3, 0.44], [0, 0.14], true);
    built.frustum('rubble', 12, [0.36, 0.36], [0.14, 0.16], true);
    built.glow = 1;
    for (const [x, y, tipX, tipY, high, thick] of [
      [0, 0, 0.02, 0.03, 0.99, 0.09],
      [0.14, 0.06, 0.3, 0.12, 0.7, 0.07],
      [-0.12, 0.1, -0.28, 0.2, 0.62, 0.06],
      [-0.06, -0.14, -0.14, -0.32, 0.74, 0.07],
      [0.12, -0.1, 0.26, -0.24, 0.52, 0.05],
      [0.02, 0.18, 0.04, 0.34, 0.46, 0.05],
    ] as const)
      built.run('crystal', [x, y, 0.1], [tipX, tipY, high], thick, 0.008);
    built.glow = 0;
  },
  'tithe-strongbox'(built) {
    built.box('timber', [-0.47, -0.27, 0.04], [0.47, 0.27, 0.56]);
    built.box('timber', [-0.48, -0.28, 0.56], [0.48, 0.28, 0.64]);
    built.hull(
      'timber',
      [
        [-0.48, -0.28, 0.64],
        [0.48, -0.28, 0.64],
        [0.48, 0.28, 0.64],
        [-0.48, 0.28, 0.64],
      ],
      [
        [-0.46, -0.16, 0.7],
        [0.46, -0.16, 0.7],
        [0.46, 0.16, 0.7],
        [-0.46, 0.16, 0.7],
      ],
    );
    // Its iron bands over it, iron feet at its corners and the Tithe's lock on its front.
    for (const spot of [-0.36, 0, 0.36]) {
      built.box('iron', [spot - 0.035, -0.29, 0.04], [spot + 0.035, 0.29, 0.66]);
      built.box('iron', [spot - 0.035, -0.17, 0.66], [spot + 0.035, 0.17, 0.705]);
    }
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      built.box('iron', [x * 0.43 - 0.05, y * 0.23 - 0.05, 0], [x * 0.43 + 0.05, y * 0.23 + 0.05, 0.05]);
    built.box('iron', [-0.12, 0.27, 0.34], [-0.06, 0.3, 0.6]);
    built.box('gold', [-0.11, 0.29, 0.4], [-0.07, 0.3, 0.46]);
  },
  'drowned-bell'(built) {
    for (const side of [-1, 1]) {
      const x = side * 0.48;
      built.box('timber', [x - 0.06, -0.35, 0], [x + 0.06, 0.35, 0.08]);
      built.box('timber', [x - 0.05, -0.05, 0.08], [x + 0.05, 0.05, 1.68]);
      built.run('timber', [x, -0.3, 0.08], [x, -0.04, 0.6], 0.03, 0.03);
      built.run('timber', [x, 0.3, 0.08], [x, 0.04, 0.6], 0.03, 0.03);
    }
    built.box('timber', [-0.55, -0.06, 1.66], [0.55, 0.06, 1.8]);
    // The bell, bronze gone green-dark at sea, hung from its yoke, barnacles crusting it.
    built.box('iron', [-0.12, -0.04, 1.52], [0.12, 0.04, 1.66]);
    built.frustum('gold', 10, [0.11, 0.08], [1.44, 1.52], true);
    built.frustum('gold', 10, [0.3, 0.16], [0.98, 1.44], true);
    built.frustum('gold', 10, [0.33, 0.3], [0.92, 0.98], true);
    built.ball('iron', [0, 0, 0.9], 0.06, 0);
    for (const [turn, up, radius] of [
      [0.3, 1.05, 0.035],
      [1.4, 1.25, 0.03],
      [2.2, 1.0, 0.04],
      [3.3, 1.18, 0.03],
      [4.4, 1.32, 0.025],
      [5.4, 1.08, 0.035],
    ] as const) {
      const out = 0.3 - (0.14 * (up - 0.98)) / 0.46;
      built.ball('chalk', [out * Math.cos(turn), out * Math.sin(turn), up], radius, 0);
    }
  },
  'lattice-shard-lamp'(built) {
    built.frustum('iron', 8, [0.24, 0.14], [0, 0.06], true);
    built.frustum('iron', 6, [0.03, 0.025], [0.06, 0.9], true);
    // A gilt claw of three tines holding the shard.
    for (let tine = 0; tine < 3; tine++) {
      const turn = Math.PI / 2 + (tine / 3) * 2 * Math.PI;
      built.run('gold', [0, 0, 0.88], [0.08 * Math.cos(turn), 0.08 * Math.sin(turn), 1.02], 0.014, 0.008);
    }
    built.glow = 1;
    built.run('crystal', [0, 0, 0.88], [0.02, 0.01, 1.38], 0.07, 0.006);
    built.run('crystal', [0.02, 0, 0.92], [0.11, 0.04, 1.14], 0.035, 0.004);
    built.glow = 0;
  },
  'gullwing-weathervane'(built) {
    built.box('timber', [-0.3, -0.05, 0], [0.3, 0.05, 0.07]);
    built.box('timber', [-0.05, -0.19, 0], [0.05, 0.19, 0.07]);
    // Driftwood: a bent, tapering post.
    built.run('timber', [0, 0, 0.07], [0.03, 0.01, 1.1], 0.06, 0.05);
    built.run('timber', [0.03, 0.01, 1.1], [0, 0, 2.02], 0.05, 0.04);
    built.frustum('iron', 6, [0.012, 0.012], [2.0, 2.26], true);
    // The gull, its wings bent up from its body and down to their tips.
    built.run('iron', [-0.1, 0, 2.25], [0.14, 0, 2.25], 0.025, 0.012);
    for (const side of [-1, 1]) {
      built.run('iron', [0, 0, 2.25], [side * 0.22, 0, 2.36], 0.025, 0.018);
      built.run('iron', [side * 0.22, 0, 2.36], [side * 0.43, 0, 2.28], 0.018, 0.006);
    }
  },
  'tithe-banner'(built) {
    bannerStand(built, -0.24, 0.44, 2.3, 2.6);
    // Hung straight and still, its foot torn in two tails where it was cut down.
    sheet(built, 'canvas', [
      [-0.2, 0, 2.3],
      [0.44, 0, 2.3],
      [0.44, 0, 1.3],
      [-0.2, 0, 1.3],
    ]);
    sheet(built, 'canvas', [
      [-0.2, 0, 1.3],
      [0.08, 0, 1.3],
      [0.02, 0, 1.0],
      [-0.2, 0, 1.06],
    ]);
    sheet(built, 'canvas', [
      [0.16, 0, 1.3],
      [0.44, 0, 1.3],
      [0.44, 0, 0.94],
      [0.22, 0, 1.08],
    ]);
  },
  'broken-lattice-crown'(built) {
    built.box('stone', [-0.3, -0.3, 0], [0.3, 0.3, 0.1]);
    built.frustum('stone', 8, [0.13, 0.1], [0.1, 0.85], false);
    built.frustum('stone', 8, [0.1, 0.22], [0.85, 0.95], true);
    // The crown: its gilt band, cracked through at its front, its crystal points, one snapped short.
    built.frustum('gold', 8, [0.18, 0.2], [0.95, 1.06], false);
    built.box('rubble', [-0.012, 0.17, 0.95], [0.012, 0.215, 1.06]);
    built.glow = 0.6;
    for (let point = 0; point < 6; point++) {
      const turn = (point / 6) * 2 * Math.PI + Math.PI / 6;
      const high = point === 2 ? 1.1 : point % 2 === 0 ? 1.28 : 1.2;
      const spot = (out: number, up: number): Point => [out * Math.cos(turn), out * Math.sin(turn), up];
      built.run('crystal', spot(0.19, 1.0), spot(0.22, high), 0.03, point === 2 ? 0.025 : 0.004);
    }
    built.glow = 0;
  },
  'cracked-relief'(built) {
    built.box('trim', [-0.8, -0.125, 0], [0.8, 0.125, 0.1]);
    built.box('stone', [-0.76, -0.1, 0.1], [0.76, 0.02, 1.6]);
    // Carved: a bordered panel, an arch within it, and a sun-disc under the arch.
    built.box('stone', [-0.7, 0.02, 0.16], [0.7, 0.05, 0.22]);
    built.box('stone', [-0.7, 0.02, 1.48], [0.7, 0.05, 1.54]);
    built.box('stone', [-0.7, 0.02, 0.22], [-0.64, 0.05, 1.48]);
    built.box('stone', [0.64, 0.02, 0.22], [0.7, 0.05, 1.48]);
    built.box('stone', [-0.4, 0.02, 0.22], [-0.32, 0.06, 1.0]);
    built.box('stone', [0.32, 0.02, 0.22], [0.4, 0.06, 1.0]);
    built.hull(
      'stone',
      [
        [-0.4, 0.02, 1.0],
        [0.4, 0.02, 1.0],
        [0.4, 0.06, 1.0],
        [-0.4, 0.06, 1.0],
      ],
      [
        [-0.1, 0.02, 1.3],
        [0.1, 0.02, 1.3],
        [0.1, 0.06, 1.3],
        [-0.1, 0.06, 1.3],
      ],
    );
    built.box('trim', [-0.14, 0.02, 0.62], [0.14, 0.07, 0.9]);
    // The crack, running down across it as a vault's walls crack.
    const crack: Point[] = [
      [0.5, 0.075, 1.58],
      [0.3, 0.075, 1.3],
      [0.36, 0.075, 1.05],
      [0.08, 0.075, 0.76],
      [0.14, 0.075, 0.5],
      [-0.2, 0.075, 0.24],
      [-0.26, 0.075, 0.1],
    ];
    for (let k = 1; k < crack.length; k++) built.run('rubble', crack[k - 1]!, crack[k]!, 0.012, 0.012);
  },
  'wall-keepers-reliquary'(built) {
    built.box('stone', [-0.3, -0.25, 0], [0.3, 0.25, 0.1]);
    built.box('stone', [-0.26, -0.21, 0.1], [0.26, -0.15, 0.68]);
    built.box('stone', [-0.26, -0.15, 0.1], [-0.2, 0.21, 0.68]);
    built.box('stone', [0.2, -0.15, 0.1], [0.26, 0.21, 0.68]);
    built.box('stone', [-0.2, -0.15, 0.1], [0.2, 0.21, 0.18]);
    built.box('trim', [-0.28, -0.23, 0.68], [0.28, 0.23, 0.72]);
    built.hull(
      'stone',
      [
        [-0.28, -0.23, 0.72],
        [0.28, -0.23, 0.72],
        [0.28, 0.23, 0.72],
        [-0.28, 0.23, 0.72],
      ],
      [
        [-0.28, -0.02, 0.9],
        [0.28, -0.02, 0.9],
        [0.28, 0.02, 0.9],
        [-0.28, 0.02, 0.9],
      ],
    );
    // The page standing within, lines of its hand across it, behind the iron of its glazing.
    built.box('bone', [-0.15, -0.15, 0.24], [0.15, -0.14, 0.62]);
    for (let line = 0; line < 6; line++) {
      const spot = 0.56 - line * 0.05;
      built.box('black', [-0.12, -0.14, spot], [0.12 - (line % 3) * 0.03, -0.136, spot + 0.012]);
    }
    built.box('iron', [-0.2, 0.19, 0.18], [0.2, 0.21, 0.2]);
    built.box('iron', [-0.2, 0.19, 0.66], [0.2, 0.21, 0.68]);
    built.box('iron', [-0.01, 0.19, 0.2], [0.01, 0.21, 0.66]);
  },
  'bound-urn'(built) {
    built.frustum('stone', 12, [0.15, 0.12], [0, 0.06], true);
    built.frustum('stone', 12, [0.12, 0.27], [0.06, 0.42], false);
    built.frustum('stone', 12, [0.27, 0.27], [0.42, 0.6], false);
    built.frustum('stone', 12, [0.27, 0.13], [0.6, 0.86], false);
    built.frustum('stone', 12, [0.13, 0.12], [0.86, 0.95], false);
    built.frustum('stone', 12, [0.12, 0.16], [0.95, 1.0], true);
    // Bound in iron and sealed under an iron cap.
    for (const [low, radius] of [
      [0.28, 0.24],
      [0.48, 0.29],
      [0.7, 0.225],
    ] as const)
      built.frustum('iron', 12, [radius, radius], [low, low + 0.04], true);
    built.frustum('iron', 12, [0.17, 0.15], [1.0, 1.04], true);
    built.ball('iron', [0, 0, 1.07], 0.03, 0);
    for (const side of [-1, 1]) built.run('iron', [side * 0.17, 0, 1.0], [side * 0.26, 0, 0.64], 0.015, 0.015);
  },
  ...SEA_BUILDS,
  ...ANGLER_BUILDS,
};

/** Where a piece's lamps burn, in its own frame: those whose fire lights the room as a lantern's does. */
export const UNIQUE_LAMPS: Readonly<Record<string, readonly Point[]>> = {
  'votive-rack': [[0, 0, 0.9]],
  'dawn-lantern': [[0, 0, 1.36]],
  'lamplighters-lectern': [[0.27, -0.25, 1.22]],
  ...SEA_LAMPS,
  ...ANGLER_LAMPS,
};

/** A unique piece's own model, packed for the props' drawer at its listed size; none for an id not on the list. */
export function uniqueModel(id: string): Coded | undefined {
  const look = UNIQUE_LOOKS.find((each) => each.id === id);
  const build = BUILDS[id];
  if (!look || !build) return undefined;
  const built = new Built();
  build(built);
  return packBuilt(built, look.size);
}
