// The Grey Tithe coming out of the fog: ship after ship, grey canvas on every yard, the far ones no more than shapes
// in the bank, the nearer darker and harder, and the nearest close and huge, her hull black, her sails grey and full,
// the balance stitched on the flag at her main, the lantern on her stern hung dark. Too many to count. Near the eye,
// the bow of the ship they have come for: her bowsprit and its stays, black.
import {
  between,
  type Colour,
  css,
  INK,
  type Ink2D,
  type Point,
  randomOf,
  type Random,
  spatter,
  trace,
  wash,
} from '../inkKit.ts';
import { contour, follow, lay, lightPool, rowsBetween, solid, strokes } from '../inkForm.ts';
import { paper } from '../inkPaper.ts';
import type { PlateLayers } from './layers.ts';
import { hazed } from './coast.ts';
import { inkedEdges, lightOver, nightOver, reflection, water } from './scenery.ts';
import { walker } from './figures.ts';
import { drawShip } from './ships.ts';

const GREY_CANVAS: Colour = [150, 150, 146];
const FOG: Colour = [176, 176, 170];

/** The Tithe's flag flying from `corner` away to `flow` (1 right, -1 left), `wide` by `tall`: grey cloth rippling in
 *  folds, the balance stitched on it in a dark thread, its beam level and its pans hung. */
export function balanceFlag(context: Ink2D, corner: Point, wide: number, tall: number, flow: 1 | -1, random: Random) {
  const [x, y] = corner;
  const wave = (share: number) => Math.sin(share * Math.PI * 2.2 + 0.4) * tall * 0.08;
  const top: Point[] = Array.from({ length: 9 }, (_none, step): Point => [
    x + flow * wide * (step / 8),
    y + wave(step / 8),
  ]);
  const foot: Point[] = Array.from({ length: 9 }, (_none, step): Point => [
    x + flow * wide * (step / 8) * 0.96,
    y + tall + wave(step / 8 + 0.1),
  ]);
  const cloth = [...top, ...[...foot].reverse()];
  context.save();
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = css([150, 150, 144]);
  trace(context, cloth, true);
  context.fill();
  context.restore();
  // Grey canvas, not a white board: weathered darker toward its fly and its foot, the weave hatched across it.
  wash(context, cloth, [70, 70, 68], random, {
    alpha: 0.5,
    layers: 1,
    grains: 3,
    edge: 0,
    fade: [foot[8] as Point, [x, y]],
  });
  lay(context, cloth, random, { angle: 0.15, spacing: Math.max(1.2, wide * 0.025), colour: [60, 60, 58], alpha: 0.3 });
  // Its folds: shade in the troughs of the ripple, running down the cloth.
  follow(
    context,
    Array.from({ length: 7 }, (_none, fold): Point[] => [top[fold + 1] as Point, foot[fold + 1] as Point]),
    random,
    {
      width: Math.max(0.8, wide * 0.04),
      colour: [90, 90, 88],
      alpha: 0.55,
      density: (pointX) => 0.5 + 0.5 * Math.sin(((pointX - x) / (flow * wide)) * Math.PI * 4.4),
    },
  );
  // The balance, stitched: a post, the beam, two pans on their cords, each thread a run of short stitches.
  const spot = (uShare: number, vShare: number): Point => {
    const share = uShare;
    const upper = top[Math.round(share * 8)] as Point;
    const lower = foot[Math.round(share * 8)] as Point;
    return [upper[0] + (lower[0] - upper[0]) * vShare, upper[1] + (lower[1] - upper[1]) * vShare];
  };
  const stitched = (line: Point[]): Point[][] => {
    const runs: Point[][] = [];
    for (let index = 0; index + 1 < line.length; index++) {
      const [from, to] = [line[index] as Point, line[index + 1] as Point];
      for (let share = 0; share < 1; share += 0.2) {
        runs.push([
          [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share],
          [from[0] + (to[0] - from[0]) * (share + 0.13), from[1] + (to[1] - from[1]) * (share + 0.13)],
        ]);
      }
    }
    return runs;
  };
  const thread: Point[][] = [
    ...stitched([spot(0.5, 0.18), spot(0.5, 0.84)]),
    ...stitched([spot(0.22, 0.28), spot(0.78, 0.28)]),
    ...stitched([spot(0.38, 0.84), spot(0.62, 0.84)]),
  ];
  for (const side of [0.24, 0.76]) {
    thread.push(
      ...stitched([spot(side, 0.28), spot(side - 0.1, 0.56)]),
      ...stitched([spot(side, 0.28), spot(side + 0.1, 0.56)]),
    );
    thread.push(
      ...stitched([spot(side - 0.13, 0.56), spot(side, 0.66), spot(side + 0.13, 0.56), spot(side - 0.13, 0.56)]),
    );
  }
  strokes(context, thread, Math.max(0.8, wide * 0.022), { colour: [30, 28, 28], alpha: 0.95 });
  contour(context, cloth, Math.max(0.6, wide * 0.015), [x - wide, y - tall * 3], random);
}

export function drawTithe(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  const horizon = height * 0.5;
  const sun: Point = [width * 0.3, height * 0.2];
  paper(context, width, height, random, { age: 0.6 });
  // A grey sky heavy at the top, the sun a pale disc through the murk behind the fleet.
  wash(
    context,
    [
      [-9, -9],
      [width + 9, -9],
      [width + 9, horizon],
      [-9, horizon],
    ],
    [60, 62, 66],
    random,
    {
      alpha: 0.95,
      layers: 1,
      grains: 2,
      edge: 0,
      fade: [
        [0, 0],
        [0, horizon],
      ],
    },
  );
  lightPool(context, sun, unit * 0.45, [236, 234, 224], 0.7, 0.8);
  water(context, width, height, horizon, [70, 78, 82], random, 0.5);
  // The fog bank lying on the water, and in it the far ships, shapes and then nothing.
  for (let far = 0; far < 22; far++) {
    const depth = random();
    const spot: Point = [width * between(random, -0.05, 1.05), horizon + height * (0.005 + depth * 0.03)];
    drawShip(
      context,
      {
        at: spot,
        length: unit * (0.05 + depth * 0.06),
        facing: -1,
        masts: 3,
        sails: 'set',
        ink: hazed(0.85 - depth * 0.15),
        hull: hazed(0.8 - depth * 0.15),
        canvas: [170, 170, 166],
        unit,
      },
      random,
    );
  }
  wash(
    context,
    [
      [-9, horizon - height * 0.12],
      [width + 9, horizon - height * 0.1],
      [width + 9, horizon + height * 0.06],
      [-9, horizon + height * 0.06],
    ],
    FOG,
    random,
    {
      alpha: 0.75,
      layers: 3,
      grains: 1,
      edge: 0,
      fade: [
        [0, horizon + height * 0.06],
        [0, horizon - height * 0.14],
      ],
    },
  );
  context = layers.middle;
  // The middle ranks, out of the fog: greyer, harder, closer together than any honest fleet sails.
  for (let rank = 0; rank < 9; rank++) {
    const depth = rank / 9;
    const spot: Point = [
      width * (0.08 + rank * 0.1) + between(random, -1, 1) * unit * 0.03,
      horizon + height * (0.03 + depth * 0.07),
    ];
    const length = unit * (0.13 + depth * 0.1);
    const drawn = drawShip(
      context,
      {
        at: spot,
        length,
        facing: -1,
        masts: 3,
        sails: 'set',
        ink: hazed(0.55 - depth * 0.3),
        hull: hazed(0.5 - depth * 0.3),
        canvas: GREY_CANVAS,
        light: sun,
        unit,
      },
      random,
    );
    if (rank % 2 === 0) balanceFlag(context, drawn.top, length * 0.12, length * 0.08, 1, random);
    reflection(context, drawn.hull, spot[1], random, unit, hazed(0.5), 0.35);
    // The fog laid over all drawn so far: the ranks behind take it once for every rank before them, so the farthest
    // are no more than shapes in it and the nearest stand out of it hard.
    context.save();
    context.globalCompositeOperation = 'source-atop';
    context.fillStyle = css(FOG, 0.13);
    context.fillRect(0, 0, width, height);
    context.restore();
  }
  // Fog drifting in front of the far ranks' hulls.
  wash(
    context,
    [
      [-9, horizon + height * 0.02],
      [width + 9, horizon + height * 0.02],
      [width + 9, horizon + height * 0.09],
      [-9, horizon + height * 0.09],
    ],
    FOG,
    random,
    {
      alpha: 0.4,
      layers: 2,
      grains: 0,
      edge: 0,
      fade: [
        [0, horizon + height * 0.09],
        [0, horizon],
      ],
    },
  );
  context = layers.near;
  // The nearest: huge, black-hulled, grey sails full, her flag clear, her lantern hung dark.
  const near: Point = [width * 0.62, height * 0.88];
  const length = unit * 0.72;
  const ship = drawShip(
    context,
    {
      at: near,
      length,
      facing: -1,
      masts: 3,
      sails: 'set',
      ink: INK,
      hull: [24, 22, 22],
      canvas: [96, 96, 94],
      light: sun,
      lantern: 'dark',
      // Her masthead and flag held under the reel's top bar at every framing.
      rise: 0.8,
      unit,
    },
    random,
  );
  balanceFlag(context, [ship.top[0], ship.top[1] + length * 0.01], length * 0.2, length * 0.13, 1, random);
  reflection(context, ship.hull, near[1], random, unit, INK, 0.75);
  // Men along her rail, still, watching.
  for (let man = 0; man < 11; man++) {
    const x = near[0] + (man / 10 - 0.5) * length * 0.95;
    walker(context, [x, near[1] - length * 0.14], length * 0.045, random, [22, 20, 20]);
  }
  // The bow near the eye: a heavy bowsprit out of the lower left corner, the jib furled along it, its stays and the
  // fore-stay rising out of the plate, all black against the fog.
  const root: Point = [-unit * 0.05, height * 1.05];
  const end: Point = [width * 0.3, height * 0.74];
  const thick = unit * 0.035;
  const [alongX, alongY] = [
    (end[0] - root[0]) / Math.hypot(end[0] - root[0], end[1] - root[1]),
    (end[1] - root[1]) / Math.hypot(end[0] - root[0], end[1] - root[1]),
  ];
  const spar: Point[] = [
    [root[0] - alongY * thick, root[1] + alongX * thick],
    [end[0] - alongY * thick * 0.35, end[1] + alongX * thick * 0.35],
    [end[0] + alongY * thick * 0.35, end[1] - alongX * thick * 0.35],
    [root[0] + alongY * thick, root[1] - alongX * thick],
  ];
  solid(context, spar, [16, 14, 14]);
  strokes(
    context,
    [
      [
        [root[0] + alongY * thick * 0.6, root[1] - alongX * thick * 0.6],
        [end[0] + alongY * thick * 0.2, end[1] - alongX * thick * 0.2],
      ],
    ],
    unit * 0.003,
    { colour: [90, 88, 84], alpha: 0.6, mode: 'screen' },
  );
  // The jib furled along it: a lumpy roll of dark canvas lashed at intervals.
  const roll: Point[] = [];
  const under: Point[] = [];
  for (let step = 0; step <= 10; step++) {
    const share = 0.15 + step * 0.07;
    const point: Point = [root[0] + (end[0] - root[0]) * share, root[1] + (end[1] - root[1]) * share];
    const swell = thick * between(random, 0.9, 1.5) * Math.sin((step / 10) * Math.PI + 0.3);
    roll.push([point[0] + alongY * swell * 1.6, point[1] - alongX * swell * 1.6]);
    under.push([point[0] + alongY * thick * 0.4, point[1] - alongX * thick * 0.4]);
  }
  const jib = [...roll, ...[...under].reverse()];
  solid(context, jib, [44, 42, 40]);
  follow(context, rowsBetween(roll, under, 4), random, { width: unit * 0.0025, alpha: 0.8 });
  const lashings: Point[][] = [];
  for (let index = 1; index < roll.length - 1; index += 2) lashings.push([roll[index] as Point, under[index] as Point]);
  strokes(context, lashings, unit * 0.004, { colour: [14, 12, 12], alpha: 1, mode: 'source-over' });
  strokes(
    context,
    [
      [end, [width * 0.12, -9]],
      [
        [end[0] - width * 0.02, end[1] + height * 0.01],
        [width * 0.03, -9],
      ],
      [end, [width * 0.36, height * 0.86]],
    ],
    unit * 0.004,
    { colour: [16, 14, 14], alpha: 1, mode: 'source-over' },
  );
  nightOver(layers, width, height, sun, width * 0.85, 0.7);
  lightOver(layers, sun, unit * 0.3, [236, 234, 224], 0.35);
  inkedEdges(context, width, height, random, 0.8);
  spatter(context, width, height, random, 8);
}
