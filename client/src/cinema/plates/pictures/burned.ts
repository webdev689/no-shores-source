// A port burning at night, seen from the sea: its skyline black against the fire, roofs and towers and a spire, the
// fire in a dull red-orange wash low along it, smoke rolling up and leaning in heavy strokes lit from under, embers
// going up, and the fire's light broken across the dark water toward the eye.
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
  type Random,
  spatter,
  trace,
  wash,
  WASH,
} from '../inkKit.ts';
import { paper } from '../inkPaper.ts';
import type { PlateLayers } from './layers.ts';
import { box, mirrored, ridge, smoothed } from '../shapes.ts';
import { inkedEdges } from './scenery.ts';

/** A skyline from `left` to `right` standing on `base`: roofs, gables, towers and one spire, as one outline; and the
 *  points along its top where fire may stand. */
export function skyline(
  left: number,
  right: number,
  base: number,
  tall: number,
  random: Random,
): { outline: Point[]; tops: Point[] } {
  const outline: Point[] = [[left, base]];
  const tops: Point[] = [];
  let x = left;
  const spireAt = between(random, 0.35, 0.65);
  while (x < right) {
    const wide = tall * between(random, 0.25, 0.6);
    const high = tall * between(random, 0.35, 0.7);
    const kind = random();
    const share = (x - left) / (right - left);
    if (Math.abs(share - spireAt) < 0.04) {
      // The spire: a tower and its needle.
      outline.push(
        [x, base - tall * 0.9],
        [x + wide * 0.1, base - tall * 0.9],
        [x + wide * 0.25, base - tall * 1.7],
        [x + wide * 0.4, base - tall * 0.9],
        [x + wide * 0.5, base - tall * 0.9],
      );
      x += wide * 0.5;
    } else if (kind < 0.45) {
      outline.push([x, base - high], [x + wide / 2, base - high - wide * 0.45], [x + wide, base - high]);
      tops.push([x + wide / 2, base - high - wide * 0.3]);
      x += wide;
    } else if (kind < 0.7) {
      // A roof fallen in: its line broken and ragged.
      outline.push(
        [x, base - high],
        [x + wide * 0.3, base - high * 0.8],
        [x + wide * 0.45, base - high * 1.05],
        [x + wide * 0.7, base - high * 0.7],
        [x + wide, base - high * 0.85],
      );
      tops.push([x + wide * 0.5, base - high * 0.8]);
      x += wide;
    } else if (kind < 0.85) {
      const tower = wide * 0.5;
      outline.push(
        [x, base - high * 1.4],
        [x + tower * 0.15, base - high * 1.4],
        [x + tower * 0.15, base - high * 1.48],
        [x + tower * 0.4, base - high * 1.48],
        [x + tower * 0.4, base - high * 1.4],
        [x + tower * 0.65, base - high * 1.4],
        [x + tower * 0.65, base - high * 1.48],
        [x + tower * 0.9, base - high * 1.48],
        [x + tower * 0.9, base - high * 1.4],
        [x + tower, base - high * 1.4],
        [x + tower, base - high * 0.6],
      );
      x += tower;
    } else {
      outline.push([x, base - high * 0.6], [x + wide, base - high * 0.6]);
      tops.push([x + wide / 2, base - high * 0.6]);
      x += wide;
    }
  }
  outline.push([right, base]);
  return { outline, tops };
}

/** A fire's flames at `foot`, `tall` high: tongues of the fire's colours, licking up and torn at their tips. */
function flames(context: Ink2D, foot: Point, tall: number, random: Random): void {
  context.save();
  context.globalCompositeOperation = 'source-over';
  for (const [colour, scale] of [
    [[150, 56, 30] as Colour, 1],
    [WASH.fire, 0.75],
    [[204, 128, 70] as Colour, 0.4],
  ] as const) {
    const tongues = 3 + Math.floor(random() * 3);
    for (let tongue = 0; tongue < tongues; tongue++) {
      const x = foot[0] + between(random, -0.5, 0.5) * tall * 0.6 * scale;
      const high = tall * scale * between(random, 0.6, 1.1);
      const wide = tall * scale * between(random, 0.18, 0.3);
      const lean = between(random, -0.3, 0.1) * high;
      const shape: Point[] = [
        [x - wide, foot[1]],
        [x - wide * 0.7, foot[1] - high * 0.45],
        [x - wide * 0.2 + lean * 0.5, foot[1] - high * 0.7],
        [x + lean, foot[1] - high],
        [x + wide * 0.3 + lean * 0.4, foot[1] - high * 0.6],
        [x + wide * 0.8, foot[1] - high * 0.35],
        [x + wide, foot[1]],
      ];
      context.fillStyle = css(colour, 0.72);
      trace(context, shape, true);
      context.fill();
      context.strokeStyle = css([90, 30, 18], 0.5);
      context.lineWidth = Math.max(1, tall * 0.02);
      context.stroke();
    }
  }
  context.restore();
}

/** Smoke rolling up from `foot` and leaning with the wind: heavy dry strokes one over another, the lowest lit. */
function smoke(context: Ink2D, foot: Point, tall: number, lean: number, random: Random, unit: number): void {
  // The column's body first, a wash widening as it climbs and bends.
  const body: Point[] = [];
  for (let step = 0; step <= 8; step++) {
    const share = step / 8;
    const middle = foot[0] + lean * tall * share * share;
    body.push([middle - tall * (0.04 + Math.sin(share * 2.6) * 0.2), foot[1] - tall * share]);
  }
  for (let step = 8; step >= 0; step--) {
    const share = step / 8;
    const middle = foot[0] + lean * tall * share * share;
    body.push([middle + tall * (0.04 + Math.sin(share * 2.6) * 0.16), foot[1] - tall * share]);
  }
  wash(context, smoothed(body, 2), [60, 40, 34], random, {
    alpha: 0.6,
    grains: 4,
    edge: 0.4,
    fade: [foot, [foot[0] + lean * tall, foot[1] - tall]],
  });
  for (let stroke = 0; stroke < 14; stroke++) {
    const start: Point = [
      foot[0] + between(random, -0.4, 0.4) * tall * 0.15,
      foot[1] - tall * between(random, 0, 0.15),
    ];
    const rise = tall * between(random, 0.6, 1);
    const line: Point[] = Array.from({ length: 7 }, (_none, step): Point => {
      const share = step / 6;
      const curl = Math.sin(share * 4 + stroke * 1.7) * tall * 0.08 * share;
      return [
        start[0] + lean * rise * share * share + curl + (stroke % 2 ? 1 : -1) * tall * 0.06 * share,
        start[1] - rise * share,
      ];
    });
    dryBrush(context, line, unit * between(random, 0.025, 0.06) * (0.6 + stroke / 14), random, {
      colour: stroke < 4 ? [84, 44, 30] : INK,
      alpha: between(random, 0.3, 0.6),
      dryness: 0.6,
      pressure: (along) => Math.sin(Math.PI * Math.min(1, along * 1.2 + 0.1)) * (1 + along * 0.8),
    });
  }
}

export function drawBurned(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  const base = height * 0.58;
  paper(context, width, height, random, { age: 0.5 });
  // The fire's light first, on the paper, low along the town; then the night over everything, thinning toward it.
  wash(context, box(-unit * 0.02, base - height * 0.35, width + unit * 0.04, height * 0.45), WASH.fire, random, {
    alpha: 0.75,
    grains: 5,
    edge: 0,
    fade: [
      [0, base],
      [0, base - height * 0.35],
    ],
  });
  const all = box(-unit * 0.02, -unit * 0.02, width + unit * 0.04, height + unit * 0.04);
  wash(context, all, WASH.night, random, {
    alpha: 0.85,
    grains: 4,
    edge: 0,
    fade: [
      [0, 0],
      [0, base - height * 0.05],
    ],
  });
  wash(context, all, INK, random, {
    alpha: 0.6,
    grains: 0,
    edge: 0,
    layers: 2,
    fade: [
      [0, 0],
      [0, height * 0.3],
    ],
  });
  // The far hills behind the town, a shade darker than the lit smoke.
  const hills = ridge([-10, base - height * 0.16], [width + 10, base - height * 0.12], 16, height * 0.05, seed + 3);
  wash(context, [...hills, [width + 10, base], [-10, base]], WASH.umber, random, { alpha: 0.6, grains: 3 });
  context = layers.middle;
  const town = skyline(-unit * 0.02, width + unit * 0.02, base, height * 0.2, random);
  const fires = town.tops.filter(() => random() < 0.5);
  for (const fire of fires)
    smoke(context, fire, fire[1] * between(random, 0.7, 0.92), between(random, -0.6, -0.2), random, unit);
  for (const fire of fires) glow(context, fire, unit * between(random, 0.12, 0.22), WASH.ember, 0.5);
  inkMass(context, town.outline, unit * 0.006, random);
  // Windows lit from within by the fire, here and there along the town.
  context.save();
  context.globalCompositeOperation = 'source-over';
  for (let window = 0; window < 40; window++) {
    const x = random() * width;
    const y = base - random() * height * 0.1;
    context.fillStyle = css(random() < 0.5 ? WASH.fire : [196, 110, 54], between(random, 0.5, 0.85));
    context.fillRect(x, y, unit * 0.006, unit * 0.01);
  }
  context.restore();
  for (const fire of fires)
    flames(context, [fire[0], fire[1] + unit * 0.02], unit * between(random, 0.05, 0.1), random);
  // The quay's edge under the town, and the water: near black, the fire's light broken across it toward the eye.
  const sea = box(-unit * 0.02, base, width + unit * 0.04, height - base + unit * 0.02);
  wash(context, sea, WASH.night, random, { alpha: 0.9, grains: 4, edge: 0, layers: 1 });
  wash(context, sea, INK, random, { alpha: 0.8, grains: 0, edge: 0, layers: 1 });
  context.save();
  context.globalCompositeOperation = 'source-over';
  for (const fire of fires) {
    for (let y = base + unit * 0.01; y < height; y += unit * between(random, 0.006, 0.014)) {
      const away = (y - base) / (height - base);
      if (random() < away * 0.6) continue;
      const wide = unit * between(random, 0.01, 0.06) * (1 + away * 2);
      const x = fire[0] + between(random, -1, 1) * unit * 0.03 * (1 + away * 3);
      context.fillStyle = css(random() < 0.6 ? WASH.fire : WASH.ember, between(random, 0.35, 0.8) * (1 - away * 0.6));
      context.fillRect(x - wide / 2, y, wide, unit * between(random, 0.002, 0.005));
    }
  }
  context.restore();
  // The town's dark mirrored in the water under it, a shadow its own length.
  wash(context, mirrored(town.outline, base, 0.6), INK, random, { alpha: 0.3, grains: 0, edge: 0 });
  context = layers.near;
  // Embers going up.
  context.save();
  context.globalCompositeOperation = 'source-over';
  for (let ember = 0; ember < 120; ember++) {
    const fire = fires[Math.floor(random() * fires.length)];
    if (!fire) break;
    const [x, y] = [
      fire[0] + between(random, -0.5, 0.3) * unit * 0.3,
      fire[1] - Math.pow(random(), 0.6) * height * 0.4,
    ];
    context.fillStyle = css(WASH.ember, between(random, 0.5, 0.95));
    const size = unit * between(random, 0.0015, 0.004);
    context.fillRect(x, y, size, size);
  }
  context.restore();
  // The gunwale of the boat the town is watched from, across the plate's foot, and an oar laid over it.
  const gunwale: Point[] = [
    [-unit * 0.03, height * 0.9],
    [width * 0.35, height * 0.93],
    [width * 0.7, height * 0.95],
    [width + unit * 0.03, height * 0.92],
    [width + unit * 0.03, height + unit * 0.03],
    [-unit * 0.03, height + unit * 0.03],
  ];
  inkMass(context, smoothed(gunwale, 2), unit * 0.008, random);
  dryBrush(
    context,
    [
      [width * 0.12, height * 1.02],
      [width * 0.42, height * 0.86],
    ],
    unit * 0.016,
    random,
    { dryness: 0.3, pressure: () => 0.9 },
  );
  pen(
    context,
    [
      [width * 0.02, height * 0.902],
      [width * 0.35, height * 0.928],
      [width * 0.7, height * 0.948],
    ],
    unit * 0.004,
    random,
    { colour: WASH.ember, alpha: 0.85, mode: 'screen' },
  );
  inkedEdges(context, width, height, random, 0.9);
  spatter(context, width, height, random, 10);
}
