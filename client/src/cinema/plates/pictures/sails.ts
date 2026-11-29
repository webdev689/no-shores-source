// A ship's canvas as the plates draw it: a sail furled on its yard, a square sail set and bellied and shaded in curves
// down its cloths, what is left of one burned, and the triangles of the jibs.
import { between, type Colour, darker, type Ink2D, type Point, type Random, wash } from '../inkKit.ts';
import { contour, follow, lay, rowsBetween, solid, strokes } from '../inkForm.ts';
import { smoothed } from '../shapes.ts';
import { knockOut } from './scenery.ts';
import type { SailState } from './ships.ts';

/** A sail furled on its yard: a lumpy roll of canvas, its gaskets binding it, its underside in shadow. */
export function furled(
  context: Ink2D,
  ends: [Point, Point],
  thick: number,
  canvas: Colour,
  ink: Colour,
  random: Random,
) {
  const [from, to] = ends;
  const bunches = 6 + Math.floor(random() * 3);
  const top: Point[] = [];
  const bottom: Point[] = [];
  for (let bunch = 0; bunch <= bunches; bunch++) {
    const share = bunch / bunches;
    const [x, y] = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    const swell = thick * (0.5 + 0.7 * Math.sin(share * Math.PI)) * between(random, 0.75, 1.2);
    top.push([x, y - swell * 0.25]);
    bottom.push([x + between(random, -0.3, 0.3) * thick, y + swell]);
  }
  const roll = smoothed([...top, ...[...bottom].reverse()], 1);
  solid(context, roll, darker(canvas, 0.25));
  wash(context, roll, canvas, random, { alpha: 0.5, layers: 1, grains: 2, edge: 0.6 });
  follow(context, rowsBetween(top, bottom, 5).slice(2), random, {
    width: Math.max(0.5, thick * 0.16),
    colour: ink,
    alpha: 0.85,
  });
  const gaskets: Point[][] = [];
  for (let share = 0.12; share < 0.95; share += 0.16) {
    const index = Math.round(share * bunches);
    const [upper, lower] = [top[index] as Point, bottom[index] as Point];
    gaskets.push([upper, [lower[0] + thick * 0.2, lower[1]]]);
  }
  strokes(context, gaskets, Math.max(0.5, thick * 0.16), { colour: ink, alpha: 0.8 });
  strokes(context, [[...roll, roll[0] as Point]], Math.max(0.6, thick * 0.18), { colour: ink, alpha: 0.9 });
}

/** A square sail set from `head` (its yard's ends, in from them) to `foot` (the yard under it, or its clews): its
 *  leeches bowed out, its foot cut up in a curve, shaded in rows that follow its cloths down the belly, darker toward
 *  the side away from the light and toward the foot, with its reef bands across. Torn, it hangs in rags with holes
 *  burned through. Dark, it is ink alone against a light. */
export function setSail(
  context: Ink2D,
  head: [Point, Point],
  foot: [Point, Point],
  state: SailState,
  canvas: Colour,
  ink: Colour,
  light: Point,
  random: Random,
) {
  const wide = Math.hypot(head[1][0] - head[0][0], head[1][1] - head[0][1]);
  const tall = (foot[0][1] + foot[1][1]) / 2 - (head[0][1] + head[1][1]) / 2;
  const bulge = wide * 0.06;
  const side = (from: Point, to: Point, out: number): Point[] =>
    Array.from({ length: 9 }, (_none, step): Point => {
      const share = step / 8;
      return [
        from[0] + (to[0] - from[0]) * share + Math.sin(share * Math.PI) * out,
        from[1] + (to[1] - from[1]) * share,
      ];
    });
  const footLine: Point[] = Array.from({ length: 9 }, (_none, step): Point => {
    const share = step / 8;
    return [
      foot[0][0] + (foot[1][0] - foot[0][0]) * share,
      foot[0][1] + (foot[1][1] - foot[0][1]) * share - Math.sin(share * Math.PI) * tall * 0.12,
    ];
  });
  const leftSide = side(head[0], foot[0], -bulge);
  const rightSide = side(head[1], foot[1], bulge);
  const shape = [...leftSide, ...footLine.slice(1, -1), ...[...rightSide].reverse()];
  if (state === 'dark') {
    knockOut(context, shape);
    wash(context, shape, ink, random, { alpha: 1, layers: 1, grains: 0, edge: 0.4 });
    follow(context, rowsBetween(leftSide, rightSide, 7), random, {
      width: Math.max(0.5, wide * 0.005),
      colour: [60, 50, 40],
      alpha: 0.4,
      mode: 'screen',
    });
    return;
  }
  knockOut(context, shape);
  wash(context, shape, canvas, random, { alpha: 0.8, layers: 2, grains: 3, edge: 0.6 });
  const middleX = (head[0][0] + head[1][0]) / 2;
  const away = light[0] < middleX ? 1 : -1;
  const shade = (x: number, y: number) => {
    const across = Math.max(0, Math.min(1, 0.5 + (away * (x - middleX)) / wide));
    const down = Math.max(0, Math.min(1, (y - head[0][1]) / Math.max(1, tall)));
    return Math.min(1, across * across * 1.1 + down * 0.35);
  };
  // The belly's shade: a wash deepening from the lit leech across to the shadowed one, and up under the yard.
  const litEdge: Point = away > 0 ? head[0] : head[1];
  const darkEdge: Point =
    away > 0 ? [head[1][0] + bulge, head[1][1] + tall * 0.5] : [head[0][0] - bulge, head[0][1] + tall * 0.5];
  wash(context, shape, darker(canvas, 0.6), random, {
    alpha: 0.75,
    layers: 1,
    grains: 0,
    edge: 0,
    fade: [darkEdge, litEdge],
  });
  wash(context, shape, darker(canvas, 0.5), random, {
    alpha: 0.35,
    layers: 1,
    grains: 0,
    edge: 0,
    fade: [head[0], [head[0][0], head[0][1] + tall * 0.35]],
  });
  // The cloths: rows down the sail between its leeches, each bowed as the sail bellies.
  const rows = rowsBetween(leftSide, rightSide, Math.max(5, Math.round(wide / Math.max(3, wide * 0.035))));
  follow(context, rows, random, { width: Math.max(0.45, wide * 0.0045), colour: ink, alpha: 0.6, density: shade });
  // Across the belly, curved rows, deepest under the yard and toward the shadowed leech.
  const across = rowsBetween(
    [head[0], [(head[0][0] + head[1][0]) / 2, head[0][1] - tall * 0.02], head[1]],
    footLine,
    Math.max(4, Math.round(tall / Math.max(2.5, wide * 0.03))),
  );
  follow(context, across, random, {
    width: Math.max(0.4, wide * 0.0035),
    colour: ink,
    alpha: 0.45,
    density: (x, y) => Math.max(0, shade(x, y) - 0.45) * 0.9,
  });
  // The reef bands, with their points hanging.
  const points: Point[][] = [];
  for (const band of [0.18, 0.34]) {
    const row = across[Math.round(band * (across.length - 1))];
    if (!row) continue;
    for (let index = 1; index < row.length - 1; index += 2) {
      const point = row[index] as Point;
      points.push([point, [point[0], point[1] + tall * 0.035]]);
    }
  }
  strokes(context, points, Math.max(0.4, wide * 0.004), { colour: ink, alpha: 0.6 });
  contour(context, shape, Math.max(0.6, wide * 0.008), light, random, { colour: ink });
  if (state === 'torn') {
    // Holes burned through, ragged, the dark behind showing.
    for (let hole = 0; hole < 3; hole++) {
      const spot: Point = [between(random, head[0][0], head[1][0]), head[0][1] + tall * between(random, 0.3, 0.9)];
      const rim = Array.from({ length: 9 }, (_none, step): Point => {
        const angle = (step / 9) * Math.PI * 2;
        const reach = wide * between(random, 0.05, 0.14);
        return [spot[0] + Math.cos(angle) * reach, spot[1] + Math.sin(angle) * reach * 1.3];
      });
      wash(context, rim, [24, 16, 12], random, { alpha: 0.95, layers: 1, grains: 0, edge: 0 });
      strokes(context, [[...rim, rim[0] as Point]], Math.max(0.6, wide * 0.01), { colour: [120, 50, 24], alpha: 0.8 });
    }
  }
}

/** What is left of a sail burned off its yard: strips of canvas hanging from `yard`, up to `drop` long, their
 *  ragged ends charred and their edges lit by the fire under them. */
export function rags(context: Ink2D, yard: [Point, Point], drop: number, ink: Colour, random: Random): void {
  const strips = 5 + Math.floor(random() * 4);
  const lit: Point[][] = [];
  for (let strip = 0; strip < strips; strip++) {
    if (random() < 0.3) continue;
    const [from, to] = [strip / strips, (strip + between(random, 0.6, 1)) / strips];
    const spot = (share: number): Point => [
      yard[0][0] + (yard[1][0] - yard[0][0]) * share,
      yard[0][1] + (yard[1][1] - yard[0][1]) * share,
    ];
    const long = drop * between(random, 0.2, 1);
    const left = spot(from);
    const right = spot(to);
    const tear: Point[] = Array.from({ length: 5 }, (_none, step): Point => {
      const share = 1 - step / 4;
      return [
        left[0] + (right[0] - left[0]) * share + between(random, -1, 1) * drop * 0.02,
        Math.max(left[1], right[1]) + long * between(random, 0.6, 1),
      ];
    });
    const shape: Point[] = [left, right, ...tear];
    knockOut(context, shape);
    wash(context, shape, [62, 44, 32], random, { alpha: 1, layers: 1, grains: 0, edge: 0.5 });
    lay(context, shape, random, { angle: Math.PI / 2, spacing: Math.max(1.5, drop * 0.03), colour: ink, alpha: 0.6 });
    lit.push([right, tear[0] as Point], tear);
  }
  strokes(context, lit, Math.max(0.8, drop * 0.025), { colour: [214, 104, 46], alpha: 0.8, mode: 'screen' });
}

/** A triangle of canvas (a jib, a staysail, a spanker): shaded in rows from its luff. */
export function headsail(context: Ink2D, corners: [Point, Point, Point], canvas: Colour, ink: Colour, random: Random) {
  const [tack, peak, clew] = corners;
  const shape = smoothed([tack, peak, clew], 1);
  knockOut(context, shape);
  wash(context, shape, canvas, random, { alpha: 0.75, layers: 2, grains: 2, edge: 0.5 });
  const wide = Math.hypot(clew[0] - tack[0], clew[1] - tack[1]);
  follow(context, rowsBetween([tack, peak], [clew, peak], 6), random, {
    width: Math.max(0.4, wide * 0.005),
    colour: ink,
    alpha: 0.5,
    density: () => 0.7,
  });
  strokes(context, [[tack, peak, clew, tack]], Math.max(0.5, wide * 0.008), { colour: ink, alpha: 0.85 });
}
