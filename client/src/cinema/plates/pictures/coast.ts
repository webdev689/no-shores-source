// An old harbour crowded with masts, under a low sky with the light breaking through it onto the water: a stone quay
// running back along the left to the town, its warehouses gable on, timbered and coursed, with signs and hoists and
// chimneys; a treadwheel crane at the quay's edge with a net of barrels slung from its jib; people at work along the
// quay; ship after ship moored off it, the near ones heavy in ink, the far ones pale in the haze; a mooring rope and
// the pilings near the eye, gulls over it all.
import {
  between,
  type Colour,
  dryBrush,
  INK,
  type Ink2D,
  type Point,
  randomOf,
  type Random,
  scrape,
  spatter,
  wash,
} from '../inkKit.ts';
import { birds, contour, courses, ellipseArc, follow, lay, lightPool, planks, strokes } from '../inkForm.ts';
import { paper } from '../inkPaper.ts';
import { ridge } from '../shapes.ts';
import type { PlateLayers } from './layers.ts';
import { person, walker } from './figures.ts';
import { inkedEdges, knockOut, lightOver, nightOver, reflection, water } from './scenery.ts';
import { drawShip } from './ships.ts';
import { building, setts } from './town.ts';

/** The ink of something `far` into the haze, 0 near to 1 at the horizon. */
export const hazed = (far: number): Colour => [
  INK[0] + (150 - INK[0]) * far,
  INK[1] + (138 - INK[1]) * far,
  INK[2] + (118 - INK[2]) * far,
];

const toward = (from: Point, to: Point, share: number): Point => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
];

/** A low sky, heavy at its top, with a break in the cloud at `opening` and the light falling from it in shafts. */
function lowSky(context: Ink2D, width: number, horizon: number, opening: Point, random: Random): void {
  const unit = Math.min(width, horizon * 2);
  wash(
    context,
    [
      [-9, -9],
      [width + 9, -9],
      [width + 9, horizon],
      [-9, horizon],
    ],
    [118, 108, 96],
    random,
    {
      alpha: 0.75,
      grains: 2,
      edge: 0,
      fade: [
        [0, 0],
        [0, horizon],
      ],
    },
  );
  // Banks of cloud, rolled in dry-brushed strokes, heavy and near black at the top, thinning toward the opening, their
  // undersides lit where they lie near it.
  for (let bank = 0; bank < 34; bank++) {
    const y = horizon * Math.pow(random(), 1.3) * 0.9;
    const long = width * between(random, 0.15, 0.45);
    const x = between(random, -0.15, 1.0) * width;
    const thick = horizon * between(random, 0.04, 0.11) * (1.2 - y / horizon);
    const near = Math.min(1, Math.hypot(x + long / 2 - opening[0], (y - opening[1]) * 2.5) / (unit * 0.55));
    const line: Point[] = Array.from({ length: 8 }, (_none, step): Point => [
      Math.min(width * 1.1, x + (long * step) / 7),
      y + Math.sin(step * 0.9 + bank) * thick * 0.25,
    ]);
    dryBrush(context, line, thick, random, {
      colour: [36, 30, 28],
      alpha: (0.35 + 0.6 * (1 - y / horizon)) * near,
      dryness: 0.55,
    });
    if (near < 0.75)
      scrape(
        context,
        line.map(([pointX, pointY]): Point => [pointX, pointY + thick * 0.45]),
        Math.max(1, thick * 0.12),
        random,
        [226, 210, 176],
      );
  }
  // The opening: the paper scraped back to light, and the shafts falling from it to the water.
  lightPool(context, opening, unit * 0.4, [252, 242, 216], 0.95, 0.6);
  const shafts: Point[][] = [];
  for (let shaft = 0; shaft < 9; shaft++) {
    const spread = between(random, -0.32, 0.32);
    shafts.push([opening, [opening[0] + spread * width * 0.55, horizon * 1.25]]);
  }
  for (const line of shafts)
    strokes(context, [line], unit * between(random, 0.01, 0.03), {
      colour: [200, 190, 160],
      alpha: 0.12,
      mode: 'screen',
    });
}

/** The treadwheel crane at the quay's edge: a timber housing over its wheel, the jib leaning out, the rope down to a
 *  net of barrels in the air, and a man inside the wheel. */
function crane(context: Ink2D, foot: Point, tall: number, light: Point, random: Random): void {
  const wide = tall * 0.42;
  const house: Point[] = [
    [foot[0] - wide / 2, foot[1]],
    [foot[0] - wide / 2, foot[1] - tall * 0.5],
    [foot[0] - wide * 0.1, foot[1] - tall * 0.68],
    [foot[0] + wide / 2, foot[1] - tall * 0.5],
    [foot[0] + wide / 2, foot[1]],
  ];
  knockOut(context, house);
  wash(context, house, [124, 96, 66], random, { alpha: 0.9, layers: 2, grains: 3, edge: 0.5 });
  planks(context, house, Math.max(2, wide * 0.06), Math.PI / 2, random, { alpha: 0.7 });
  lay(context, house, random, {
    angle: 1.1,
    spacing: Math.max(2, wide * 0.025),
    alpha: 0.6,
    density: (x) => (x > foot[0] ? 0.9 : 0.25),
    cross: [2.4],
  });
  // The wheel seen through the open side, its spokes and treads, a man stepping in it.
  const wheel: Point = [foot[0], foot[1] - tall * 0.22];
  const radius = tall * 0.19;
  const rim = ellipseArc(wheel, radius, radius, 0, Math.PI * 2, 36);
  wash(context, ellipseArc(wheel, radius * 1.05, radius * 1.05, 0, Math.PI * 2, 36), [30, 22, 16], random, {
    alpha: 0.9,
    layers: 1,
    grains: 0,
    edge: 0,
  });
  const spokes: Point[][] = [];
  for (let spoke = 0; spoke < 10; spoke++) {
    const angle = (spoke / 10) * Math.PI * 2;
    spokes.push([wheel, [wheel[0] + Math.cos(angle) * radius, wheel[1] + Math.sin(angle) * radius]]);
  }
  strokes(
    context,
    [rim, ellipseArc(wheel, radius * 0.88, radius * 0.88, 0, Math.PI * 2, 36)],
    Math.max(1, tall * 0.012),
    { colour: [150, 120, 84], alpha: 0.9, mode: 'source-over' },
  );
  strokes(context, spokes, Math.max(0.8, tall * 0.007), { colour: [130, 104, 74], alpha: 0.9, mode: 'source-over' });
  person(
    context,
    { foot: [wheel[0], wheel[1] + radius * 0.86], tall: radius * 1.25, facing: 'right', dress: 'jacket', light },
    random,
  );
  contour(context, house, Math.max(1, tall * 0.012), light, random);
  // The jib: a heavy timber out over the water, braced, the rope and the slung barrels.
  const jibFoot: Point = [foot[0] + wide * 0.35, foot[1] - tall * 0.55];
  const jibEnd: Point = [foot[0] + tall * 0.75, foot[1] - tall * 1.05];
  strokes(context, [[jibFoot, jibEnd]], Math.max(2, tall * 0.035), { colour: INK, alpha: 0.95 });
  strokes(
    context,
    [[[foot[0] + wide / 2, foot[1] - tall * 0.3], toward(jibFoot, jibEnd, 0.45)]],
    Math.max(1, tall * 0.02),
    { colour: INK },
  );
  const hook: Point = [jibEnd[0], foot[1] - tall * 0.42];
  strokes(
    context,
    [
      [jibEnd, hook],
      [jibEnd, toward(jibFoot, jibEnd, 0.1), [foot[0], foot[1] - tall * 0.3]],
    ],
    Math.max(0.6, tall * 0.005),
    { colour: INK },
  );
  // The net, and the barrels in it.
  for (let barrel = 0; barrel < 4; barrel++) {
    const spot: Point = [hook[0] + (barrel - 1.5) * tall * 0.05, hook[1] + tall * (0.08 + (barrel % 2) * 0.05)];
    const cask = ellipseArc(spot, tall * 0.03, tall * 0.04, 0, Math.PI * 2, 14);
    knockOut(context, cask);
    wash(context, cask, [110, 80, 52], random, { alpha: 0.9, layers: 1, grains: 0, edge: 0.4 });
    strokes(
      context,
      [
        [
          [spot[0] - tall * 0.03, spot[1] - tall * 0.02],
          [spot[0] + tall * 0.03, spot[1] - tall * 0.02],
        ],
        [
          [spot[0] - tall * 0.03, spot[1] + tall * 0.02],
          [spot[0] + tall * 0.03, spot[1] + tall * 0.02],
        ],
      ],
      Math.max(0.6, tall * 0.005),
    );
    contour(context, cask, Math.max(0.6, tall * 0.006), light, random);
  }
  const net: Point[][] = [];
  for (let line = -2; line <= 2; line++) net.push([hook, [hook[0] + line * tall * 0.05, hook[1] + tall * 0.17]]);
  strokes(context, net, Math.max(0.5, tall * 0.004), { alpha: 0.8 });
}

/** Barrels, crates, sacks and a coil of hawser on the quay between `from` and `to`, smaller as they go back. */
function cargo(context: Ink2D, from: Point, to: Point, size: number, light: Point, random: Random): void {
  for (let piece = 0; piece < 16; piece++) {
    const share = Math.pow(random(), 0.8);
    const spot = toward(from, to, share);
    const scale = size * (1 - share * 0.75);
    if (piece % 3 === 0) {
      const crate: Point[] = [
        [spot[0], spot[1]],
        [spot[0], spot[1] - scale],
        [spot[0] + scale * 1.3, spot[1] - scale],
        [spot[0] + scale * 1.3, spot[1]],
      ];
      knockOut(context, crate);
      wash(context, crate, [150, 120, 84], random, { alpha: 0.85, layers: 1, grains: 0, edge: 0.4 });
      planks(context, crate, Math.max(1.5, scale * 0.22), 0, random, { alpha: 0.7 });
      strokes(context, [[crate[0] as Point, crate[2] as Point]], Math.max(0.6, scale * 0.06));
      contour(context, crate, Math.max(0.6, scale * 0.05), light, random);
    } else {
      const cask = ellipseArc(
        [spot[0] + scale * 0.4, spot[1] - scale * 0.6],
        scale * 0.42,
        scale * 0.6,
        0,
        Math.PI * 2,
        16,
      );
      knockOut(context, cask);
      wash(context, cask, [104, 76, 50], random, { alpha: 0.9, layers: 1, grains: 0, edge: 0.4 });
      lay(context, cask, random, {
        angle: Math.PI / 2,
        spacing: Math.max(1.5, scale * 0.08),
        alpha: 0.6,
        density: (x) => (x > spot[0] + scale * 0.4 ? 0.9 : 0.15),
      });
      for (const hoop of [0.25, 0.75])
        strokes(
          context,
          [
            [
              [spot[0], spot[1] - scale * 1.2 * hoop],
              [spot[0] + scale * 0.82, spot[1] - scale * 1.2 * hoop],
            ],
          ],
          Math.max(0.6, scale * 0.06),
        );
      contour(context, cask, Math.max(0.6, scale * 0.05), light, random);
    }
  }
}

export function drawCoast(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  const horizon = height * 0.46;
  const vanish: Point = [width * 0.6, horizon];
  const opening: Point = [width * 0.74, height * 0.16];
  paper(context, width, height, random, { age: 0.7 });
  lowSky(context, width, horizon, opening, random);
  // The far shore, its hills and a town along it in the haze.
  const hills = ridge(
    [width * 0.3, horizon - height * 0.02],
    [width + 10, horizon - height * 0.06],
    30,
    height * 0.05,
    seed,
  );
  wash(context, [...hills, [width + 10, horizon], [width * 0.3, horizon]], [110, 112, 100], random, {
    alpha: 0.55,
    grains: 2,
  });
  for (let roof = 0; roof < 30; roof++) {
    const x = width * between(random, 0.62, 1);
    const wide = unit * between(random, 0.008, 0.02);
    wash(
      context,
      [
        [x, horizon],
        [x, horizon - wide * 1.2],
        [x + wide / 2, horizon - wide * 1.8],
        [x + wide, horizon - wide * 1.2],
        [x + wide, horizon],
      ],
      hazed(0.7),
      random,
      { alpha: 0.55, layers: 1, grains: 0, edge: 0 },
    );
  }
  water(context, width, height, horizon, [92, 104, 108], random, 0.4);
  // The light on the water under the opening: a broad path of glints.
  for (let glint = 0; glint < 260; glint++) {
    const depth = Math.pow(random(), 1.4);
    const y = horizon + depth * (height - horizon) * 0.7;
    const x = opening[0] + between(random, -1, 1) * width * (0.05 + depth * 0.25);
    scrape(
      context,
      [
        [x, y],
        [x + unit * between(random, 0.01, 0.05) * (0.3 + depth), y],
      ],
      unit * (0.001 + depth * 0.002),
      random,
      [236, 228, 204],
    );
  }
  for (let far = 0; far < 18; far++) {
    const x = width * between(random, 0.55, 1.02);
    drawShip(
      context,
      {
        at: [x, horizon + height * 0.01],
        length: unit * between(random, 0.05, 0.09),
        facing: random() < 0.5 ? 1 : -1,
        masts: 3,
        sails: 'furled',
        ink: hazed(0.72),
        hull: hazed(0.6),
        canvas: [170, 162, 142],
        unit,
      },
      random,
    );
  }
  context = layers.middle;
  // The middle anchorage, ships at their moorings, then the quay.
  const light = opening;
  for (let ship = 0; ship < 4; ship++) {
    const x = width * (0.62 + ship * 0.1) + between(random, -1, 1) * unit * 0.02;
    const spot: Point = [x, horizon + height * (0.05 + (ship % 2) * 0.02)];
    const drawn = drawShip(
      context,
      {
        at: spot,
        length: unit * between(random, 0.16, 0.22),
        facing: ship % 2 ? 1 : -1,
        masts: 3,
        sails: ship === 1 ? 'set' : 'furled',
        ink: hazed(0.35),
        hull: hazed(0.25),
        canvas: [182, 170, 142],
        light,
        unit,
      },
      random,
    );
    reflection(context, drawn.hull, spot[1], random, unit, hazed(0.35), 0.4);
  }
  // The quay: its face coursed and wet down to the water, its top paved back to the warehouses.
  const quayNear: Point = [-unit * 0.05, height * 0.76];
  const quayFar = toward(quayNear, vanish, 0.8);
  const lipNear: Point = [width * 0.42, height * 0.72];
  const lipFar = toward(lipNear, vanish, 0.72);
  const waterNear: Point = [width * 0.42, height * 0.86];
  const face: Point[] = [lipNear, lipFar, [lipFar[0], toward(waterNear, vanish, 0.72)[1]], waterNear];
  knockOut(context, face);
  wash(context, face, [92, 80, 66], random, { alpha: 0.9, layers: 2, grains: 4, edge: 0.4 });
  courses(context, face, unit * 0.022, random, { alpha: 0.7 });
  lay(context, face, random, {
    angle: 1.3,
    spacing: unit * 0.004,
    alpha: 0.6,
    density: (_atX, y) => 0.5 + (y - lipNear[1]) / (height * 0.2),
    cross: [2.6],
  });
  knockOut(context, [[-unit * 0.05, height * 0.6], quayFar, lipFar, lipNear, [-unit * 0.05, height * 1.05]]);
  setts(
    context,
    [[-unit * 0.05, height * 0.6], quayFar, lipFar, lipNear, [-unit * 0.05, height * 1.05]],
    unit * 0.016,
    random,
    [196, 176, 140],
  );
  // The warehouses along the quay, from the far end in: gable on, their long sides running back.
  const row: { share: number; wide: number }[] = [];
  for (let share = 0.7; share > -0.05; share -= 0.12 + random() * 0.04)
    row.push({ share, wide: unit * 0.24 * (1 - share * 0.85) });
  for (const { share, wide } of row) {
    const foot = toward([unit * 0.02, height * 0.66], vanish, share);
    building(
      context,
      {
        foot,
        wide,
        tall: wide * between(random, 1.3, 1.9),
        vanish,
        depth: 0.08,
        side: 1,
        build: random() < 0.5 ? 'timber' : 'stone',
        windows: random() < 0.6 ? 'shuttered' : 'dark',
        light,
        sign: random() < 0.5,
        hoist: random() < 0.6,
        chimneys: 1 + Math.floor(random() * 2),
        wall: random() < 0.5 ? [186, 164, 128] : [160, 136, 104],
      },
      random,
    );
  }
  crane(context, [width * 0.36, height * 0.725], height * 0.3, light, random);
  cargo(
    context,
    [width * 0.05, height * 0.8],
    toward([width * 0.3, height * 0.7], vanish, 0.5),
    unit * 0.05,
    light,
    random,
  );
  // People along the quay: hauling, carrying, talking, smaller as they go back.
  for (let walking = 0; walking < 16; walking++) {
    const share = Math.pow(random(), 1.3) * 0.7;
    const foot = toward([width * between(random, 0.05, 0.4), height * 0.79], vanish, share);
    walker(context, foot, unit * 0.075 * (1 - share), random);
  }
  for (const [x, facing, arms] of [
    [0.16, 'right', 'carry'],
    [0.24, 'left', 'hang'],
    [0.31, 'right', 'raise'],
  ] as const)
    person(
      context,
      {
        foot: [width * x, height * 0.86],
        tall: unit * 0.15,
        facing,
        arms,
        dress: x > 0.2 ? 'coat' : 'jacket',
        hat: x < 0.3,
        light,
        cloth: [60, 50, 42],
      },
      random,
    );
  context = layers.near;
  // The ships moored at the quay's end, bows out, the nearest cut by the plate's edge.
  for (const [x, y, length, facing] of [
    [0.6, 0.83, 0.5, 1],
    [0.9, 0.95, 0.72, -1],
  ] as const) {
    const spot: Point = [width * x, height * y];
    const drawn = drawShip(
      context,
      {
        at: spot,
        length: unit * length,
        facing,
        masts: 3,
        sails: 'furled',
        light,
        rise: 1.3,
        hull: [40, 30, 24],
        unit,
      },
      random,
    );
    reflection(context, drawn.hull, spot[1], random, unit, INK, 0.7);
  }
  // A mooring rope from a bollard near the eye out to the nearest ship, and the pilings at the left.
  for (let pile = 0; pile < 3; pile++) {
    const x = width * (0.02 + pile * 0.06);
    const post: Point[] = [
      [x, height * 1.05],
      [x, height * (0.7 + pile * 0.04)],
      [x + unit * 0.05, height * (0.71 + pile * 0.04)],
      [x + unit * 0.05, height * 1.05],
    ];
    knockOut(context, post);
    wash(context, post, [36, 28, 22], random, { alpha: 1, layers: 1, grains: 3, edge: 0.4 });
    planks(context, post, unit * 0.012, Math.PI / 2, random, { alpha: 0.8 });
    lay(context, post, random, { angle: 1.4, spacing: unit * 0.003, alpha: 0.7, cross: [2.5] });
    contour(context, post, unit * 0.005, light, random);
  }
  const rope: Point[] = Array.from({ length: 20 }, (_none, step): Point => {
    const share = step / 19;
    return [
      width * 0.08 + share * width * 0.55,
      height * 0.74 + share * height * 0.05 + Math.sin(share * Math.PI) * height * 0.07,
    ];
  });
  strokes(context, [rope], unit * 0.008, { alpha: 0.95 });
  follow(context, [rope.map(([x, y]): Point => [x, y - unit * 0.002])], random, {
    width: unit * 0.002,
    colour: [150, 130, 100],
    mode: 'screen',
    alpha: 0.5,
  });
  birds(context, [width * 0.3, height * 0.05, width * 0.95, height * 0.35], 22, unit * 0.014, random);
  nightOver(layers, width, height, [opening[0], height * 0.36], width * 0.66, 0.9);
  lightOver(layers, opening, unit * 0.45, [255, 238, 204], 0.5);
  lightOver(layers, [opening[0], height * 0.6], width * 0.28, [240, 226, 192], 0.45, 0.3);
  inkedEdges(context, width, height, random, 0.8);
  spatter(context, width, height, random, 10);
}
