// The geometry the plates' drawers share: smoothing a coast, the lines an old chart draws offshore round it, whether a
// point is inside a shape, and the few shapes buildings and hills are made of.
import { between, type Point, type Random } from './inkKit.ts';
import { smoothNoise } from '../seeded.ts';

/** `shape` with its corners cut (Chaikin), `rounds` times: a coast drawn by hand rather than by a ruler. A shape is
 *  closed unless `open`, when its ends stay where they are. */
export function smoothed(shape: readonly Point[], rounds = 2, open = false): Point[] {
  let points = [...shape];
  for (let round = 0; round < rounds; round++) {
    const cut = points.flatMap((point, index): Point[] => {
      if (open && index === points.length - 1) return [];
      const next = points[(index + 1) % points.length] as Point;
      return [
        [point[0] * 0.75 + next[0] * 0.25, point[1] * 0.75 + next[1] * 0.25],
        [point[0] * 0.25 + next[0] * 0.75, point[1] * 0.25 + next[1] * 0.75],
      ];
    });
    points = open ? [points[0] as Point, ...cut, points.at(-1) as Point] : cut;
  }
  return points;
}

/** Whether `point` lies inside the closed `shape`. */
export function inside(shape: readonly Point[], point: Point): boolean {
  let within = false;
  for (let index = 0, before = shape.length - 1; index < shape.length; before = index++) {
    const [a, b] = [shape[index] as Point, shape[before] as Point];
    if (a[1] > point[1] !== b[1] > point[1] && point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0])
      within = !within;
  }
  return within;
}

/** How far `point` lies from the closed `shape`'s rim. */
export function distanceTo(shape: readonly Point[], point: Point): number {
  let nearest = Infinity;
  for (let index = 0; index < shape.length; index++) {
    const [a, b] = [shape[index] as Point, shape[(index + 1) % shape.length] as Point];
    const [stepX, stepY] = [b[0] - a[0], b[1] - a[1]];
    const share = Math.max(
      0,
      Math.min(1, ((point[0] - a[0]) * stepX + (point[1] - a[1]) * stepY) / (stepX * stepX + stepY * stepY || 1)),
    );
    nearest = Math.min(nearest, Math.hypot(point[0] - a[0] - stepX * share, point[1] - a[1] - stepY * share));
  }
  return nearest;
}

/** The line `away` pixels out from the closed `shape` all round, as an old chart rings a coast: broken into runs
 *  where it would fold back over itself in a bay, or come nearer any of `coasts` than it should. */
export function offshore(shape: readonly Point[], away: number, coasts: readonly (readonly Point[])[]): Point[][] {
  // Which way is out: a shape wound the other way has its normals inward.
  let area = 0;
  for (let index = 0; index < shape.length; index++) {
    const [a, b] = [shape[index] as Point, shape[(index + 1) % shape.length] as Point];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const outward = area > 0 ? 1 : -1;
  // Only the coasts near enough to matter are measured against.
  const reach = (coast: readonly Point[]) => {
    const xValues = coast.map((point) => point[0]);
    const yValues = coast.map((point) => point[1]);
    return [
      Math.min(...xValues) - away * 2,
      Math.min(...yValues) - away * 2,
      Math.max(...xValues) + away * 2,
      Math.max(...yValues) + away * 2,
    ];
  };
  // Measured against every third point of each coast: as near as the eye can tell, at a third of the cost.
  const near = coasts.map((coast) => ({
    coast: coast.length > 60 ? coast.filter((_point, index) => index % 3 === 0) : coast,
    bounds: reach(coast),
  }));
  const runs: Point[][] = [];
  let run: Point[] = [];
  for (let index = 0; index <= shape.length; index++) {
    const point = shape[index % shape.length] as Point;
    const before = shape[(index - 1 + shape.length) % shape.length] as Point;
    const after = shape[(index + 1) % shape.length] as Point;
    const [stepX, stepY] = [after[0] - before[0], after[1] - before[1]];
    const length = Math.hypot(stepX, stepY) || 1;
    const out: Point = [point[0] + (outward * stepY * away) / length, point[1] - (outward * stepX * away) / length];
    const clear = near.every(
      ({ coast, bounds: [left = 0, top = 0, right = 0, bottom = 0] }) =>
        out[0] < left ||
        out[0] > right ||
        out[1] < top ||
        out[1] > bottom ||
        (!inside(coast, out) && distanceTo(coast, out) > away * 0.8),
    );
    if (clear) run.push(out);
    else {
      if (run.length > 2) runs.push(run);
      run = [];
    }
  }
  if (run.length > 2) runs.push(run);
  return runs;
}

/** A point inside `shape`, or null after a fair search. */
export function pointInside(shape: readonly Point[], random: Random): Point | null {
  const xValues = shape.map((point) => point[0]);
  const yValues = shape.map((point) => point[1]);
  for (let tries = 0; tries < 40; tries++) {
    const point: Point = [
      between(random, Math.min(...xValues), Math.max(...xValues)),
      between(random, Math.min(...yValues), Math.max(...yValues)),
    ];
    if (inside(shape, point)) return point;
  }
  return null;
}

/** A rectangle's corners, left, top, width and height. */
export const box = (left: number, top: number, width: number, height: number): Point[] => [
  [left, top],
  [left + width, top],
  [left + width, top + height],
  [left, top + height],
];

/** A line from `from` to `to` in `count` pieces, each point shaken up and down by up to `rough`: a ridge, a skyline. */
export function ridge(from: Point, to: Point, count: number, rough: number, seed: number): Point[] {
  return Array.from({ length: count + 1 }, (_none, index): Point => {
    const share = index / count;
    const lift =
      (smoothNoise(seed, share * count * 0.35) - 0.5) * 2 * rough +
      (smoothNoise(seed + 5, share * count) - 0.5) * rough * 0.4;
    return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - lift];
  });
}

/** `shape` mirrored upside down about the level `y`, and squashed toward it by `squash`: a reflection. */
export const mirrored = (shape: readonly Point[], y: number, squash = 1): Point[] =>
  shape.map(([x, height]): Point => [x, y + (y - height) * squash]);
