// Two ports as two panels on one plate, framed in ink: Sunspire in the sands, a ziggurat of five tiers under a golden
// dome and a needle spire, the dunes round it washed gold and hatched on their shadowed sides; and Rimeholt in the
// cold, its sea wall across the harbour and two whalebone tusks rising from the wall's ends to meet over the harbour
// mouth, ice on the water and snow in the air.
import {
  between,
  css,
  darker,
  dryBrush,
  hatch,
  INK,
  type Ink2D,
  inkMass,
  pen,
  PARCHMENT,
  type Point,
  randomOf,
  type Random,
  spatter,
  trace,
  wash,
  WASH,
} from '../inkKit.ts';
import type { PlateLayers } from './layers.ts';
import { paper } from '../inkPaper.ts';
import { box, ridge, smoothed } from '../shapes.ts';
import { knockOut, sky, water } from './scenery.ts';

/** A panel `[left, top, width, height]`. */
type Panel = readonly [number, number, number, number];

/** Draws inside `panel` alone, clipped to it. */
function within(context: Ink2D, panel: Panel, draw: () => void): void {
  context.save();
  trace(context, box(...panel), true);
  context.clip();
  draw();
  context.restore();
}

/** Sunspire in the sands, in `panel`. */
function sunspire(context: Ink2D, panel: Panel, random: Random, unit: number, seed: number): void {
  const [left, top, wide, tall] = panel;
  const horizon = top + tall * 0.62;
  wash(context, box(left - 5, top - 5, wide + 10, tall + 10), WASH.gold, random, {
    alpha: 0.35,
    grains: 4,
    edge: 0,
    fade: [
      [0, horizon],
      [0, top],
    ],
  });
  sky(context, left + wide, horizon, WASH.sepia, random, 0.25);
  // Far dunes, then the city's rise, then near dunes over its foot.
  const far = ridge(
    [left - 10, horizon - tall * 0.05],
    [left + wide + 10, horizon - tall * 0.03],
    10,
    tall * 0.04,
    seed,
  );
  wash(context, [...far, [left + wide + 10, top + tall], [left - 10, top + tall]], WASH.sepia, random, {
    alpha: 0.4,
    grains: 6,
  });
  pen(context, far, unit * 0.0016, random, { alpha: 0.6 });
  const middle = left + wide * 0.5;
  const base = horizon + tall * 0.06;
  // The ziggurat: five tiers, each narrower and in shadow on its right, a stair up its face.
  let tierWide = wide * 0.62;
  let floor = base;
  const step = tall * 0.075;
  for (let tier = 0; tier < 5; tier++) {
    const block = box(middle - tierWide / 2, floor - step, tierWide, step);
    knockOut(context, block);
    wash(context, block, [196, 164, 112], random, { alpha: 0.7, grains: 6, edge: 0.6 });
    hatch(context, box(middle + tierWide * 0.18, floor - step, tierWide * 0.32, step), random, {
      angle: 1.2,
      spacing: unit * 0.004,
      alpha: 0.55,
    });
    pen(context, [...block, block[0] as Point], unit * 0.0024, random);
    for (let door = -2; door <= 2; door++)
      inkMass(
        context,
        box(middle + door * tierWide * 0.17 - unit * 0.004, floor - step * 0.75, unit * 0.008, step * 0.55),
        0,
        random,
      );
    floor -= step;
    tierWide *= 0.78;
  }
  const stair = [
    [middle - wide * 0.035, base],
    [middle - wide * 0.012, floor],
    [middle + wide * 0.012, floor],
    [middle + wide * 0.035, base],
  ] as Point[];
  wash(context, stair, darker([196, 164, 112], 0.3), random, { alpha: 0.6, grains: 2 });
  for (let rung = 0; rung < 20; rung++) {
    const y = base - ((base - floor) * rung) / 20;
    const half = wide * (0.035 - (0.023 * rung) / 20);
    pen(
      context,
      [
        [middle - half, y],
        [middle + half, y],
      ],
      unit * 0.0012,
      random,
      { alpha: 0.6 },
    );
  }
  // The golden dome over the top tier, and the needle spire on it.
  const dome: Point[] = [];
  const radius = tierWide * 0.45;
  for (let arc = 0; arc <= 16; arc++) {
    const angle = Math.PI + (arc / 16) * Math.PI;
    dome.push([middle + Math.cos(angle) * radius, floor + Math.sin(angle) * radius * 1.05]);
  }
  knockOut(context, dome);
  context.save();
  context.fillStyle = css(WASH.gold);
  trace(context, dome, true);
  context.fill();
  context.restore();
  wash(context, dome, darker(WASH.gold, 0.45), random, {
    alpha: 0.75,
    grains: 3,
    edge: 0.8,
    fade: [
      [middle + radius, floor],
      [middle - radius * 0.3, floor - radius],
    ],
  });
  pen(
    context,
    [
      [middle - radius * 0.55, floor - radius * 0.6],
      [middle - radius * 0.2, floor - radius * 0.95],
    ],
    unit * 0.004,
    random,
    { colour: [250, 232, 170], alpha: 0.85 },
  );
  pen(context, [...dome, dome[0] as Point], unit * 0.0026, random);
  dryBrush(
    context,
    [
      [middle, floor - radius * 1.02],
      [middle, floor - radius * 1.02 - tall * 0.13],
    ],
    unit * 0.009,
    random,
    { dryness: 0.1, pressure: (along) => 1 - along * 0.95 },
  );
  // Near dunes, their crests inked and their lee sides hatched.
  for (let dune = 0; dune < 3; dune++) {
    const y = top + tall * (0.74 + dune * 0.09);
    const crest = smoothed(
      ridge([left - 20, y], [left + wide + 20, y + tall * 0.02], 6, tall * 0.05, seed + dune * 7),
      2,
      true,
    );
    const body = [...crest, [left + wide + 20, top + tall + 10], [left - 20, top + tall + 10]] as Point[];
    knockOut(context, body);
    wash(context, body, dune % 2 ? WASH.gold : WASH.sepia, random, { alpha: 0.45 + dune * 0.12, grains: 8 });
    hatch(context, body, random, {
      angle: 0.3,
      spacing: unit * 0.005,
      alpha: 0.35 + dune * 0.12,
      density: (_across, pointY) => Math.max(0, 1 - (pointY - y) / (tall * 0.08)),
    });
    dryBrush(context, crest, unit * 0.005, random, { dryness: 0.45 });
  }
}

/** Rimeholt in the cold, in `panel`. */
function rimeholt(context: Ink2D, panel: Panel, random: Random, unit: number, seed: number): void {
  const [left, top, wide, tall] = panel;
  const waterline = top + tall * 0.66;
  sky(context, left + wide, waterline, WASH.cold, random, 0.5);
  const hills = ridge([left - 10, top + tall * 0.42], [left + wide + 10, top + tall * 0.46], 12, tall * 0.1, seed);
  wash(context, [...hills, [left + wide + 10, waterline], [left - 10, waterline]], WASH.cold, random, {
    alpha: 0.55,
    grains: 4,
  });
  hatch(context, [...hills, [left + wide + 10, waterline], [left - 10, waterline]], random, {
    angle: 1.0,
    spacing: unit * 0.006,
    alpha: 0.35,
  });
  pen(context, hills, unit * 0.002, random);
  // The town under the hills, steep roofs pale with snow.
  for (let roof = 0, x = left + wide * 0.02; roof < 12 && x < left + wide; roof++) {
    const y = waterline - tall * between(random, 0.04, 0.07);
    const span = wide * between(random, 0.05, 0.09);
    x += span * between(random, 1.05, 1.6);
    const gable: Point[] = [
      [x, y],
      [x, y - tall * 0.05],
      [x + span / 2, y - tall * 0.11],
      [x + span, y - tall * 0.05],
      [x + span, y],
    ];
    knockOut(context, gable);
    wash(context, gable, darker(WASH.cold, 0.45), random, { alpha: 0.85, grains: 2 });
    hatch(context, gable.slice(1, 4), random, { angle: 1.1, spacing: unit * 0.004, alpha: 0.6 });
    inkMass(context, box(x + span * 0.4, y - tall * 0.035, span * 0.2, tall * 0.035), 0, random);
    pen(context, [...gable, gable[0] as Point], unit * 0.0018, random);
    // Snow along the roof's slopes.
    pen(context, gable.slice(1, 4), unit * 0.004, random, { colour: [236, 236, 230], alpha: 0.9, mode: 'source-over' });
  }
  water(context, left + wide, top + tall, waterline, WASH.deepSea, random, 0.4);
  // The sea wall across the harbour, and its mouth in the middle.
  const wallTop = waterline + tall * 0.02;
  const mouth = [left + wide * 0.42, left + wide * 0.58] as const;
  for (const [from, to] of [
    [left - 10, mouth[0]],
    [mouth[1], left + wide + 10],
  ] as const) {
    const wall = box(from, wallTop, to - from, tall * 0.06);
    knockOut(context, wall);
    wash(context, wall, [150, 152, 150], random, { alpha: 0.7, grains: 6 });
    hatch(context, wall, random, { angle: 0.1, spacing: unit * 0.005, alpha: 0.5, cross: 1.4 });
    pen(context, [...wall, wall[0] as Point], unit * 0.003, random);
  }
  // The two tusks rising from the wall's ends at the mouth and curving in to meet over it.
  const meet: Point = [left + wide * 0.5, top + tall * 0.12];
  for (const side of [-1, 1]) {
    const foot: Point = [side < 0 ? mouth[0] - wide * 0.02 : mouth[1] + wide * 0.02, wallTop + tall * 0.01];
    const out: Point = [foot[0] + side * wide * 0.12, top + tall * 0.35];
    const spine = smoothed(
      [foot, out, [meet[0] + side * wide * 0.07, top + tall * 0.1], [meet[0] + side * wide * 0.005, meet[1]]],
      3,
      true,
    );
    const thick = (along: number) => wide * 0.035 * (1 - along * 0.85);
    const outer = spine.map(([x, y], index): Point => [x + side * thick(index / (spine.length - 1)), y]);
    const inner = spine.map(([x, y], index): Point => [x - side * thick(index / (spine.length - 1)), y]);
    const tusk = [...outer, ...inner.reverse()];
    knockOut(context, tusk);
    wash(context, tusk, [214, 206, 186], random, { alpha: 0.55, grains: 3, edge: 0.6 });
    hatch(context, outer.concat([...spine].reverse()), random, {
      angle: side < 0 ? 0.6 : -0.6,
      spacing: unit * 0.004,
      alpha: 0.6,
    });
    // Its growth rings, as ivory shows them.
    for (let ring = 2; ring < spine.length - 2; ring += 3) {
      const [a, b] = [outer[ring] as Point, inner[spine.length - 1 - ring] as Point];
      pen(context, [a, b], unit * 0.0012, random, { alpha: 0.5 });
    }
    pen(context, [...tusk, tusk[0] as Point], unit * 0.0028, random);
  }
  // Ice on the water and snow in the air.
  for (let floe = 0; floe < 10; floe++) {
    const [x, y] = [left + random() * wide, waterline + tall * between(random, 0.12, 0.32)];
    const size = unit * between(random, 0.012, 0.03);
    const ice = smoothed(
      [
        [x - size, y],
        [x - size * 0.3, y - size * 0.25],
        [x + size, y - size * 0.1],
        [x + size * 0.6, y + size * 0.2],
      ],
      1,
    );
    knockOut(context, ice);
    wash(context, ice, WASH.cold, random, { alpha: 0.3, grains: 0 });
    pen(context, [...ice, ice[0] as Point], unit * 0.0016, random);
  }
  context.save();
  context.fillStyle = css(PARCHMENT, 0.85);
  for (let flake = 0; flake < 160; flake++) {
    const size = unit * between(random, 0.0015, 0.004);
    context.fillRect(left + random() * wide, top + random() * tall, size, size);
  }
  context.restore();
}

export function drawPorts(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  paper(context, width, height, random, { age: 0.6 });
  const margin = unit * 0.06;
  const gutter = unit * 0.035;
  const panelWide = (width - margin * 2 - gutter) / 2;
  const panels: [Panel, Panel] = [
    [margin, margin, panelWide, height - margin * 2],
    [margin + panelWide + gutter, margin, panelWide, height - margin * 2],
  ];
  context = layers.middle;
  within(context, panels[0], () => sunspire(context, panels[0], random, unit, seed));
  within(context, panels[1], () => rimeholt(context, panels[1], random, unit, seed + 11));
  for (const panel of panels) {
    const frame = box(...panel);
    dryBrush(context, [...frame, frame[0] as Point, frame[1] as Point], unit * 0.009, random, {
      dryness: 0.25,
      pressure: () => 0.9,
      colour: INK,
    });
  }
  context = layers.near;
  spatter(context, width, height, random, 9);
}
