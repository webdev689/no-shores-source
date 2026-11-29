// A sailing ship as the plates draw one: its hull a heavy mass of ink, masts tapering up from it, yards across them
// with their sails furled on them or set and bellied, the standing rigging run down to bow and stern, a flag at the
// main. Drawn in `ink`, so a ship far off is drawn in a paler ink, as air lies between.
import {
  between,
  type Colour,
  css,
  dryBrush,
  hatch,
  INK,
  type Ink2D,
  inkMass,
  pen,
  type Point,
  type Random,
  wash,
} from '../inkKit.ts';
import { smoothed } from '../shapes.ts';
import { knockOut } from './scenery.ts';

export interface ShipAsked {
  /** The middle of its waterline, and its length, pixels; which way its bow points, 1 right or -1 left. */
  readonly at: Point;
  readonly length: number;
  readonly facing: 1 | -1;
  readonly masts: 1 | 2 | 3;
  /** Its sails furled on the yards, set and drawing, set but seen black against a light, or none. */
  readonly sails: 'furled' | 'set' | 'dark' | 'none';
  /** The colour of the ink it is drawn in, and of its sails' wash. */
  readonly ink?: Colour;
  readonly canvas?: Colour;
  /** Its flag at the main: a drawer for the cloth, given its corner and size, or none. */
  readonly flag?: (context: Ink2D, corner: Point, wide: number, tall: number) => void;
  /** How tall its masts stand over its length. */
  readonly rise?: number;
}

/** The hull: a sheer rising to a high stern castle and a lower forecastle, the bow drawn out to a stem, the keel
 *  under the water's line. */
function hullOf(waterline: Point, length: number, facing: 1 | -1): Point[] {
  const [x, y] = waterline;
  const half = length / 2;
  const deep = length * 0.1;
  const along = (share: number) => x + facing * share * half;
  return smoothed(
    [
      [along(-1.0), y - deep * 2.2],
      [along(-0.6), y - deep * 2.1],
      [along(-0.56), y - deep * 1.5],
      [along(0.45), y - deep * 1.32],
      [along(0.74), y - deep * 1.62],
      [along(1.04), y - deep * 1.9],
      [along(0.92), y - deep * 0.9],
      [along(0.72), y + deep * 0.05],
      [along(-0.72), y + deep * 0.1],
      [along(-0.96), y - deep * 0.7],
    ],
    1,
  );
}

/** A sail furled on its yard: a lumpy roll of canvas from one end to the other. */
function furled(context: Ink2D, from: Point, to: Point, thick: number, canvas: Colour, ink: Colour, random: Random) {
  const bunches = 5 + Math.floor(random() * 3);
  const top: Point[] = [];
  const bottom: Point[] = [];
  for (let bunch = 0; bunch <= bunches; bunch++) {
    const share = bunch / bunches;
    const x = from[0] + (to[0] - from[0]) * share;
    const y = from[1] + (to[1] - from[1]) * share;
    const swell = thick * (0.7 + 0.7 * Math.sin(share * Math.PI)) * between(random, 0.7, 1.25);
    top.push([x, y - swell * 0.3]);
    bottom.push([x + between(random, -0.3, 0.3) * thick, y + swell]);
  }
  const roll = [...top, ...[...bottom].reverse()];
  knockOut(context, roll);
  wash(context, roll, canvas, random, { alpha: 0.9, layers: 2, grains: 4, edge: 0.7 });
  // Its underside in shadow, and the gaskets binding it, as ink across the roll.
  hatch(context, [...top.map(([x, y]): Point => [x, y + thick * 0.45]), ...[...bottom].reverse()], random, {
    angle: 1.3,
    spacing: Math.max(1.5, thick * 0.35),
    colour: ink,
    alpha: 0.6,
  });
  pen(context, [...roll, roll[0] as Point], Math.max(0.8, thick * 0.25), random, { colour: ink, alpha: 0.9 });
}

/** A sail set and bellied from its yard to the yard under it, its leech in shadow. */
function setSail(
  context: Ink2D,
  top: [Point, Point],
  foot: [Point, Point],
  belly: number,
  canvas: Colour | null,
  ink: Colour,
  random: Random,
  unit: number,
) {
  const curve = (from: Point, to: Point, bulge: number): Point[] =>
    Array.from({ length: 9 }, (_none, step): Point => {
      const share = step / 8;
      return [
        from[0] + (to[0] - from[0]) * share + Math.sin(share * Math.PI) * bulge,
        from[1] + (to[1] - from[1]) * share,
      ];
    });
  const shape = [...curve(top[0], foot[0], -belly * 0.4), ...curve(foot[1], top[1], belly)];
  // A sail seen against the light is the ink's alone.
  if (!canvas) return inkMass(context, shape, Math.max(1, unit * 0.002), random, ink);
  knockOut(context, shape);
  wash(context, shape, canvas, random, { alpha: 0.85, grains: 5, edge: 0.7 });
  // The cloths it is sewn from: seams running down it, following its belly.
  for (let seam = 1; seam < 6; seam++) {
    const share = seam / 6;
    const from: Point = [top[0][0] + (top[1][0] - top[0][0]) * share, top[0][1] + (top[1][1] - top[0][1]) * share];
    const to: Point = [foot[0][0] + (foot[1][0] - foot[0][0]) * share, foot[0][1] + (foot[1][1] - foot[0][1]) * share];
    const bulge = belly * Math.sin(share * Math.PI) * 0.8;
    pen(
      context,
      [from, [(from[0] + to[0]) / 2 + bulge, (from[1] + to[1]) / 2], to],
      Math.max(0.5, unit * 0.0008),
      random,
      {
        colour: ink,
        alpha: 0.3,
      },
    );
  }
  // The leech in shadow: a crescent along the bellied side.
  const shadow = [...curve(top[1], foot[1], belly), ...curve(foot[1], top[1], belly * 0.25)];
  hatch(context, shadow, random, { angle: 1.35, spacing: Math.max(2, unit * 0.004), colour: ink, alpha: 0.5 });
  pen(context, [...shape, shape[0] as Point], Math.max(0.8, unit * 0.0016), random, { colour: ink, alpha: 0.85 });
}

/** Draws a ship; answers the top of its mainmast, where a flag or a light would be. */
export function drawShip(context: Ink2D, asked: ShipAsked, random: Random, unit: number): Point {
  const { at: waterline, length, facing, masts, sails, ink = INK, canvas = [158, 136, 100], rise = 1.05 } = asked;
  const hull = hullOf(waterline, length, facing);
  const deep = length * 0.1;
  const deck = waterline[1] - deep * 1.4;
  const places = masts === 1 ? [0.05] : masts === 2 ? [-0.25, 0.25] : [-0.45, 0.02, 0.42];
  const heights = masts === 3 ? [0.78, 1, 0.82] : masts === 2 ? [0.85, 1] : [1];
  let mainTop: Point = waterline;
  const bowTip: Point = [waterline[0] + facing * length * 0.54, deck - deep * 0.5];
  const sprit: Point = [waterline[0] + facing * length * 0.82, deck - length * 0.2];
  pen(context, [bowTip, sprit], Math.max(1, length * 0.012), random, { colour: ink });
  for (const [index, place] of places.entries()) {
    const foot: Point = [waterline[0] + facing * place * length, deck];
    const tall = length * rise * (heights[index] ?? 1);
    const top: Point = [foot[0], deck - tall];
    if ((heights[index] ?? 0) >= 1) mainTop = top;
    dryBrush(context, [foot, top], Math.max(1.4, length * 0.016), random, {
      colour: ink,
      dryness: 0.2,
      pressure: (along) => 1 - along * 0.6,
    });
    // Rigging: stays down to the bow and stern, shrouds to the rail either side.
    for (const end of [
      [waterline[0] + facing * length * 0.5, deck] as Point,
      [waterline[0] - facing * length * 0.48, deck - deep * 0.5] as Point,
    ])
      pen(context, [top, end], Math.max(0.5, unit * 0.0008), random, { colour: ink, alpha: 0.55 });
    for (const side of [-1, 1])
      pen(
        context,
        [
          [top[0], top[1] + tall * 0.12],
          [foot[0] + side * length * 0.06, deck],
        ],
        Math.max(0.5, unit * 0.0007),
        random,
        {
          colour: ink,
          alpha: 0.5,
        },
      );
    const yards = masts === 1 ? 2 : 3;
    const yardPoints: [Point, Point][] = [];
    for (let yard = 0; yard < yards; yard++) {
      const y = top[1] + tall * (0.14 + yard * (0.62 / yards) + 0.06);
      const span = length * (0.26 - yard * -0.035) * (heights[index] ?? 1);
      const tilt = between(random, -0.04, 0.04) * span;
      const ends: [Point, Point] = [
        [foot[0] - span / 2, y + tilt],
        [foot[0] + span / 2, y - tilt],
      ];
      yardPoints.push(ends);
      pen(context, ends, Math.max(1, length * 0.008), random, { colour: ink });
      if (sails === 'furled') furled(context, ends[0], ends[1], Math.max(2, length * 0.022), canvas, ink, random);
    }
    if (sails === 'set' || sails === 'dark')
      for (let yard = 0; yard + 1 < yardPoints.length; yard++) {
        const [upper, lower] = [yardPoints[yard], yardPoints[yard + 1]];
        if (upper && lower)
          setSail(context, upper, lower, facing * length * 0.05, sails === 'dark' ? null : canvas, ink, random, unit);
      }
  }
  inkMass(context, hull, Math.max(1.5, length * 0.012), random, ink);
  // Its planking, the seams catching a little light along the sheer, on a ship near enough to see them.
  if (length > unit * 0.2)
    for (let strake = 1; strake < 6; strake++) {
      const drop = deep * (0.25 + strake * 0.2);
      const strakeLine = hull.filter(([, y]) => y < waterline[1] - deep * 1.2).map(([x, y]): Point => [x, y + drop]);
      if (strakeLine.length > 2)
        pen(context, strakeLine.slice(1, -1), Math.max(0.5, unit * 0.0009), random, {
          colour: [110, 92, 70],
          alpha: 0.35,
          mode: 'screen',
        });
    }
  // A row of ports along the hull and the stern's windows, light caught on them, on a ship near enough to see.
  if (length > unit * 0.25) {
    context.save();
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = css([150, 128, 96], 0.8);
    for (let port = -0.45; port < 0.6; port += 0.13) {
      const x = waterline[0] + facing * port * length * 0.5;
      context.fillRect(x - length * 0.008, waterline[1] - deep * 0.95, length * 0.016, length * 0.014);
    }
    for (let pane = 0; pane < 3; pane++)
      context.fillRect(
        waterline[0] - facing * length * (0.44 + pane * 0.025) - length * 0.006,
        waterline[1] - deep * 1.85,
        length * 0.012,
        length * 0.02,
      );
    context.restore();
  }
  if (asked.flag) asked.flag(context, [mainTop[0], mainTop[1] - length * 0.005], length * 0.16, length * 0.1);
  return mainTop;
}
