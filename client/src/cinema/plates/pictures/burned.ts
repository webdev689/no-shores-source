// A great port burning at night, seen across its harbour over the rail of a ship standing off: its towers and roofs
// in perspective along the far quay, fire in their windows and breaking out of their roofs, smoke rolling up from it
// in great billows lit red from beneath; ships burning at the quay, what is left of their sails hanging burned
// through from the yards, some still alight; the water black, the fire's reflection laid on it in strokes broken by
// the swell; embers in the air. Near the eye, the rail with its pins and the shrouds rising from it, and a man leaning
// on it with his back to the eye, all black against the glow.
import { between, css, darker, INK, type Ink2D, type Point, randomOf, type Random, spatter, wash } from '../inkKit.ts';
import { ellipseArc, follow, lay, lightPool, planks, rim, rowsBetween, solid, strokes } from '../inkForm.ts';
import { paper } from '../inkPaper.ts';
import { ridge, smoothed } from '../shapes.ts';
import type { PlateLayers } from './layers.ts';
import { inkedEdges, knockOut, nightOver } from './scenery.ts';
import { limb, person } from './figures.ts';
import { drawShip } from './ships.ts';
import { FIRE, FLAME, flames, smoke } from './fire.ts';
import { building, tower } from './town.ts';

/** The fire's reflection under `x` on black water from `top` down, in level strokes broken by the swell. */
function fireOnWater(context: Ink2D, x: number, top: number, wide: number, deep: number, random: Random): void {
  const lines: Point[][] = [];
  const hot: Point[][] = [];
  for (let y = top; y < top + deep; y += Math.max(2, deep * 0.018) * between(random, 0.7, 1.4)) {
    const fade = 1 - (y - top) / deep;
    const spread = wide * (0.5 + (1 - fade) * 0.8);
    for (let piece = 0; piece < 3; piece++) {
      if (random() > fade + 0.15) continue;
      const from = x + between(random, -1, 1) * spread;
      const long = wide * between(random, 0.08, 0.4) * fade;
      (random() < 0.3 ? hot : lines).push([
        [from, y],
        [from + long, y + between(random, -1, 1)],
      ]);
    }
  }
  strokes(context, lines, Math.max(1, deep * 0.008), { colour: FIRE, alpha: 0.75, mode: 'screen' });
  strokes(context, hot, Math.max(1, deep * 0.006), { colour: FLAME, alpha: 0.85, mode: 'screen' });
}

export function drawBurned(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  const horizon = height * 0.56;
  const quay = height * 0.6;
  const vanish: Point = [width * 0.52, horizon];
  const light: Point = [width * 0.55, height * 0.42];
  paper(context, width, height, random, { age: 0.8 });
  // The night: ink laid over the whole sheet, deepest at the top; the glow of the burning along the horizon.
  wash(
    context,
    [
      [-9, -9],
      [width + 9, -9],
      [width + 9, height + 9],
      [-9, height + 9],
    ],
    [22, 18, 20],
    random,
    { alpha: 0.92, layers: 1, grains: 2, edge: 0 },
  );
  lightPool(context, [width * 0.5, horizon], width * 0.6, FIRE, 0.75, 0.45);
  lightPool(context, [width * 0.62, horizon - height * 0.05], width * 0.3, FLAME, 0.4, 0.5);
  // Smoke rolling up over the whole town, in billows hatched round their curves, lit from below.
  for (let column = 0; column < 7; column++) {
    const x = width * (0.12 + column * 0.13) + between(random, -1, 1) * unit * 0.04;
    smoke(
      context,
      [x, horizon - height * 0.12],
      unit * between(random, 0.08, 0.14),
      height * between(random, 0.35, 0.55),
      width * between(random, 0.08, 0.2),
      random,
    );
  }
  // The far shore's hills beyond the town, black against the glow.
  const hills = ridge([-9, horizon - height * 0.1], [width + 9, horizon - height * 0.06], 30, height * 0.04, seed);
  wash(context, [...hills, [width + 9, horizon], [-9, horizon]], [20, 16, 16], random, {
    alpha: 0.9,
    layers: 1,
    grains: 0,
    edge: 0,
  });
  // The water: black, a few long swells catching the glow.
  wash(
    context,
    [
      [-9, quay],
      [width + 9, quay],
      [width + 9, height + 9],
      [-9, height + 9],
    ],
    [16, 16, 20],
    random,
    { alpha: 0.95, layers: 1, grains: 2, edge: 0 },
  );
  const swells: Point[][] = [];
  for (let swell = 0; swell < 90; swell++) {
    const depth = Math.pow(random(), 1.5);
    const y = quay + depth * (height - quay);
    const x = random() * width;
    const long = unit * between(random, 0.03, 0.12) * (0.4 + depth);
    swells.push([
      [x, y],
      [x + long * 0.5, y - unit * 0.002],
      [x + long, y],
    ]);
  }
  strokes(context, swells, unit * 0.0025, { colour: [90, 40, 24], alpha: 0.6, mode: 'screen' });
  context = layers.middle;
  // The town along the far quay: houses gable on, their sides running back, and towers over them, all burning.
  const fires: Point[] = [];
  for (let house = 0; house < 16; house++) {
    const x = width * (-0.04 + house * 0.068) + between(random, -1, 1) * unit * 0.015;
    const wide = unit * between(random, 0.07, 0.11);
    const side = x + wide / 2 < vanish[0] ? 1 : -1;
    const drawn = building(
      context,
      {
        foot: [x, quay - height * between(random, 0, 0.02)],
        wide,
        tall: wide * between(random, 1.3, 2.4),
        vanish: [vanish[0], vanish[1] - height * 0.02],
        depth: 0.14,
        side,
        build: random() < 0.5 ? 'stone' : 'timber',
        windows: 'burning',
        roof: random() < 0.45 ? 'broken' : 'tile',
        light,
        chimneys: 1,
        wall: [70, 56, 46],
        ink: INK,
      },
      random,
    );
    if (random() < 0.7) fires.push(drawn.ridge[0]);
  }
  for (const [x, wide, tall, roof] of [
    [0.2, 0.07, 0.3, 'cone'],
    [0.45, 0.1, 0.34, 'battlement'],
    [0.56, 0.055, 0.42, 'cone'],
    [0.79, 0.08, 0.28, 'battlement'],
  ] as const) {
    const top = tower(context, [width * x, quay - height * 0.04], unit * wide, height * tall, light, random, {
      roof,
      wall: [58, 46, 40],
      windows: 'burning',
    });
    if (roof === 'battlement') fires.push(top);
  }
  // The fire's light on the town: every face and roof drawn so far warmed toward it, laid only where they stand.
  context.save();
  context.globalCompositeOperation = 'source-atop';
  const warmth = context.createLinearGradient(0, horizon - height * 0.4, 0, quay);
  warmth.addColorStop(0, css([120, 56, 34], 0.25));
  warmth.addColorStop(0.6, css([196, 104, 56], 0.4));
  warmth.addColorStop(1, css([170, 84, 46], 0.45));
  context.fillStyle = warmth;
  context.fillRect(0, horizon - height * 0.4, width, quay - (horizon - height * 0.4));
  context.restore();
  for (const fire of fires) {
    flames(context, fire, unit * between(random, 0.07, 0.14), unit * between(random, 0.12, 0.26), random);
    fireOnWater(context, fire[0], quay + height * 0.01, unit * 0.08, height * 0.3, random);
  }
  // The quay's edge, black, and the ships burning against it.
  const lip: Point[] = [
    [-9, quay - height * 0.01],
    [width + 9, quay - height * 0.012],
    [width + 9, quay + height * 0.025],
    [-9, quay + height * 0.025],
  ];
  wash(context, lip, [24, 18, 16], random, { alpha: 1, layers: 1, grains: 0, edge: 0 });
  strokes(
    context,
    [
      [
        [-9, quay - height * 0.01],
        [width + 9, quay - height * 0.012],
      ],
    ],
    unit * 0.003,
    { colour: FIRE, alpha: 0.7, mode: 'screen' },
  );
  for (const [x, length, facing] of [
    [0.3, 0.42, -1],
    [0.68, 0.5, 1],
  ] as const) {
    const spot: Point = [width * x, quay + height * 0.06];
    const ship = drawShip(
      context,
      {
        at: spot,
        length: unit * length,
        facing,
        masts: 3,
        sails: 'torn',
        ink: INK,
        hull: [30, 22, 18],
        canvas: [150, 92, 60],
        light,
        rise: 1.0,
        unit,
      },
      random,
    );
    // Fire along her deck and climbing her rigging, her sails burning off their yards.
    for (let blaze = 0; blaze < 6; blaze++)
      flames(
        context,
        [spot[0] + between(random, -0.45, 0.45) * unit * length, spot[1] - unit * length * 0.15],
        unit * 0.06,
        unit * between(random, 0.08, 0.2),
        random,
      );
    for (const yard of ship.yards)
      if (random() < 0.5)
        flames(
          context,
          [(yard[0][0] + yard[1][0]) / 2, yard[0][1]],
          Math.abs(yard[1][0] - yard[0][0]) * 0.5,
          unit * 0.06,
          random,
        );
    fireOnWater(context, spot[0], spot[1] + height * 0.01, unit * length * 0.5, height * 0.3, random);
  }
  context = layers.near;
  // The ship's rail the eye looks over: a heavy timber along the foot, its pins, the shrouds rising from its chains
  // at the left to deadeyes, a coil of rope hung on a pin, all black with the glow along their tops.
  const railTop = height * 0.76;
  const rail: Point[] = [
    [-9, railTop + height * 0.02],
    [width * 0.5, railTop],
    [width + 9, railTop + height * 0.03],
    [width + 9, height + 9],
    [-9, height + 9],
  ];
  knockOut(context, rail);
  wash(context, rail, [26, 20, 18], random, { alpha: 1, layers: 1, grains: 3, edge: 0 });
  planks(context, rail, unit * 0.03, 0.01, random, { colour: [70, 50, 36], alpha: 0.5 });
  // The rail's hatching laid before the man and his hand on it, so it stops at them.
  lay(context, rail, random, { angle: 0.3, spacing: unit * 0.006, alpha: 0.4 });
  follow(
    context,
    rowsBetween(
      [
        [-9, railTop + height * 0.02],
        [width * 0.5, railTop],
        [width + 9, railTop + height * 0.03],
      ],
      [
        [-9, height],
        [width + 9, height],
      ],
      14,
    ),
    random,
    { width: unit * 0.002, colour: [60, 44, 34], alpha: 0.5, mode: 'screen' },
  );
  strokes(
    context,
    [
      [
        [-9, railTop + height * 0.02 + 2],
        [width * 0.5, railTop + 2],
        [width + 9, railTop + height * 0.03 + 2],
      ],
    ],
    unit * 0.004,
    { colour: [214, 110, 52], alpha: 0.8, mode: 'screen' },
  );
  for (let pin = 0; pin < 7; pin++) {
    const x = width * (0.3 + pin * 0.07);
    const y = railTop + (x / width < 0.5 ? (0.5 - x / width) * 0.04 : (x / width - 0.5) * 0.06) * height;
    const peg: Point[] = [
      [x - unit * 0.006, y + unit * 0.01],
      [x - unit * 0.004, y - unit * 0.045],
      [x + unit * 0.004, y - unit * 0.045],
      [x + unit * 0.006, y + unit * 0.01],
    ];
    wash(context, peg, [24, 18, 16], random, { alpha: 1, layers: 1, grains: 0, edge: 0 });
    strokes(
      context,
      [
        [
          [x - unit * 0.004, y - unit * 0.044],
          [x - unit * 0.002, y],
        ],
      ],
      unit * 0.002,
      { colour: [200, 100, 50], alpha: 0.6, mode: 'screen' },
    );
  }
  // The shrouds, from the chains under the rail up out of the plate, the deadeyes, the ratlines across.
  const shrouds: Point[][] = [];
  const rungs: Point[][] = [];
  for (let shroud = 0; shroud < 5; shroud++) {
    const low: Point = [width * (0.02 + shroud * 0.035), railTop + height * 0.02];
    const high: Point = [width * (0.13 + shroud * 0.012), -9];
    shrouds.push([low, high]);
    const eye: Point = [low[0] + (high[0] - low[0]) * 0.08, low[1] + (high[1] - low[1]) * 0.08];
    wash(
      context,
      Array.from({ length: 12 }, (_none, step): Point => [
        eye[0] + Math.cos(step * 0.52) * unit * 0.011,
        eye[1] + Math.sin(step * 0.52) * unit * 0.014,
      ]),
      [26, 20, 18],
      random,
      { alpha: 1, layers: 1, grains: 0, edge: 0 },
    );
  }
  for (let rung = 0.14; rung < 1; rung += 0.045) {
    const points = shrouds.map(
      ([low, high]) =>
        [
          (low as Point)[0] + ((high as Point)[0] - (low as Point)[0]) * rung,
          (low as Point)[1] + ((high as Point)[1] - (low as Point)[1]) * rung,
        ] as Point,
    );
    rungs.push(points);
  }
  strokes(context, shrouds, unit * 0.006, { colour: [22, 18, 16], alpha: 1, mode: 'source-over' });
  strokes(context, rungs, unit * 0.0025, { colour: [22, 18, 16], alpha: 0.95, mode: 'source-over' });
  strokes(
    context,
    shrouds.map(([low, high]) => [
      [(low as Point)[0] + 2, (low as Point)[1]],
      [(high as Point)[0] + 2, (high as Point)[1]],
    ]),
    unit * 0.0015,
    { colour: [190, 96, 48], alpha: 0.5, mode: 'screen' },
  );
  // A man at the rail, his back to the eye, watching it burn: his weight on one leg and leaning to the rail, his right
  // hand on it and his left hooked in his belt, black against the fire and its light along the side turned to it.
  const railAt = (x: number) =>
    railTop + (x / width < 0.5 ? (0.5 - x / width) * 0.04 : (x / width - 0.5) * 0.06) * height;
  const watcher = person(
    context,
    {
      foot: [width * 0.74, height * 1.06],
      tall: height * 0.52,
      facing: 'back',
      dress: 'coat',
      light,
      cloth: [26, 20, 18],
      ink: INK,
      hat: true,
      skin: [40, 28, 22],
      lean: 0.16,
      bow: 0.25,
      rim: [236, 128, 56],
      arms: 'belt',
      without: 1,
    },
    random,
  );
  const shoulder = watcher.shoulders[1];
  const grip: Point = [shoulder[0] + unit * 0.06, railAt(shoulder[0] + unit * 0.06) + unit * 0.004];
  const elbow: Point = [shoulder[0] + unit * 0.075, (shoulder[1] + grip[1]) / 2 - unit * 0.01];
  const arm = limb(shoulder, elbow, [grip[0], grip[1] - unit * 0.012], unit * 0.045);
  solid(context, arm, [26, 20, 18]);
  follow(context, [smoothed([shoulder, elbow, grip], 2, true)], random, {
    width: unit * 0.003,
    colour: [12, 8, 8],
    alpha: 0.7,
  });
  rim(context, arm, unit * 0.003, light, [236, 128, 56], 0.6);
  // The hand over the rail's top, its fingers curled down the far side, the knuckles catching the glow.
  const fist = ellipseArc([grip[0], grip[1] - unit * 0.006], unit * 0.016, unit * 0.011, 0, Math.PI * 2, 12);
  solid(context, fist, [34, 24, 20]);
  strokes(
    context,
    [0, 1, 2, 3].map((finger): Point[] => {
      const x = grip[0] - unit * 0.012 + finger * unit * 0.008;
      return [
        [x, grip[1] - unit * 0.012],
        [x + unit * 0.003, grip[1] - unit * 0.004],
        [x + unit * 0.002, grip[1] + unit * 0.004],
      ];
    }),
    unit * 0.004,
    { colour: [30, 22, 18], alpha: 1, mode: 'source-over' },
  );
  strokes(context, [fist.slice(6, 11)], unit * 0.002, { colour: [236, 128, 56], alpha: 0.7, mode: 'screen' });
  // Embers in the air, and ash.
  const embers: Point[][] = [];
  for (let ember = 0; ember < 140; ember++) {
    const [x, y] = [random() * width, random() * height * 0.7];
    const size = unit * between(random, 0.001, 0.004);
    embers.push([
      [x, y],
      [x + size, y - size * 1.5],
    ]);
  }
  strokes(context, embers, unit * 0.003, { colour: FLAME, alpha: 0.85, mode: 'screen' });
  nightOver(layers, width, height, light, width * 0.75, 0.55);
  inkedEdges(context, width, height, random, 0.9);
  spatter(context, width, height, random, 8, darker(INK, 0));
}
