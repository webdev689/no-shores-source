// A sailing ship as the plates draw one, broadside on: its hull planked along its sheer, its wales and gunports, the
// stern's galleries; masts stepped through the deck, each in three pieces with its top and crosstrees; yards across
// them with sails furled on them, set and bellied (shaded in curves down their cloths), torn, or black against a
// light; jibs from the fore to the bowsprit and a spanker aft; shrouds with their ratlines, stays forward, backstays
// aft; a flag at the main, an ensign at the stern, a stern lantern. All of it one ship: every mast stands on its own
// hull and every line runs to a point on it. Drawn in `ink`, so a ship far off is drawn paler, as air lies between,
// and with less in it, as the eye sees less.
import {
  between,
  type Colour,
  css,
  darker,
  INK,
  type Ink2D,
  pen,
  type Point,
  type Random,
  scrape,
  wash,
} from '../inkKit.ts';
import { contour, ellipseArc, follow, lay, lightPool, rowsBetween, strokes } from '../inkForm.ts';
import { smoothed } from '../shapes.ts';
import { furled, headsail, rags, setSail } from './sails.ts';
import { knockOut } from './scenery.ts';

export type SailState = 'furled' | 'set' | 'dark' | 'torn' | 'none';

export interface ShipAsked {
  /** The middle of its waterline, and its length, pixels; which way its bow points, 1 right or -1 left. */
  readonly at: Point;
  readonly length: number;
  readonly facing: 1 | -1;
  readonly masts: 1 | 2 | 3;
  readonly sails: SailState;
  /** The ink it is drawn in, its hull's wash and its sails' canvas. */
  readonly ink?: Colour;
  readonly hull?: Colour;
  readonly canvas?: Colour;
  /** Its flag at the main: a drawer for the cloth, given the point it flies from and its size, or none. */
  readonly flag?: (context: Ink2D, corner: Point, wide: number, tall: number) => void;
  /** How tall its masts stand over its length. */
  readonly rise?: number;
  /** Where the light falls from, so its shadowed side is the dark one. */
  readonly light?: Point;
  /** Its stern lantern: lit, dark (hung but never lit) or none. */
  readonly lantern?: 'lit' | 'dark' | 'none';
  /** How much of the plate's measure it takes, for how much is drawn in it. */
  readonly unit: number;
}

export interface DrawnShip {
  /** The top of its mainmast, its hull's outline, its stern lantern, its bowsprit's end. */
  readonly top: Point;
  readonly hull: Point[];
  readonly lantern: Point;
  readonly sprit: Point;
  /** Every mast's foot and head, and each yard's ends, for what is drawn on it after. */
  readonly yards: [Point, Point][];
}

/** The hull's outline, its sheer (stern to bow along its top) and its waterline under it. */
function hullOf(spot: Point, length: number, facing: 1 | -1) {
  const [x, y] = spot;
  const half = length / 2;
  const along = (share: number) => x + facing * share * half;
  const up = (share: number) => y - share * length;
  // The sheer from the taffrail aft, stepping down from the quarterdeck to the waist, rising again to the forecastle
  // and the head; then the stem curving down from the beak to the forefoot, the keel, and the stern post raked aft
  // up to the counter and the transom.
  const sheer: Point[] = [
    [along(-1.0), up(0.235)],
    [along(-0.9), up(0.23)],
    [along(-0.7), up(0.215)],
    [along(-0.65), up(0.175)],
    [along(-0.2), up(0.15)],
    [along(0.3), up(0.15)],
    [along(0.62), up(0.16)],
    [along(0.67), up(0.19)],
    [along(0.9), up(0.2)],
    [along(0.99), up(0.215)],
  ];
  const below: Point[] = [
    [along(1.12), up(0.2)],
    [along(1.08), up(0.165)],
    [along(1.02), up(0.1)],
    [along(0.94), up(0.035)],
    [along(0.8), up(-0.005)],
    [along(0.6), up(-0.02)],
    [along(-0.6), up(-0.02)],
    [along(-0.84), up(-0.005)],
    [along(-0.94), up(0.05)],
    [along(-1.0), up(0.12)],
    [along(-1.05), up(0.17)],
    [along(-1.06), up(0.235)],
  ];
  const outline = smoothed([...sheer, ...below], 1);
  const waterline: Point[] = sheer.map(([pointX]): Point => [pointX, y]);
  return { outline, sheer: smoothed(sheer, 1, true), waterline, along, up };
}

/** Draws a ship; answers where things on it are. */
export function drawShip(context: Ink2D, asked: ShipAsked, random: Random): DrawnShip {
  const { at: spot, length, facing, masts, sails, ink = INK, rise = 1.05, unit } = asked;
  const { hull: hullWash = [70, 50, 34], canvas = [196, 178, 140], lantern = 'none' } = asked;
  const light = asked.light ?? [spot[0] - length * 2, spot[1] - length * 3];
  const near = length > unit * 0.18;
  const tiny = length < unit * 0.07;
  const { outline, sheer, waterline, along, up } = hullOf(spot, length, facing);
  const deckAt = (share: number) => up(share > 0.62 ? 0.175 : share < -0.62 ? 0.2 : 0.145);
  const places = masts === 1 ? [0.05] : masts === 2 ? [0.32, -0.22] : [0.52, 0.0, -0.5];
  const heights = masts === 3 ? [0.9, 1, 0.74] : masts === 2 ? [0.92, 1] : [1];
  const thin = Math.max(0.45, length * 0.0022);
  const rope: Point[][] = [];
  const yards: [Point, Point][] = [];
  const sprit: Point = [along(1.5), up(0.36)];
  const stemHead: Point = [along(1.04), up(0.19)];
  const heads: Point[] = [];
  let top: Point = spot;
  // The bowsprit and its jib boom, stepped at the stem head and run out and up.
  strokes(context, [[stemHead, sprit]], Math.max(1, length * 0.012), { colour: ink, alpha: 0.95 });
  rope.push([sprit, [along(1.06), up(0.06)]]);
  for (const [index, place] of places.entries()) {
    const scale = heights[index] ?? 1;
    const tall = length * rise * scale;
    const foot: Point = [along(place * 2), deckAt(place * 2)];
    const mast = (share: number): Point => [foot[0], foot[1] - tall * share];
    const head = mast(1);
    heads.push(head);
    if (scale >= 1) top = head;
    // The mast in three pieces, each thinner, the top and the crosstrees where they join.
    for (const [from, to, width] of [
      [0, 0.47, 0.015],
      [0.42, 0.78, 0.011],
      [0.74, 1, 0.007],
    ] as const)
      strokes(context, [[mast(from), mast(to)]], Math.max(0.8, length * width), {
        colour: ink,
        alpha: 0.95,
        cap: 'butt',
      });
    for (const [share, span] of [
      [0.46, 0.06],
      [0.77, 0.035],
    ] as const)
      strokes(
        context,
        [
          [
            [foot[0] - length * span, mast(share)[1]],
            [foot[0] + length * span, mast(share)[1]],
          ],
        ],
        Math.max(0.8, length * 0.008),
        {
          colour: ink,
        },
      );
    // The yards: course, topsail, topgallant, each shorter.
    const levels = [
      [0.36, 0.42],
      [0.64, 0.33],
      [0.88, 0.22],
    ] as const;
    const own: [Point, Point][] = levels.map(([share, span]) => {
      const tilt = between(random, -0.02, 0.02) * length;
      const y = mast(share)[1];
      return [
        [foot[0] - (length * span * scale) / 2, y + tilt],
        [foot[0] + (length * span * scale) / 2, y - tilt],
      ];
    });
    yards.push(...own);
    // The sails: each from its yard to the yard under it, the course to its clews over the deck.
    if (sails === 'set' || sails === 'dark' || sails === 'torn')
      for (const [level, yard] of own.entries()) {
        const below = own[level - 1];
        const inset = length * 0.01;
        const sailHead: [Point, Point] = [
          [yard[0][0] + inset, yard[0][1] + length * 0.006],
          [yard[1][0] - inset, yard[1][1] + length * 0.006],
        ];
        const sailFoot: [Point, Point] = below
          ? [
              [below[0][0] + inset, below[0][1] - length * 0.004],
              [below[1][0] - inset, below[1][1] - length * 0.004],
            ]
          : [
              [yard[0][0] - length * 0.02, foot[1] - tall * 0.08],
              [yard[1][0] + length * 0.02, foot[1] - tall * 0.08],
            ];
        if (sails === 'torn') rags(context, sailHead, (sailFoot[0][1] - sailHead[0][1]) * 0.9, ink, random);
        else if (!tiny) setSail(context, sailHead, sailFoot, sails, canvas, ink, light, random);
        else {
          const box: Point[] = [sailHead[0], sailHead[1], sailFoot[1], sailFoot[0]];
          knockOut(context, box);
          wash(context, box, sails === 'dark' ? ink : canvas, random, { alpha: 0.85, layers: 1, grains: 0, edge: 0.5 });
        }
      }
    for (const yard of own) {
      strokes(context, [yard], Math.max(0.8, length * 0.007), { colour: ink, alpha: 0.95 });
      if (sails === 'furled')
        furled(context, yard, Math.max(1.2, length * 0.018 * scale), darker(canvas, 0.4), ink, random);
      // The lifts, from the yard's ends up to the mast.
      if (!tiny) for (const end of yard) rope.push([end, [foot[0], yard[0][1] - length * 0.06]]);
    }
    // The shrouds, in a fan from the top down to the chains on the hull's side, and from the topmast to the top.
    if (!tiny) {
      const chains = deckAt(place * 2) + length * 0.035;
      for (let shroud = 0; shroud < (near ? 5 : 3); shroud++) {
        const spread = (shroud - (near ? 2 : 1)) * length * 0.022 - facing * length * 0.03;
        const low: Point = [foot[0] + spread, chains];
        const high = mast(0.46);
        rope.push([high, low]);
        rope.push([mast(0.77), [foot[0] + spread * 0.4, high[1]]]);
        if (near && shroud > 0) {
          const before: Point = [foot[0] + spread - length * 0.022, chains];
          for (let rung = 0.08; rung < 0.95; rung += 0.06) {
            const point = (end: Point): Point => [
              end[0] + (high[0] - end[0]) * rung,
              end[1] + (high[1] - end[1]) * rung,
            ];
            rope.push([point(before), point(low)]);
          }
        }
      }
    }
  }
  // Stays forward: each head to the foot of the mast before it, the fore's to the bowsprit; backstays aft.
  for (const [index, head] of heads.entries()) {
    const ahead = heads[index - 1];
    rope.push([head, ahead ? [ahead[0], deckAt(places[index - 1] ?? 0) - length * 0.05] : sprit]);
    if (!tiny) rope.push([head, [along(-0.98), up(0.24)]]);
  }
  // The jibs, from the fore-topmast to the bowsprit, and the spanker on the mizzen's gaff.
  const fore = heads[0];
  if (fore && !tiny && sails === 'set')
    for (const [high, low] of [[0.62, 0.8]] as const) {
      const peak: Point = [fore[0] + facing * length * 0.01, fore[1] + (deckAt(0.5) - fore[1]) * (1 - high)];
      const tack: Point = [stemHead[0] + (sprit[0] - stemHead[0]) * low, stemHead[1] + (sprit[1] - stemHead[1]) * low];
      const clew: Point = [fore[0] + facing * length * 0.1, deckAt(0.6) - length * 0.05];
      headsail(context, [tack, peak, clew], asked.canvas ?? canvas, ink, random);
    }
  const mizzen = heads.at(-1);
  if (mizzen && masts > 1 && !tiny && sails === 'set') {
    const footY = deckAt(-1) - length * 0.04;
    const throat: Point = [mizzen[0], footY - length * rise * 0.3];
    const peak: Point = [mizzen[0] - facing * length * 0.16, throat[1] - length * 0.07];
    const clew: Point = [mizzen[0] - facing * length * 0.2, footY];
    // The spanker: its luff on the mast, its head on the gaff, its leech down to the boom's end.
    const spanker: Point[] = [[mizzen[0], footY], throat, peak, clew];
    knockOut(context, spanker);
    wash(context, spanker, canvas, random, { alpha: 0.8, layers: 1, grains: 2, edge: 0.5 });
    wash(context, spanker, darker(canvas, 0.55), random, {
      alpha: 0.7,
      layers: 1,
      grains: 0,
      edge: 0,
      fade: [clew, throat],
    });
    follow(context, rowsBetween([throat, [mizzen[0], footY]], [peak, clew], 6), random, {
      width: Math.max(0.4, length * 0.0025),
      colour: ink,
      alpha: 0.5,
      density: () => 0.6,
    });
    contour(context, spanker, Math.max(0.6, length * 0.004), light, random, { colour: ink });
    strokes(
      context,
      [
        [throat, peak],
        [[mizzen[0], footY], clew],
      ],
      Math.max(0.7, length * 0.006),
      { colour: ink },
    );
  }
  strokes(context, rope, thin, { colour: ink, alpha: 0.75 });
  // The hull: knocked out of what lies behind, washed dark, planked along its sheer.
  knockOut(context, outline);
  wash(context, outline, hullWash, random, { alpha: 1, layers: 1, grains: tiny ? 0 : 3, edge: 0.4 });
  if (!tiny) {
    const strakes = rowsBetween(sheer, waterline, Math.max(6, Math.round(length / Math.max(4, length * 0.018))));
    const lowSide = (_atX: number, y: number) =>
      Math.min(1, 0.45 + ((y - (spot[1] - length * 0.2)) / (length * 0.2)) * 0.6);
    follow(context, strakes, random, {
      width: Math.max(0.5, length * 0.0028),
      colour: ink,
      alpha: 0.8,
      density: lowSide,
    });
    lay(context, outline, random, {
      angle: facing > 0 ? 2.5 : 0.65,
      spacing: Math.max(2, length * 0.009),
      colour: ink,
      alpha: 0.55,
      density: (_atX, y) => Math.max(0, (y - (spot[1] - length * 0.1)) / (length * 0.1)),
    });
    // The wales, two heavy bands along her, the light along their upper lips.
    for (const band of [0.42, 0.68]) {
      const wale = rowsBetween(sheer, waterline, 1, 24).map((row) =>
        row.map(([x, y]): Point => [x, y + (spot[1] - y) * (band - 0.5) * 2]),
      )[0];
      if (!wale) continue;
      strokes(context, [wale], Math.max(1, length * 0.012), { colour: ink, alpha: 0.9 });
      if (near)
        scrape(
          context,
          wale.map(([x, y]): Point => [x, y - length * 0.007]),
          Math.max(0.5, length * 0.002),
          random,
          [150, 120, 84],
        );
    }
    if (near) {
      // The gunports, each a dark square under its lid; the stern's gallery of windows.
      const ports: Point[][] = [];
      for (let share = -0.52; share < 0.55; share += 0.11) {
        const x = along(share);
        const y = up(0.075);
        const size = length * 0.018;
        ports.push([
          [x - size / 2, y],
          [x + size / 2, y],
          [x + size / 2, y + size],
          [x - size / 2, y + size],
          [x - size / 2, y],
        ]);
      }
      strokes(context, ports, Math.max(1, length * 0.006), { colour: [12, 8, 6], alpha: 0.95, cap: 'butt' });
      const panes: Point[][] = [];
      for (let row = 0; row < 2; row++)
        for (let pane = 0; pane < 3; pane++) {
          const [x, y] = [along(-0.93 + pane * 0.05), up(0.205 - row * 0.04)];
          panes.push([
            [x, y],
            [x, y + length * 0.022],
          ]);
        }
      strokes(context, panes, Math.max(1, length * 0.012), {
        colour: lantern === 'lit' ? [214, 150, 70] : [150, 128, 96],
        alpha: 0.85,
        mode: 'source-over',
        cap: 'butt',
      });
      strokes(
        context,
        [
          [
            [along(-0.98), up(0.25)],
            [along(-0.6), up(0.225)],
          ],
        ],
        Math.max(0.6, length * 0.004),
        { colour: ink },
      );
    }
    // The rail, its top catching the light.
    scrape(
      context,
      sheer.map(([x, y]): Point => [x, y + length * 0.006]),
      Math.max(0.5, length * 0.0025),
      random,
      [170, 146, 108],
    );
  }
  contour(context, outline, Math.max(0.8, length * 0.007), light, random, { colour: ink });
  if (near) {
    // The cap rail along her sheer, the channels at each mast with their deadeyes and the chain plates down from
    // them, the head rails sweeping from the beak, the quarter gallery bulging at her stern.
    strokes(context, [sheer], Math.max(1, length * 0.008), { colour: ink, alpha: 0.95 });
    const fittings: Point[][] = [];
    const eyes: Point[][] = [];
    for (const place of places) {
      const middleX = along(place * 2);
      const level = deckAt(place * 2) + length * 0.035;
      fittings.push([
        [middleX - facing * length * 0.09, level],
        [middleX + facing * length * 0.05, level],
      ]);
      for (let eye = 0; eye < 4; eye++) {
        const eyeX = middleX - facing * length * (0.07 - eye * 0.035);
        eyes.push(ellipseArc([eyeX, level - length * 0.008], length * 0.006, length * 0.005, 0, Math.PI * 2, 8));
        fittings.push([
          [eyeX, level],
          [eyeX - facing * length * 0.01, level + length * 0.05],
        ]);
      }
    }
    strokes(context, fittings, Math.max(0.8, length * 0.005), { colour: ink, alpha: 0.95 });
    strokes(context, eyes, Math.max(0.5, length * 0.002), { colour: [150, 120, 84], alpha: 0.8, mode: 'screen' });
    const head: Point[][] = [
      [
        [along(1.1), up(0.195)],
        [along(1.0), up(0.17)],
        [along(0.9), up(0.19)],
      ],
      [
        [along(1.08), up(0.17)],
        [along(0.98), up(0.13)],
        [along(0.88), up(0.15)],
      ],
    ];
    strokes(context, head, Math.max(0.8, length * 0.005), { colour: [150, 120, 84], alpha: 0.7, mode: 'screen' });
    const gallery: Point[] = [
      [along(-0.96), up(0.23)],
      [along(-0.84), up(0.225)],
      [along(-0.82), up(0.17)],
      [along(-0.88), up(0.12)],
      [along(-0.98), up(0.13)],
    ];
    strokes(context, [gallery], Math.max(0.8, length * 0.006), { colour: ink, alpha: 0.95 });
    strokes(
      context,
      [0.19, 0.155].map((level): Point[] => [
        [along(-0.95), up(level)],
        [along(-0.86), up(level)],
      ]),
      Math.max(1, length * 0.01),
      { colour: lantern === 'lit' ? [214, 150, 70] : [120, 104, 84], alpha: 0.8, mode: 'source-over', cap: 'butt' },
    );
  }
  // The ensign at the stern, the flag at the main.
  const staff: Point = [along(-1.06), up(0.34)];
  strokes(context, [[[along(-1.0), up(0.24)], staff]], Math.max(0.6, length * 0.004), { colour: ink });
  if (!tiny) {
    const flow = -facing * length * 0.09;
    pen(
      context,
      [staff, [staff[0] + flow * 0.5, staff[1] + length * 0.01], [staff[0] + flow, staff[1] + length * 0.005]],
      Math.max(0.8, length * 0.012),
      random,
      { colour: ink, alpha: 0.8 },
    );
  }
  if (asked.flag) asked.flag(context, [top[0], top[1] - length * 0.004], length * 0.17, length * 0.11);
  const lanternAt: Point = [along(-1.03), up(0.29)];
  if (lantern !== 'none' && !tiny) {
    const size = length * 0.014;
    const cage: Point[][] = [
      [
        [lanternAt[0], lanternAt[1] - size],
        [lanternAt[0] - size * 0.6, lanternAt[1]],
        [lanternAt[0], lanternAt[1] + size],
        [lanternAt[0] + size * 0.6, lanternAt[1]],
        [lanternAt[0], lanternAt[1] - size],
      ],
    ];
    context.save();
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = css(lantern === 'lit' ? [236, 188, 110] : [40, 36, 32], 0.95);
    context.fillRect(lanternAt[0] - size * 0.4, lanternAt[1] - size * 0.6, size * 0.8, size * 1.2);
    context.restore();
    strokes(context, cage, Math.max(0.6, size * 0.2), { colour: ink, alpha: 0.95 });
    if (lantern === 'lit') lightPool(context, lanternAt, length * 0.12, [236, 170, 90], 0.5);
  }
  return { top, hull: outline, lantern: lanternAt, sprit, yards };
}
