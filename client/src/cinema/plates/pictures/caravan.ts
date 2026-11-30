// A caravan as Sunspire's dune carries it, black against the lit sky: camels in profile, each a long body over one
// hump with a blanket and its bundles lashed over it, the neck dipping low and rising to a long head, thick legs
// tapering to knobbed knees and broad padded feet, mid-stride, a rope tail; and their drivers walking beside them in
// robes and head-wraps, a staff in one hand and the lead rope in the other. The sky's light runs along their backs.
import { between, type Colour, type Ink2D, type Point, type Random } from '../inkKit.ts';
import { ellipseArc, solid, strokes } from '../inkForm.ts';
import { smoothed } from '../shapes.ts';
import { limb } from './figures.ts';

const DARK: Colour = [22, 16, 14];
/** Their packs a shade off the dark, so a bundle reads against the beast under it. */
const PACK: Colour = [44, 32, 24];

/** A camel walking right from its feet at `foot`, `size` a ninth of its height to the hump, at `stride` (0 to 1) of
 *  its pace; answers where its head's halter is, for its lead rope. */
export function camel(context: Ink2D, foot: Point, size: number, stride: number, rim: Colour, random: Random): Point {
  const spot = ([x, y]: readonly [number, number]): Point => [foot[0] + x * size, foot[1] + y * size];
  const outline: Point[] = smoothed(
    (
      [
        [-1.08, -1.95],
        [-0.65, -2.5],
        [-0.2, -2.82],
        [0.3, -2.45],
        [0.55, -2.2],
        [0.9, -2.0],
        [1.2, -1.95],
        [1.42, -2.3],
        [1.5, -2.65],
        [1.64, -2.76],
        [1.86, -2.7],
        [2.04, -2.56],
        [2.0, -2.45],
        [1.76, -2.43],
        [1.6, -2.38],
        [1.45, -2.08],
        [1.25, -1.68],
        [0.95, -1.55],
        [0.72, -1.48],
        [0.3, -1.4],
        [-0.3, -1.42],
        [-0.85, -1.55],
        [-1.12, -1.75],
      ] as const
    ).map(spot),
    1,
  );
  // The legs: the far pair a shade lighter behind, the near pair over the body's foot; each a thick thigh down to a
  // knobbed knee, the shank thin, the foot a broad pad. A stride swings one of each pair forward.
  const swing = Math.sin(stride * Math.PI * 2) * 0.35;
  const legs: [number, number, number, boolean][] = [
    [0.58, swing, -1, false],
    [-0.78, -swing, 1, false],
    [0.72, -swing, -1, true],
    [-0.62, swing, 1, true],
  ];
  const drawLeg = ([root, reach, bend]: [number, number, number, boolean]) => {
    const hip = spot([root, -1.5]);
    const knee = spot([root + reach * 0.5 + bend * 0.06, -0.78]);
    const ankle = spot([root + reach, -0.12]);
    solid(context, limb(hip, knee, ankle, size * 0.19), DARK);
    solid(context, ellipseArc(knee, size * 0.08, size * 0.08, 0, Math.PI * 2, 8), DARK);
    solid(
      context,
      ellipseArc([ankle[0] + size * 0.06, foot[1] - size * 0.05], size * 0.17, size * 0.07, 0, Math.PI * 2, 8),
      DARK,
    );
  };
  for (const leg of legs) if (!leg[3]) drawLeg(leg);
  solid(context, outline, DARK);
  for (const leg of legs) if (leg[3]) drawLeg(leg);
  // The tail, a rope of hair hanging from the rump.
  strokes(context, [[spot([-1.1, -1.85]), spot([-1.22, -1.55]), spot([-1.18, -1.25])]], size * 0.07, {
    colour: DARK,
    alpha: 1,
    mode: 'source-over',
  });
  // The blanket over the hump, its fringe hanging, and the bundles lashed either side, a rope across them.
  const blanket: Point[] = [
    spot([-0.75, -2.3]),
    spot([-0.2, -2.86]),
    spot([0.35, -2.42]),
    spot([0.4, -1.8]),
    spot([-0.8, -1.8]),
  ];
  solid(context, blanket, PACK);
  const fringe: Point[][] = [];
  for (let thread = 0; thread < 9; thread++) {
    const x = -0.78 + thread * 0.145;
    fringe.push([spot([x, -1.8]), spot([x + between(random, -0.03, 0.03), -1.68])]);
  }
  strokes(context, fringe, size * 0.035, { colour: PACK, alpha: 1, mode: 'source-over' });
  for (const [x, y, wide, tall] of [
    [-0.55, -2.15, 0.42, 0.5],
    [0.12, -2.2, 0.38, 0.55],
  ] as const) {
    const bundle = ellipseArc(spot([x, y]), size * wide * 0.5, size * tall * 0.5, 0, Math.PI * 2, 12);
    solid(context, bundle, [58, 42, 30]);
    strokes(context, [[...bundle, bundle[0] as Point]], size * 0.03, { colour: DARK, alpha: 0.9 });
  }
  strokes(
    context,
    [
      [spot([-0.8, -2.0]), spot([0.4, -2.05])],
      [spot([-0.2, -2.8]), spot([-0.25, -1.8])],
    ],
    size * 0.04,
    { colour: [120, 90, 60], alpha: 0.8, mode: 'source-over' },
  );
  // The sky's light along its back, neck and head, and on the top of its packs.
  strokes(
    context,
    [
      [
        spot([-1.06, -2.0]),
        spot([-0.7, -2.48]),
        spot([-0.2, -2.84]),
        spot([0.3, -2.47]),
        spot([0.9, -2.03]),
        spot([1.2, -1.98]),
      ],
    ],
    size * 0.06,
    { colour: rim, alpha: 0.55, mode: 'screen' },
  );
  strokes(
    context,
    [[spot([1.42, -2.32]), spot([1.52, -2.66]), spot([1.66, -2.77]), spot([1.88, -2.71])]],
    size * 0.05,
    {
      colour: rim,
      alpha: 0.5,
      mode: 'screen',
    },
  );
  // Its eye and halter.
  strokes(context, [[spot([1.68, -2.62]), spot([1.72, -2.63])]], size * 0.06, {
    colour: rim,
    alpha: 0.6,
    mode: 'screen',
  });
  return spot([1.9, -2.45]);
}

/** A driver walking right from `foot`, `tall` high, in a robe to the shins and a head-wrap whose tail hangs behind,
 *  a staff in the far hand and the lead rope from the near hand to `halter`. */
export function driver(context: Ink2D, foot: Point, tall: number, halter: Point | null, rim: Colour, random: Random) {
  const spot = ([x, y]: readonly [number, number]): Point => [foot[0] + x * tall, foot[1] - y * tall];
  const step = between(random, 0.06, 0.1);
  // The legs in their stride under the hem, sandalled feet.
  for (const way of [-1, 1])
    solid(
      context,
      limb(spot([way * 0.03, 0.32]), spot([way * step * 0.6, 0.16]), spot([way * step, 0.01]), tall * 0.06),
      DARK,
    );
  const robe: Point[] = smoothed(
    (
      [
        [-0.09, 0.8],
        [0.0, 0.84],
        [0.1, 0.79],
        [0.13, 0.55],
        [0.17, 0.2],
        [0.05, 0.17],
        [-0.08, 0.2],
        [-0.18, 0.18],
        [-0.13, 0.5],
      ] as const
    ).map(spot),
    1,
  );
  solid(context, robe, DARK);
  // The head-wrap round the head, its tail hanging down the back.
  solid(context, ellipseArc(spot([0.01, 0.91]), tall * 0.07, tall * 0.08, 0, Math.PI * 2, 12), DARK);
  solid(context, [spot([-0.05, 0.94]), spot([-0.11, 0.76]), spot([-0.07, 0.75]), spot([0.0, 0.9])], DARK);
  // The near arm forward to the rope, the far one on the staff.
  const hand = spot([0.17, 0.52]);
  solid(context, limb(spot([0.05, 0.78]), spot([0.13, 0.64]), hand, tall * 0.055), DARK);
  strokes(context, [[spot([0.22, 0.98]), spot([0.26, 0.0])]], tall * 0.018, {
    colour: DARK,
    alpha: 1,
    mode: 'source-over',
  });
  if (halter) {
    // The rope sagging from hand to halter, dark, the sky's light along its top so it reads against the dune.
    const sag: Point = [(hand[0] + halter[0]) / 2, Math.max(hand[1], halter[1]) + tall * 0.08];
    const rope = smoothed([hand, sag, halter], 3, true);
    strokes(context, [rope], Math.max(1.2, tall * 0.018), {
      colour: DARK,
      alpha: 1,
      mode: 'source-over',
    });
    strokes(context, [rope.map(([x, y]): Point => [x, y - Math.max(0.6, tall * 0.008)])], Math.max(0.7, tall * 0.008), {
      colour: rim,
      alpha: 0.85,
      mode: 'screen',
    });
  }
  strokes(context, [[spot([-0.05, 0.98]), spot([0.05, 0.99]), spot([0.1, 0.8]), spot([0.14, 0.5])]], tall * 0.014, {
    colour: rim,
    alpha: 0.5,
    mode: 'screen',
  });
}
