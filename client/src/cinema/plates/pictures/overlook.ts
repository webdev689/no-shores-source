// Overlook at night, from the water: the headland black against a sky washed deep, the citadel on it a round tower
// on a stepped base, the lighthouse's fire burning at its top and its light laid across the water toward the eye in a
// broken road, and one ship's silhouette coming in along it.
import {
  between,
  type Colour,
  css,
  dryBrush,
  glow,
  INK,
  type Ink2D,
  inkMass,
  pen,
  type Point,
  randomOf,
  spatter,
  trace,
  wash,
  WASH,
} from '../inkKit.ts';
import type { PlateLayers } from './layers.ts';
import { paper } from '../inkPaper.ts';
import { box, ridge, smoothed } from '../shapes.ts';
import { inkedEdges, knockOut } from './scenery.ts';
import { drawShip } from './ships.ts';

const FIRE_LIGHT: Colour = [232, 170, 92];

export function drawOverlook(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  const horizon = height * 0.64;
  paper(context, width, height, random, { age: 0.5 });
  const towerX = width * 0.62;
  const fire: Point = [towerX, height * 0.13];
  // The night: deep blue-grey, lighter round the fire.
  const all = box(-unit * 0.02, -unit * 0.02, width + unit * 0.04, height + unit * 0.04);
  wash(context, all, WASH.night, random, { alpha: 0.9, grains: 4, edge: 0, layers: 2 });
  wash(context, all, INK, random, {
    alpha: 0.55,
    grains: 0,
    edge: 0,
    layers: 1,
    fade: [
      [0, 0],
      [0, horizon],
    ],
  });
  // Clouds lit from under by the fire, in long strokes.
  for (let cloud = 0; cloud < 9; cloud++) {
    const y = between(random, 0.05, 0.45) * height;
    const x = between(random, -0.2, 0.9) * width;
    dryBrush(
      context,
      [
        [x, y],
        [x + width * between(random, 0.15, 0.35), y + between(random, -1, 1) * unit * 0.02],
      ],
      unit * between(random, 0.02, 0.05),
      random,
      {
        colour: [70, 72, 84],
        alpha: 0.45,
        dryness: 0.7,
      },
    );
  }
  glow(context, fire, unit * 0.55, FIRE_LIGHT, 0.35);
  glow(context, fire, unit * 0.18, FIRE_LIGHT, 0.6);
  context = layers.middle;
  // The headland: rising from the left to the tower's rock, falling off steeply to the right.
  const land = smoothed(
    [
      [-unit * 0.03, horizon - height * 0.05],
      [width * 0.2, horizon - height * 0.09],
      [width * 0.4, horizon - height * 0.16],
      [towerX - width * 0.14, height * 0.42],
      [towerX + width * 0.12, height * 0.43],
      [towerX + width * 0.2, horizon - height * 0.06],
      [width * 0.9, horizon + height * 0.005],
      [width * 0.9, horizon + height * 0.03],
      [-unit * 0.03, horizon + height * 0.03],
    ],
    1,
  );
  inkMass(context, land, unit * 0.007, random);
  // The fire's light along the headland's crest and down its rock, laid as light over the ink.
  const crest = land.filter(([x, y]) => y < horizon - height * 0.02 && x > width * 0.1);
  pen(context, crest, unit * 0.003, random, { colour: FIRE_LIGHT, alpha: 0.35, mode: 'screen' });
  // Ledges of rock catching the light, level and broken.
  for (let ledge = 0; ledge < 30; ledge++) {
    const x = towerX + between(random, -0.22, 0.2) * width;
    const y = between(random, 0.47, 0.62) * height;
    const long = unit * between(random, 0.02, 0.07);
    pen(
      context,
      [
        [x, y],
        [x + long, y + long * 0.15],
      ],
      unit * 0.0018,
      random,
      { colour: [110, 82, 58], alpha: 0.3, mode: 'screen' },
    );
  }
  // The stepped base, three broad drums, and the round tower on it, all lit on their fire side.
  const baseFoot = height * 0.44;
  let drumWide = width * 0.2;
  let drumFoot = baseFoot;
  for (let drum = 0; drum < 3; drum++) {
    const tall = height * 0.045;
    const outline = box(towerX - drumWide / 2, drumFoot - tall, drumWide, tall);
    inkMass(context, outline, unit * 0.005, random);
    pen(
      context,
      [
        [towerX - drumWide / 2, drumFoot - tall],
        [towerX + drumWide / 2, drumFoot - tall],
      ],
      unit * 0.003,
      random,
      { colour: [150, 110, 70], alpha: 0.6, mode: 'screen' },
    );
    for (let window = 0; window < 6; window++) {
      if (random() < 0.5) continue;
      context.save();
      context.globalCompositeOperation = 'source-over';
      context.fillStyle = css(FIRE_LIGHT, 0.75);
      context.fillRect(
        towerX - drumWide * 0.4 + window * drumWide * 0.16,
        drumFoot - tall * 0.65,
        unit * 0.005,
        unit * 0.009,
      );
      context.restore();
    }
    drumFoot -= tall;
    drumWide *= 0.74;
  }
  const towerWide = drumWide * 0.75;
  const towerTop = fire[1] + height * 0.04;
  const tower = box(towerX - towerWide / 2, towerTop, towerWide, drumFoot - towerTop);
  inkMass(context, tower, unit * 0.005, random);
  // The round tower's turn shown by the fire's light down one side and curved bands of stone, laid as light.
  for (let streak = 0; streak < 14; streak++) {
    const x = towerX - towerWide * (0.42 - streak * 0.012);
    pen(
      context,
      [
        [x, towerTop + unit * 0.01],
        [x, drumFoot - unit * 0.01],
      ],
      unit * 0.0022,
      random,
      { colour: [150, 110, 72], alpha: 0.35 - streak * 0.02, mode: 'screen' },
    );
  }
  for (let band = towerTop + height * 0.04; band < drumFoot; band += height * 0.05)
    pen(
      context,
      smoothed(
        [
          [towerX - towerWide / 2, band],
          [towerX, band + unit * 0.01],
          [towerX + towerWide / 2, band],
        ],
        2,
        true,
      ),
      unit * 0.0018,
      random,
      { colour: [110, 84, 60], alpha: 0.5, mode: 'screen' },
    );
  context.save();
  context.fillStyle = css(FIRE_LIGHT, 0.7);
  for (let slit = 0; slit < 3; slit++)
    context.fillRect(
      towerX - unit * 0.003,
      towerTop + (drumFoot - towerTop) * (0.25 + slit * 0.25),
      unit * 0.006,
      unit * 0.014,
    );
  context.restore();
  // The lantern room at its top: a gallery, the fire within, a cap over.
  const gallery = box(towerX - towerWide * 0.7, towerTop - unit * 0.012, towerWide * 1.4, unit * 0.012);
  inkMass(context, gallery, unit * 0.003, random);
  const room = box(towerX - towerWide * 0.42, towerTop - height * 0.07, towerWide * 0.84, height * 0.07 - unit * 0.012);
  knockOut(context, room);
  context.save();
  context.fillStyle = css(FIRE_LIGHT);
  trace(context, room, true);
  context.fill();
  context.restore();
  wash(context, room, WASH.fire, random, {
    alpha: 0.6,
    grains: 2,
    edge: 0.6,
    fade: [
      [towerX, room[2]?.[1] ?? 0],
      [towerX, towerTop - height * 0.07],
    ],
  });
  for (let bar = 0; bar <= 4; bar++) {
    const x = towerX - towerWide * 0.42 + (bar * towerWide * 0.84) / 4;
    pen(
      context,
      [
        [x, towerTop - height * 0.07],
        [x, towerTop - unit * 0.012],
      ],
      unit * 0.003,
      random,
    );
  }
  const cap: Point[] = [
    [towerX - towerWide * 0.55, towerTop - height * 0.07],
    [towerX, towerTop - height * 0.12],
    [towerX + towerWide * 0.55, towerTop - height * 0.07],
  ];
  inkMass(context, cap, unit * 0.004, random);
  // The water, near black, and the light laid across it: a road of broken strokes widening toward the eye.
  const sea = box(-unit * 0.02, horizon + height * 0.02, width + unit * 0.04, height - horizon);
  wash(context, sea, INK, random, { alpha: 0.75, grains: 3, edge: 0, layers: 1 });
  for (let row = 0; row < 120; row++) {
    const away = Math.pow(row / 120, 1.4);
    const y = horizon + height * 0.03 + away * (height - horizon);
    const spread = unit * (0.02 + away * 0.3);
    for (let stroke = 0; stroke < 2 + away * 4; stroke++) {
      const x = towerX + between(random, -1, 1) * spread;
      const long = unit * between(random, 0.01, 0.05) * (0.5 + away);
      pen(
        context,
        [
          [x, y],
          [x + long, y],
        ],
        unit * (0.0015 + away * 0.003),
        random,
        {
          colour: random() < 0.7 ? FIRE_LIGHT : WASH.ember,
          alpha: (1 - away * 0.5) * between(random, 0.5, 0.9),
          tremble: unit * 0.001,
          mode: 'screen',
        },
      );
    }
  }
  context = layers.near;
  // One ship coming in along the light, a silhouette.
  drawShip(
    context,
    { at: [towerX + width * 0.01, horizon + height * 0.2], length: unit * 0.3, facing: 1, masts: 2, sails: 'dark' },
    random,
    unit,
  );
  // Rocks at the plate's foot, the nearest things to the eye, black against the lit water.
  for (const [from, to] of [
    [-unit * 0.03, width * 0.2],
    [width * 0.84, width + unit * 0.03],
  ] as const) {
    const rocks = ridge([from, height * 0.93], [to, height * 0.97], 6, height * 0.05, seed + Math.round(from));
    inkMass(context, [...rocks, [to, height + unit * 0.03], [from, height + unit * 0.03]], unit * 0.006, random);
    pen(context, rocks, unit * 0.0025, random, { colour: [120, 90, 64], alpha: 0.35, mode: 'screen' });
  }
  inkedEdges(context, width, height, random, 0.9);
  spatter(context, width, height, random, 7);
}
