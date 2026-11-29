// A port's street up close, in ruin and gone quiet: houses on either side running back to a pale break in the sky
// at the street's end, their roofs fallen in to the rafters; a broken arch across the way; a well; timber fallen
// across the setts. And people standing in it very still, as they stood when it came: the crystal grown up through
// them, out of a shoulder, over an arm, up a leg, jagged and faceted with a hard light on its edges, casting its
// dull red on the stones round their feet. One of them is turned toward the eye. The crystal climbs the walls too.
// Nothing here explains itself.
import {
  between,
  type Colour,
  darker,
  INK,
  type Ink2D,
  type Point,
  randomOf,
  type Random,
  scrape,
  spatter,
  wash,
} from '../inkKit.ts';
import {
  birds,
  contour,
  courses,
  ellipseArc,
  follow,
  lay,
  lightPool,
  planks,
  rim,
  solid,
  strokes,
  within,
} from '../inkForm.ts';
import { paper } from '../inkPaper.ts';
import { cluster, CRYSTAL_DARK, crust } from './crystal.ts';
import { type DrawnPerson, type Facing, person } from './figures.ts';
import type { PlateLayers } from './layers.ts';
import { inkedEdges, knockOut, lightOver, nightOver } from './scenery.ts';
import { building } from './town.ts';

/** What the changed wear: grey gone dull. */
const CLOTH: Colour = [54, 52, 50];
/** Its torn edges, catching the crystal's light. */
const TORN: Colour = [104, 70, 64];

const toward = (from: Point, to: Point, share: number): Point => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
];

/** The street's setts in perspective: rows across closing up toward `vanish`, joints running back to it. */
function street(context: Ink2D, width: number, height: number, vanish: Point, random: Random): void {
  const ground: Point[] = [
    [-9, height + 9],
    [-9, height * 0.86],
    vanish,
    [width + 9, height * 0.9],
    [width + 9, height + 9],
  ];
  knockOut(context, ground);
  wash(context, ground, [120, 116, 108], random, { alpha: 0.95, layers: 1, grains: 5, edge: 0 });
  const rows: Point[][] = [];
  const joints: Point[][] = [];
  for (let row = 0; row < 40; row++) {
    const share = Math.pow(row / 40, 2.2);
    const y = vanish[1] + (height - vanish[1]) * share;
    rows.push([
      [toward(vanish, [-9, height * 0.86], share)[0] - 9, y + between(random, -1, 1)],
      [toward(vanish, [width + 9, height * 0.9], share)[0] + 9, y + between(random, -1, 1)],
    ]);
    const next = vanish[1] + (height - vanish[1]) * Math.pow((row + 1) / 40, 2.2);
    const across = toward(vanish, [width + 9, height * 0.9], share)[0] - toward(vanish, [-9, height * 0.86], share)[0];
    for (
      let x = toward(vanish, [-9, height * 0.86], share)[0] + (row % 2) * across * 0.02;
      x < width;
      x += Math.max(4, across * 0.04)
    ) {
      const from: Point = [x, y];
      const lean = (x - vanish[0]) / Math.max(1, y - vanish[1]);
      joints.push([from, [Math.min(width + 9, Math.max(-9, x + lean * (next - y))), next]]);
    }
  }
  strokes(context, rows, Math.max(0.6, height * 0.0016), { alpha: 0.6 });
  strokes(context, joints, Math.max(0.5, height * 0.0011), { alpha: 0.45 });
  // Puddles in the low places, the sky's pale caught in them.
  for (let puddle = 0; puddle < 5; puddle++) {
    const spot: Point = [width * between(random, 0.2, 0.8), height * between(random, 0.7, 0.95)];
    const rim = ellipseArc(
      spot,
      width * between(random, 0.03, 0.08),
      height * between(random, 0.008, 0.02),
      0,
      Math.PI * 2,
      16,
    );
    knockOut(context, rim);
    wash(context, rim, [70, 72, 76], random, { alpha: 0.8, layers: 1, grains: 0, edge: 0.6 });
    scrape(
      context,
      [
        [spot[0] - width * 0.02, spot[1]],
        [spot[0] + width * 0.01, spot[1]],
      ],
      height * 0.0015,
      random,
      [200, 198, 190],
    );
  }
}

/** A broken arch across the street between `left` and `right` feet, `tall` to its crown: piers of coursed stone, the
 *  arch's voussoirs round it, some fallen out, the gap open to the sky. */
function arch(context: Ink2D, left: Point, right: Point, tall: number, light: Point, random: Random): void {
  const span = right[0] - left[0];
  const pier = span * 0.12;
  const spring = left[1] - tall * 0.62;
  for (const foot of [left, [right[0] - pier, right[1]] as Point]) {
    const block: Point[] = [
      [foot[0], foot[1]],
      [foot[0], spring],
      [foot[0] + pier, spring],
      [foot[0] + pier, foot[1]],
    ];
    solid(context, block, [50, 48, 46]);
    wash(context, block, [72, 70, 66], random, { alpha: 0.5, layers: 1, grains: 3, edge: 0.4 });
    courses(context, block, pier * 0.22, random, { long: 1.6 });
    lay(context, block, random, {
      angle: 1.2,
      spacing: Math.max(1.5, pier * 0.04),
      alpha: 0.7,
      density: (x) => (x > foot[0] + pier * 0.5 ? 0.9 : 0.3),
      cross: [2.3],
    });
    contour(context, block, Math.max(1, pier * 0.04), light, random);
  }
  // The voussoirs: wedges round the arch, a gap where three have fallen.
  const middle: Point = [(left[0] + right[0]) / 2, spring];
  const [inner, outer] = [span / 2 - pier, span / 2];
  const stones = 15;
  const gap = 9 + Math.floor(random() * 3);
  for (let stone = 0; stone < stones; stone++) {
    if (stone >= gap && stone < gap + 3) continue;
    const [from, to] = [Math.PI + (stone / stones) * Math.PI, Math.PI + ((stone + 1) / stones) * Math.PI];
    const wedge: Point[] = [
      [middle[0] + Math.cos(from) * inner, middle[1] + Math.sin(from) * inner],
      [middle[0] + Math.cos(from) * outer, middle[1] + Math.sin(from) * outer],
      [middle[0] + Math.cos(to) * outer, middle[1] + Math.sin(to) * outer],
      [middle[0] + Math.cos(to) * inner, middle[1] + Math.sin(to) * inner],
    ];
    solid(context, wedge, [56, 54, 50]);
    wash(context, wedge, [78, 74, 70], random, { alpha: 0.5, layers: 1, grains: 2, edge: 0.4 });
    lay(context, wedge, random, { angle: from + Math.PI / 2, spacing: Math.max(1.5, pier * 0.05), alpha: 0.6 });
    rim(context, wedge, Math.max(0.8, pier * 0.03), light, [200, 196, 184], 0.7);
    contour(context, wedge, Math.max(0.8, pier * 0.03), light, random);
  }
}

/** Crystal coming out of a person at `root`, `size` long toward `angle`: the cloth torn open round it, red veins run
 *  out under the cloth across the body, the shards grown up out of the wound, and the torn cloth's edges laid back
 *  over their roots, so it comes out of them rather than standing on them. */
function emerging(
  context: Ink2D,
  drawn: DrawnPerson,
  [root, size, angle, count]: readonly [Point, number, number, number],
  light: Point,
  random: Random,
): void {
  within(context, drawn.body, () => {
    const veins: Point[][] = [];
    for (let vein = 0; vein < 7; vein++) {
      let heading = random() * Math.PI * 2;
      const line: Point[] = [root];
      for (let step = 0; step < 6; step++) {
        heading += between(random, -0.6, 0.6);
        const last = line.at(-1) ?? root;
        line.push([last[0] + Math.cos(heading) * size * 0.11, last[1] + Math.sin(heading) * size * 0.11]);
      }
      veins.push(line);
    }
    strokes(context, veins, Math.max(0.6, size * 0.022), { colour: [110, 22, 26], alpha: 0.65 });
    strokes(context, veins, Math.max(0.3, size * 0.008), { colour: [214, 84, 76], alpha: 0.55, mode: 'screen' });
  });
  const wound = ellipseArc(root, size * 0.2, size * 0.15, 0, Math.PI * 2, 14).map(([x, y]): Point => {
    const rough = between(random, 0.75, 1.2);
    return [root[0] + (x - root[0]) * rough, root[1] + (y - root[1]) * rough];
  });
  wash(context, wound, [26, 10, 12], random, { alpha: 0.95, layers: 1, grains: 0, edge: 0.4 });
  // Breaking through in rows, small and many, rather than one great growth.
  const [acrossX, acrossY] = [-Math.sin(angle), Math.cos(angle)];
  for (let row = 0; row < Math.min(3, Math.ceil(count / 2)); row++)
    for (let place = -1; place <= 1; place++) {
      if (random() < 0.2) continue;
      const spot: Point = [
        root[0] + acrossX * place * size * 0.2 + Math.cos(angle) * row * size * 0.12,
        root[1] + acrossY * place * size * 0.2 + Math.sin(angle) * row * size * 0.12,
      ];
      const small = size * between(random, 0.32, 0.46) * (1 - row * 0.2);
      cluster(
        context,
        spot,
        small,
        angle + place * 0.35,
        2 + Math.floor(random() * 2),
        light,
        random,
        row || place ? 0 : 0.2,
      );
    }
  // The torn cloth's edges laid back over the shards' roots, ragged, pointing out the way they grew.
  for (let flap = 0; flap < 5; flap++) {
    const turn = angle + between(random, -1.3, 1.3);
    const edge: Point = [root[0] + Math.cos(turn) * size * 0.16, root[1] + Math.sin(turn) * size * 0.12];
    const across: Point = [-Math.sin(turn) * size * 0.07, Math.cos(turn) * size * 0.07];
    const reach = size * between(random, 0.08, 0.16);
    const torn: Point[] = [
      [edge[0] + across[0], edge[1] + across[1]],
      [edge[0] - across[0], edge[1] - across[1]],
      [edge[0] + Math.cos(turn) * reach, edge[1] + Math.sin(turn) * reach],
    ];
    solid(context, torn, TORN);
    strokes(context, [torn.slice(1), torn.slice(0, 1)], Math.max(0.5, size * 0.012), { colour: INK, alpha: 0.7 });
  }
}

/** The crystal grown through a person: out of where `growth` says, the red cast on the ground round their feet. */
function overgrown(
  context: Ink2D,
  drawn: DrawnPerson,
  tall: number,
  growth: number,
  light: Point,
  random: Random,
  armless: boolean,
): void {
  const [leftShoulder, rightShoulder] = drawn.shoulders;
  // An arm the crystal has taken: shards along where it hung, each grown out of the last, the hand gone to a cluster.
  if (armless) {
    const hand = drawn.hands[1];
    for (let step = 0; step < 5; step++) {
      const share = step / 4;
      const root: Point = [
        rightShoulder[0] + (hand[0] - rightShoulder[0]) * share,
        rightShoulder[1] + (hand[1] - rightShoulder[1]) * share,
      ];
      cluster(context, root, tall * (0.06 + share * 0.05), 0.3 + share * 0.9, 3, light, random, step === 4 ? 0.3 : 0);
    }
    emerging(context, drawn, [rightShoulder, tall * 0.16, -0.6, 3], light, random);
  }
  const roots: [Point, number, number][] = [
    [rightShoulder, -1.2, 0.35],
    [drawn.hips, 0.2, 0.3],
    [[drawn.hips[0], drawn.hips[1] + tall * 0.3], 0.9, 0.3],
    [[drawn.head[0] + drawn.headSize * 0.6, drawn.head[1]], -1.0, 0.25],
    [leftShoulder, -2.2, 0.22],
    [drawn.hands[0], 1.8, 0.18],
  ];
  for (const [index, [root, angle, size]] of roots.entries()) {
    if (index / roots.length > growth) break;
    const grown = [
      root,
      tall * size * between(random, 0.55, 0.85),
      angle + between(random, -0.3, 0.3),
      3 + Math.floor(random() * 4),
    ] as const;
    emerging(context, drawn, grown, light, random);
  }
  // A crust grown up the side of the body.
  crust(
    context,
    drawn.body.filter((_point, index) => index % 4 === 0).slice(0, Math.round(drawn.body.length * growth * 0.18)),
    tall * 0.08,
    light,
    random,
  );
}

/** The crystal grown out of a person's back, rising over their shoulder: drawn before them, so they stand in front of
 *  it, from where their shoulders will be for a person `tall` standing at `foot`. */
function grownBehind(context: Ink2D, foot: Point, tall: number, light: Point, random: Random): void {
  const back: Point = [foot[0] + tall * 0.06, foot[1] - tall * 0.7];
  cluster(context, back, tall * 0.24, -1.75 + between(random, -0.3, 0.3), 4, light, random, 0.3);
}

export function drawChanged(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  const vanish: Point = [width * 0.47, height * 0.5];
  const light: Point = [width * 0.47, height * 0.32];
  paper(context, width, height, random, { age: 0.7 });
  // A pale sky at the street's end under a lid of cloud; far roofs in the haze; a broken tower.
  wash(
    context,
    [
      [-9, -9],
      [width + 9, -9],
      [width + 9, height * 0.6],
      [-9, height * 0.6],
    ],
    [92, 92, 92],
    random,
    {
      alpha: 0.85,
      layers: 1,
      grains: 2,
      edge: 0,
      fade: [
        [0, 0],
        [0, height * 0.45],
      ],
    },
  );
  lightPool(context, light, unit * 0.4, [236, 232, 220], 0.75, 0.6);
  for (let roof = 0; roof < 12; roof++) {
    const x = vanish[0] + between(random, -0.12, 0.12) * width;
    const wide = unit * between(random, 0.02, 0.05);
    const foot = vanish[1] + unit * 0.01;
    wash(
      context,
      [
        [x, foot],
        [x, foot - wide * 1.4],
        [x + wide / 2, foot - wide * 2],
        [x + wide, foot - wide * 1.4],
        [x + wide, foot],
      ],
      [130, 130, 128],
      random,
      { alpha: 0.7, layers: 1, grains: 0, edge: 0.3 },
    );
  }
  const stump: Point[] = [
    [vanish[0] + unit * 0.06, vanish[1]],
    [vanish[0] + unit * 0.06, vanish[1] - unit * 0.22],
    [vanish[0] + unit * 0.075, vanish[1] - unit * 0.26],
    [vanish[0] + unit * 0.09, vanish[1] - unit * 0.2],
    [vanish[0] + unit * 0.1, vanish[1] - unit * 0.24],
    [vanish[0] + unit * 0.11, vanish[1]],
  ];
  wash(context, stump, [110, 110, 108], random, { alpha: 0.8, layers: 1, grains: 0, edge: 0.4 });
  cluster(context, [vanish[0] + unit * 0.085, vanish[1] - unit * 0.22], unit * 0.06, -1.6, 4, light, random, 0.2);
  birds(context, [width * 0.35, height * 0.1, width * 0.6, height * 0.3], 9, unit * 0.008, random, [60, 60, 60]);
  context = layers.middle;
  street(context, width, height, vanish, random);
  // The houses on either side, from the street's end in, their roofs fallen in, their windows dark.
  for (const side of [1, -1] as const) {
    const near: Point = side > 0 ? [-unit * 0.18, height * 0.86] : [width + unit * 0.18, height * 0.9];
    for (let share = 0.86; share > 0.05; share -= 0.13 + random() * 0.05) {
      const foot = toward(near, vanish, share);
      const wide = unit * 0.3 * (1 - share);
      building(
        context,
        {
          foot,
          wide,
          tall: wide * between(random, 1.5, 1.9),
          vanish,
          depth: 0.16,
          side,
          build: random() < 0.6 ? 'stone' : 'timber',
          windows: 'dark',
          roof: random() < 0.6 ? 'broken' : 'tile',
          light,
          wall: [120, 116, 108],
          chimneys: 1,
          sign: random() < 0.3,
        },
        random,
      );
      // The crystal climbing its walls in crusts and clusters from the foot.
      if (random() < 0.65) {
        const corner: Point = [foot[0] + side * wide, foot[1]];
        crust(
          context,
          [
            corner,
            [corner[0] + side * wide * 0.02, corner[1] - wide * 0.4],
            [corner[0] + side * wide * 0.08, corner[1] - wide * 0.9],
          ],
          wide * 0.16,
          light,
          random,
        );
      }
    }
  }
  arch(
    context,
    toward([width * 0.1, height * 0.86], vanish, 0.5),
    toward([width * 0.88, height * 0.9], vanish, 0.5),
    height * 0.42,
    light,
    random,
  );
  // Timber fallen across the street, a broken cart, the well.
  for (const [from, to, thick] of [
    [[width * 0.28, height * 0.74], [width * 0.52, height * 0.67], 0.018],
    [[width * 0.58, height * 0.62], [width * 0.68, height * 0.66], 0.01],
  ] as const) {
    const [stepX, stepY] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.hypot(stepX, stepY);
    const [acrossX, acrossY] = [(-stepY / length) * unit * thick, (stepX / length) * unit * thick];
    const beam: Point[] = [
      [from[0] + acrossX, from[1] + acrossY],
      [to[0] + acrossX, to[1] + acrossY],
      [to[0] - acrossX, to[1] - acrossY],
      [from[0] - acrossX, from[1] - acrossY],
    ];
    knockOut(context, beam);
    wash(context, beam, [70, 58, 48], random, { alpha: 0.97, layers: 1, grains: 2, edge: 0.3 });
    planks(context, beam, unit * thick * 0.6, Math.atan2(stepY, stepX), random, { alpha: 0.7 });
    contour(context, beam, unit * 0.003, light, random);
  }
  const well: Point = [width * 0.17, height * 0.8];
  const wellWide = unit * 0.16;
  const drum: Point[] = [
    ...ellipseArc(well, wellWide / 2, wellWide * 0.12, 0, Math.PI),
    ...ellipseArc([well[0], well[1] - wellWide * 0.45], wellWide / 2, wellWide * 0.12, Math.PI, 0),
  ];
  knockOut(context, drum);
  wash(context, drum, [110, 106, 98], random, { alpha: 0.97, layers: 1, grains: 3, edge: 0.4 });
  courses(context, drum, wellWide * 0.08, random, { long: 2 });
  lay(context, drum, random, {
    angle: 1.3,
    spacing: unit * 0.003,
    alpha: 0.7,
    density: (x) => (x > well[0] ? 0.9 : 0.2),
  });
  const mouth = ellipseArc([well[0], well[1] - wellWide * 0.45], wellWide * 0.44, wellWide * 0.09, 0, Math.PI * 2);
  wash(context, mouth, [16, 14, 14], random, { alpha: 1, layers: 1, grains: 0, edge: 0 });
  contour(context, drum, unit * 0.003, light, random);
  strokes(
    context,
    [
      [
        [well[0] - wellWide * 0.45, well[1] - wellWide * 0.45],
        [well[0] - wellWide * 0.45, well[1] - wellWide * 1.2],
        [well[0] + wellWide * 0.45, well[1] - wellWide * 1.2],
        [well[0] + wellWide * 0.45, well[1] - wellWide * 0.45],
      ],
    ],
    unit * 0.007,
    { alpha: 0.95 },
  );
  strokes(
    context,
    [
      [
        [well[0] + wellWide * 0.1, well[1] - wellWide * 1.2],
        [well[0] + wellWide * 0.1, well[1] - wellWide * 0.7],
      ],
    ],
    unit * 0.0015,
  );
  // The people, standing as they stood, the crystal through them: far to near, the nearest turned to the eye.
  const standing: [
    number,
    number,
    Facing,
    number,
    'hang' | 'raise' | 'carry',
    'coat' | 'skirt' | 'cloak' | 'jacket',
  ][] = [
    [0.5, 0.56, 'back', 0.5, 'hang', 'coat'],
    [0.4, 0.6, 'left', 0.6, 'raise', 'skirt'],
    [0.58, 0.63, 'right', 0.7, 'hang', 'cloak'],
    [0.46, 0.68, 'front', 0.4, 'hang', 'skirt'],
    [0.33, 0.78, 'back', 0.85, 'carry', 'jacket'],
    [0.6, 0.74, 'left', 0.55, 'raise', 'coat'],
    [0.72, 0.97, 'front', 0.75, 'hang', 'coat'],
  ];
  for (const [index, [x, y, facing, growth, arms, dress]] of standing.entries()) {
    const foot: Point = [width * x, height * y];
    const tall = height * 0.66 * ((foot[1] - vanish[1]) / (height - vanish[1]));
    const nearest = index === standing.length - 1;
    const cast = Math.min(tall * 0.55, height * 1.15 - foot[1]);
    // Their shadows thrown long down the setts toward the eye from the light behind them, and the red the crystal
    // casts on the stones round their feet.
    wash(
      context,
      [
        [foot[0] - tall * 0.08, foot[1]],
        [foot[0] + tall * 0.08, foot[1]],
        [foot[0] + (foot[0] - light[0]) * 0.25 + tall * 0.18, foot[1] + cast],
        [foot[0] + (foot[0] - light[0]) * 0.25 - tall * 0.12, foot[1] + cast],
      ],
      INK,
      random,
      { alpha: 0.55, layers: 1, grains: 0, edge: 0, fade: [foot, [foot[0], foot[1] + cast]] },
    );
    lightPool(context, [foot[0], foot[1] - tall * 0.2], tall * 0.7, [150, 36, 40], 0.35, 0.5);
    if (growth > 0.6) grownBehind(context, foot, tall, light, random);
    const drawn = person(
      context,
      {
        foot,
        tall,
        facing,
        arms,
        dress,
        light,
        cloth: CLOTH,
        lean: between(random, -0.08, 0.08),
        bow: between(random, 0.2, 1),
        skin: [92, 84, 78],
        rim: [170, 164, 150],
        ...(nearest ? { eyes: [200, 70, 64] as const, without: 1 as const } : {}),
      },
      random,
    );
    overgrown(context, drawn, tall, growth, light, random, nearest);
  }
  context = layers.near;
  // A broken doorway at the left near the eye, its jamb and a fallen lintel; rubble and a cluster at the right.
  const jamb: Point[] = [
    [-9, height + 9],
    [-9, -9],
    [width * 0.07, -9],
    [width * 0.075, height * 0.2],
    [width * 0.065, height * 0.32],
    [width * 0.08, height * 0.45],
    [width * 0.085, height + 9],
  ];
  knockOut(context, jamb);
  wash(context, jamb, [40, 38, 36], random, { alpha: 1, layers: 1, grains: 4, edge: 0.4 });
  courses(context, jamb, unit * 0.05, random, { colour: [10, 10, 10], alpha: 0.7, long: 1.5 });
  lay(context, jamb, random, { angle: 1.2, spacing: unit * 0.004, alpha: 0.8, cross: [2.4] });
  scrape(
    context,
    [
      [width * 0.075, height * 0.46],
      [width * 0.082, height + 9],
    ],
    unit * 0.003,
    random,
    [150, 150, 146],
  );
  for (let stone = 0; stone < 12; stone++) {
    const spot: Point = [width * between(random, 0.1, 0.9), height * between(random, 0.95, 1.02)];
    const size = unit * between(random, 0.025, 0.06);
    const rock: Point[] = Array.from({ length: 6 }, (_none, corner): Point => {
      const angle = Math.PI + (corner / 5) * Math.PI + between(random, -0.2, 0.2);
      return [
        spot[0] + Math.cos(angle) * size * between(random, 0.7, 1.2),
        spot[1] + Math.sin(angle) * size * between(random, 0.5, 0.9),
      ];
    });
    knockOut(context, rock);
    wash(context, rock, [56, 54, 52], random, { alpha: 1, layers: 1, grains: 2, edge: 0.4 });
    lay(context, rock, random, { angle: 0.9, spacing: unit * 0.004, alpha: 0.7, cross: [2.2] });
    contour(context, rock, unit * 0.003, light, random);
  }
  for (let growth = 0; growth < 5; growth++)
    cluster(
      context,
      [width * (0.86 + growth * 0.03), height * (1.0 - growth * 0.012)],
      unit * between(random, 0.08, 0.14),
      -2.0 + between(random, -0.4, 0.4),
      3,
      light,
      random,
      growth === 2 ? 0.4 : 0,
    );
  follow(
    context,
    [
      [
        [width * 0.86, height],
        [width, height * 0.82],
      ],
    ],
    random,
    { width: unit * 0.002, colour: CRYSTAL_DARK, alpha: 0.4 },
  );
  nightOver(layers, width, height, light, width * 0.72, 0.85);
  lightOver(layers, light, unit * 0.35, [230, 228, 220], 0.35);
  inkedEdges(context, width, height, random, 0.9);
  spatter(context, width, height, random, 8, darker(INK, 0));
}
