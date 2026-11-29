// The pen box's second drawer: the marks that give a plate its form and its dark. Hatching laid fast in great numbers
// over a mass of shadow; hatching that follows a form, run between two edges (a hull's sheer and its waterline, a
// tower's courses round its curve, a sail's cloths down its belly); a contour that thickens on the side away from the
// light and breaks where the light falls full on it; stipple in the darks; the night itself laid over a plate,
// deepest far from its one light; and the textures every surface is made of, so no plain shape is left showing:
// stone in courses, planks, roof tiles.
import { smoothNoise } from '../seeded.ts';
import {
  between,
  type Colour,
  css,
  INK,
  type Ink2D,
  type Point,
  type Random,
  resample,
  trace,
  wobble,
} from './inkKit.ts';

/** Lays `draw` with `mode`, restoring the context after. */
function laid(context: Ink2D, mode: GlobalCompositeOperation, draw: () => void): void {
  context.save();
  context.globalCompositeOperation = mode;
  draw();
  context.restore();
}

/** Clips to `shape` while `draw` runs. */
export function within(context: Ink2D, shape: readonly Point[], draw: () => void): void {
  context.save();
  trace(context, shape, true);
  context.clip();
  draw();
  context.restore();
}

/** The box round `shape`: left, top, right, bottom. */
export function boundsOf(shape: readonly Point[]): [number, number, number, number] {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of shape) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return [left, top, right, bottom];
}

export interface StrokesAsked {
  readonly colour?: Colour;
  readonly alpha?: number;
  readonly mode?: GlobalCompositeOperation;
  readonly cap?: CanvasLineCap;
}

/** Many lines laid in one stroke of the pen, all `width` wide: fast enough for the thousands a dark mass takes. */
export function strokes(context: Ink2D, lines: readonly (readonly Point[])[], width: number, asked: StrokesAsked = {}) {
  const { colour = INK, alpha = 0.8, mode = 'multiply', cap = 'round' } = asked;
  if (lines.length === 0) return;
  laid(context, mode, () => {
    context.lineCap = cap;
    context.lineJoin = 'round';
    context.lineWidth = width;
    context.strokeStyle = css(colour, alpha);
    context.beginPath();
    for (const line of lines)
      for (const [index, point] of line.entries()) context[index ? 'lineTo' : 'moveTo'](point[0], point[1]);
    context.stroke();
  });
}

export interface LayAsked {
  /** The lines' slant, radians from level. */
  readonly angle: number;
  /** Pixels between lines. */
  readonly spacing: number;
  readonly width?: number;
  readonly colour?: Colour;
  readonly alpha?: number;
  /** How likely a stretch is laid at a point, 0 to 1. */
  readonly density?: (x: number, y: number) => number;
  /** Further sets laid across the first at these slants, each where `density` runs higher than the last. */
  readonly cross?: readonly number[];
  /** How far each line bows, as a share of its length: a hand's stroke, not a ruler's. */
  readonly bow?: number;
}

/** Hatching laid fast inside `shape`: short bowed strokes in rows, broken, denser where `density` asks, and crossed by
 *  further sets where the shadow deepens. Three widths of pen, so the weight varies stroke to stroke. */
export function lay(context: Ink2D, shape: readonly Point[], random: Random, asked: LayAsked): void {
  const [left, top, right, bottom] = boundsOf(shape);
  if (!(right > left && bottom > top)) return;
  const { spacing, width = Math.max(0.6, spacing * 0.28), colour = INK, alpha = 0.7, density = () => 1 } = asked;
  const { bow = 0.06 } = asked;
  const middle: Point = [(left + right) / 2, (top + bottom) / 2];
  const reach = Math.hypot(right - left, bottom - top) / 2 + spacing;
  const pens: Point[][][] = [[], [], []];
  const sets = [asked.angle, ...(asked.cross ?? [])];
  for (const [index, angle] of sets.entries()) {
    const threshold = index * 0.28;
    const along: Point = [Math.cos(angle), Math.sin(angle)];
    const across: Point = [-along[1], along[0]];
    for (let offset = -reach; offset <= reach; offset += spacing * between(random, 0.75, 1.25)) {
      let run = -reach;
      while (run < reach) {
        const piece = spacing * between(random, 2.5, 8);
        const spot: Point = [
          middle[0] + across[0] * offset + along[0] * (run + piece / 2),
          middle[1] + across[1] * offset + along[1] * (run + piece / 2),
        ];
        run += piece * between(random, 1, 1.25);
        if (spot[0] < left - piece || spot[0] > right + piece || spot[1] < top - piece || spot[1] > bottom + piece)
          continue;
        if (random() > (density(spot[0], spot[1]) - threshold) / (1 - threshold)) continue;
        const half = piece / 2;
        const curl = piece * bow * between(random, -1, 1);
        pens[Math.floor(random() * 3)]?.push([
          [spot[0] - along[0] * half, spot[1] - along[1] * half],
          [spot[0] + across[0] * curl, spot[1] + across[1] * curl],
          [spot[0] + along[0] * half, spot[1] + along[1] * half],
        ]);
      }
    }
  }
  within(context, shape, () => {
    for (const [index, lines] of pens.entries())
      strokes(context, lines, width * (0.65 + index * 0.35), { colour, alpha: alpha * (0.75 + index * 0.12) });
  });
}

/** `count` lines between the edges `from` and `to` (each run the same way), each a step further from one to the
 *  other: the rows hatching follows round a form. */
export function rowsBetween(from: readonly Point[], to: readonly Point[], count: number, samples = 24): Point[][] {
  const take = (line: readonly Point[]) => {
    const length = line.reduce(
      (sum, point, index) =>
        index
          ? sum + Math.hypot(point[0] - (line[index - 1] as Point)[0], point[1] - (line[index - 1] as Point)[1])
          : 0,
      0,
    );
    const laid = resample(line, Math.max(0.5, length / samples));
    return Array.from(
      { length: samples + 1 },
      (_none, index) => laid[Math.round((index / samples) * (laid.length - 1))] as Point,
    );
  };
  const [upper, lower] = [take(from), take(to)];
  return Array.from({ length: count }, (_none, row) => {
    const share = count === 1 ? 0.5 : row / (count - 1);
    return upper.map((point, index): Point => {
      const other = lower[index] as Point;
      return [point[0] + (other[0] - point[0]) * share, point[1] + (other[1] - point[1]) * share];
    });
  });
}

export interface FollowAsked {
  readonly width: number;
  readonly colour?: Colour;
  readonly alpha?: number;
  /** How likely a stretch is laid at a point, 0 to 1. */
  readonly density?: (x: number, y: number) => number;
  /** How far each line strays from its row, pixels. */
  readonly tremble?: number;
  readonly mode?: GlobalCompositeOperation;
}

/** Hatching that follows a form: each of `rows` laid in broken stretches, kept where `density` asks, trembling. */
export function follow(context: Ink2D, rows: readonly (readonly Point[])[], random: Random, asked: FollowAsked): void {
  const { width, colour = INK, alpha = 0.7, density = () => 1, tremble = width * 0.6, mode = 'multiply' } = asked;
  const pens: Point[][][] = [[], [], []];
  for (const row of rows) {
    const seed = Math.floor(random() * 1e6);
    const shaken =
      tremble > 0 ? wobble(row, tremble, Math.max(8, width * 30), seed) : resample(row, Math.max(1, width * 3));
    // Where the pen is down is set by a smooth wander along the row against the density there, so the strokes run
    // long where the shadow is deep and thin out to dashes and then nothing as it lightens.
    let piece: Point[] = [];
    let along = 0;
    const close = () => {
      if (piece.length > 1) pens[Math.floor(random() * 3)]?.push(piece);
      piece = [];
    };
    for (const [index, point] of shaken.entries()) {
      if (index > 0)
        along += Math.hypot(point[0] - (shaken[index - 1] as Point)[0], point[1] - (shaken[index - 1] as Point)[1]);
      const wander = smoothNoise(seed, along / Math.max(6, width * 24));
      if (wander < density(point[0], point[1]) * 1.15 - 0.05) piece.push(point);
      else close();
    }
    close();
  }
  for (const [index, lines] of pens.entries())
    strokes(context, lines, width * (0.6 + index * 0.4), { colour, alpha: alpha * (0.75 + index * 0.12), mode });
}

/** A contour round `shape` (closed unless `open`) that thickens on the side turned from `light`, a point, and breaks
 *  where the light falls full on it: an illustrator's line, never a ruler's. */
export function contour(
  context: Ink2D,
  shape: readonly Point[],
  width: number,
  light: Point,
  random: Random,
  asked: { colour?: Colour; alpha?: number; open?: boolean } = {},
): void {
  const { colour = INK, alpha = 0.92, open = false } = asked;
  const line = open ? [...shape] : [...shape, shape[0] as Point];
  const shaken = wobble(line, Math.max(0.4, width * 0.4), Math.max(10, width * 20), Math.floor(random() * 1e6));
  const [left, top, right, bottom] = boundsOf(shape);
  const middle: Point = [(left + right) / 2, (top + bottom) / 2];
  const pens: Point[][][] = [[], [], [], []];
  const seed = Math.floor(random() * 1e6);
  for (let index = 1; index < shaken.length; index++) {
    const [from, to] = [shaken[index - 1] as Point, shaken[index] as Point];
    const mid: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const [outX, outY] = [mid[0] - middle[0], mid[1] - middle[1]];
    const [lightX, lightY] = [light[0] - mid[0], light[1] - mid[1]];
    const facing =
      (outX * lightX + outY * lightY) / ((Math.hypot(outX, outY) || 1) * (Math.hypot(lightX, lightY) || 1));
    if (facing > 0.45 && smoothNoise(seed, index * 0.3) < facing - 0.2) continue;
    const weight = Math.min(
      3,
      Math.max(0, Math.round((0.5 - facing) * 2.2 + (smoothNoise(seed + 3, index * 0.2) - 0.5))),
    );
    pens[weight]?.push([from, to]);
  }
  for (const [index, lines] of pens.entries())
    strokes(context, lines, width * (0.45 + index * 0.45), { colour, alpha });
}

/** Stipple: `count` dots inside `shape`, kept where `density` asks, a few large among many fine. */
export function stipple(
  context: Ink2D,
  shape: readonly Point[],
  count: number,
  size: number,
  random: Random,
  asked: { colour?: Colour; alpha?: number; density?: (x: number, y: number) => number } = {},
): void {
  const { colour = INK, alpha = 0.8, density = () => 1 } = asked;
  const [left, top, right, bottom] = boundsOf(shape);
  within(context, shape, () =>
    laid(context, 'multiply', () => {
      context.fillStyle = css(colour, alpha);
      context.beginPath();
      for (let dot = 0; dot < count; dot++) {
        const [x, y] = [between(random, left, right), between(random, top, bottom)];
        if (random() > density(x, y)) continue;
        const radius = size * (0.5 + 1.6 * Math.pow(random(), 5));
        context.moveTo(x + radius, y);
        context.arc(x, y, radius, 0, Math.PI * 2);
      }
      context.fill();
    }),
  );
}

/** The night laid over a plate `width` by `height`: clear at `light`, deepening to `strength` of ink by `reach`
 *  pixels out from it, as a lamp's light falls off. Laid with multiply over all that is drawn under it. */
export function nightfall(
  context: Ink2D,
  width: number,
  height: number,
  light: Point,
  reach: number,
  strength: number,
  colour: Colour = INK,
): void {
  laid(context, 'multiply', () => {
    const gradient = context.createRadialGradient(light[0], light[1], reach * 0.08, light[0], light[1], reach);
    gradient.addColorStop(0, css(colour, 0));
    gradient.addColorStop(0.45, css(colour, strength * 0.45));
    gradient.addColorStop(1, css(colour, strength));
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  });
}

/** How dark a point is for a light at `light` reaching `reach` pixels: 0 under the light to 1 past its reach. */
export const darkFrom =
  (light: Point, reach: number) =>
  (x: number, y: number): number =>
    Math.min(1, Math.hypot(x - light[0], y - light[1]) / reach);

/** Light laid over the dark with screen at `middle`, falling off to nothing by `radius`: a fire's or a lamp's. */
export function lightPool(context: Ink2D, middle: Point, radius: number, colour: Colour, alpha: number, squash = 1) {
  laid(context, 'screen', () => {
    const [width, height] = drawnSize(context);
    context.translate(middle[0], middle[1]);
    context.scale(1, squash);
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, radius);
    gradient.addColorStop(0, css(colour, alpha));
    gradient.addColorStop(0.35, css(colour, alpha * 0.45));
    gradient.addColorStop(1, css(colour, 0));
    context.fillStyle = gradient;
    fillWithin(
      context,
      [-radius, -radius, radius, radius],
      [-middle[0], -middle[1] / squash, width - middle[0], (height - middle[1]) / squash],
    );
  });
}

/** The canvas's own size in the drawing's measures, as a layer drawn smaller is scaled to them. */
export function drawnSize(context: Ink2D): [number, number] {
  const scale = context.getTransform?.().a || 1;
  return [(context.canvas?.width ?? Infinity) / scale, (context.canvas?.height ?? Infinity) / scale];
}

/** Fills the box `wanted` (left, top, right, bottom) as far as it lies inside `room`, so nothing is laid off the
 *  sheet. */
export function fillWithin(
  context: Ink2D,
  wanted: readonly [number, number, number, number],
  room: readonly [number, number, number, number],
): void {
  const [left, top] = [Math.max(wanted[0], room[0]), Math.max(wanted[1], room[1])];
  const [right, bottom] = [Math.min(wanted[2], room[2]), Math.min(wanted[3], room[3])];
  if (right > left && bottom > top) context.fillRect(left, top, right - left, bottom - top);
}

/** Stone laid in courses over `shape`: the joints between blocks drawn in a trembling pen, each course's blocks
 *  staggered from the last, some blocks darker and a few chipped, so a wall reads as built. */
export function courses(
  context: Ink2D,
  shape: readonly Point[],
  course: number,
  random: Random,
  asked: { colour?: Colour; alpha?: number; width?: number; long?: number } = {},
): void {
  const { colour = INK, alpha = 0.6, width = Math.max(0.6, course * 0.07), long = 2.2 } = asked;
  const [left, top, right, bottom] = boundsOf(shape);
  const joints: Point[][] = [];
  const shades: Point[][] = [];
  for (let y = top, row = 0; y < bottom; y += course * between(random, 0.85, 1.15), row++) {
    joints.push([
      [left, y + between(random, -1, 1) * course * 0.05],
      [right, y + between(random, -1, 1) * course * 0.05],
    ]);
    let x = left - (row % 2) * course * long * 0.5;
    while (x < right) {
      const block = course * long * between(random, 0.7, 1.3);
      joints.push([
        [x, y],
        [x + between(random, -1, 1) * course * 0.06, y + course],
      ]);
      if (random() < 0.3)
        for (let line = 0.2; line < 1; line += 0.22)
          shades.push([
            [x + block * 0.05, y + course * line],
            [x + block * 0.95, y + course * line + course * 0.1],
          ]);
      x += block;
    }
  }
  within(context, shape, () => {
    strokes(context, joints, width, { colour, alpha });
    strokes(context, shades, width * 0.6, { colour, alpha: alpha * 0.5 });
  });
}

/** Planks laid over `shape` along `angle`: seams in the pen, the grain in finer lines between, knots here and there. */
export function planks(
  context: Ink2D,
  shape: readonly Point[],
  plank: number,
  angle: number,
  random: Random,
  asked: { colour?: Colour; alpha?: number } = {},
): void {
  const { colour = INK, alpha = 0.6 } = asked;
  const [left, top, right, bottom] = boundsOf(shape);
  const middle: Point = [(left + right) / 2, (top + bottom) / 2];
  const along: Point = [Math.cos(angle), Math.sin(angle)];
  const across: Point = [-along[1], along[0]];
  // How far the shape reaches along the planks and across them, so no plank is laid past it.
  const span = (axis: Point) => {
    const reaches = shape.map(([x, y]) => (x - middle[0]) * axis[0] + (y - middle[1]) * axis[1]);
    return [Math.min(...reaches), Math.max(...reaches)] as const;
  };
  const [runFrom, runTo] = span(along);
  const [offsetFrom, offsetTo] = span(across);
  const seams: Point[][] = [];
  const grain: Point[][] = [];
  const seed = Math.floor(random() * 1e6);
  for (let offset = offsetFrom, row = 0; offset < offsetTo; offset += plank, row++) {
    const line = (shift: number, wave: number): Point[] =>
      Array.from({ length: 13 }, (_none, step): Point => {
        const run = runFrom + (step / 12) * (runTo - runFrom);
        const sway = (smoothNoise(seed + row * 7 + wave, step * 0.4) - 0.5) * plank * 0.25 * wave;
        return [
          middle[0] + across[0] * (offset + shift + sway) + along[0] * run,
          middle[1] + across[1] * (offset + shift + sway) + along[1] * run,
        ];
      });
    seams.push(line(0, 0));
    for (let fibre = 1; fibre < 4; fibre++) if (random() < 0.8) grain.push(line((plank * fibre) / 4, 1));
    // The butt joints where one plank ends and the next begins.
    for (let run = runFrom + between(random, 0, plank * 6); run < runTo; run += plank * between(random, 5, 11)) {
      const spot: Point = [
        middle[0] + across[0] * offset + along[0] * run,
        middle[1] + across[1] * offset + along[1] * run,
      ];
      seams.push([spot, [spot[0] + across[0] * plank, spot[1] + across[1] * plank]]);
    }
  }
  within(context, shape, () => {
    strokes(context, seams, Math.max(0.7, plank * 0.08), { colour, alpha });
    strokes(context, grain, Math.max(0.4, plank * 0.03), { colour, alpha: alpha * 0.45 });
  });
}

/** Roof tiles over `shape`: rows across, each row's tiles marked off with short strokes, and the rows' lower lips
 *  heavier, so a roof reads as laid tile by tile. */
export function tiles(
  context: Ink2D,
  shape: readonly Point[],
  row: number,
  slope: number,
  random: Random,
  colour: Colour = INK,
): void {
  const [left, top, right, bottom] = boundsOf(shape);
  const lips: Point[][] = [];
  const marks: Point[][] = [];
  // The rows run at `slope`, so they start as far above the shape as the slope climbs across it.
  const climb = slope * (right - left);
  const inside = (y: number) => y >= top - row && y <= bottom + row;
  for (let y = top - Math.max(0, climb), index = 0; y < bottom - Math.min(0, climb) + row; y += row, index++) {
    const lip: Point[] = [];
    for (let x = left; x <= right; x += row * 0.5) {
      const lipY = y + (x - left) * slope + Math.sin(x / row) * row * 0.08;
      if (inside(lipY)) lip.push([x, lipY]);
    }
    if (lip.length > 1) lips.push(lip);
    for (let x = left + (index % 2) * row * 0.4; x < right; x += row * between(random, 0.7, 0.95)) {
      const rowY = y + (x - left) * slope;
      if (inside(rowY))
        marks.push([
          [x, rowY],
          [x + row * 0.05, rowY - row * 0.8],
        ]);
    }
  }
  within(context, shape, () => {
    strokes(context, lips, Math.max(0.7, row * 0.12), { colour, alpha: 0.75 });
    strokes(context, marks, Math.max(0.5, row * 0.07), { colour, alpha: 0.55 });
  });
}

/** A curve from `from` to `to` bowed `bow` of its length to its left, in `count` pieces. */
export function arc(from: Point, to: Point, bow: number, count = 12): Point[] {
  const [stepX, stepY] = [to[0] - from[0], to[1] - from[1]];
  return Array.from({ length: count + 1 }, (_none, index): Point => {
    const share = index / count;
    const lift = Math.sin(share * Math.PI) * bow;
    return [from[0] + stepX * share - stepY * lift, from[1] + stepY * share + stepX * lift];
  });
}

/** Points round an ellipse at `middle`, `wide` by `tall` half-axes, from angle `from` to `to`. */
export function ellipseArc(middle: Point, wide: number, tall: number, from: number, to: number, count = 24): Point[] {
  return Array.from({ length: count + 1 }, (_none, index): Point => {
    const angle = from + ((to - from) * index) / count;
    return [middle[0] + Math.cos(angle) * wide, middle[1] + Math.sin(angle) * tall];
  });
}

/** Many birds in a loose flight, each two curved strokes of a pen: gulls over a harbour, crows over a ruin. */
export function birds(
  context: Ink2D,
  part: readonly [number, number, number, number],
  count: number,
  span: number,
  random: Random,
  colour: Colour = INK,
): void {
  const wings: Point[][] = [];
  for (let bird = 0; bird < count; bird++) {
    const [x, y] = [between(random, part[0], part[2]), between(random, part[1], part[3])];
    const size = span * between(random, 0.5, 1.3);
    const lift = between(random, -0.5, 0.6);
    wings.push([
      [x - size, y - size * (0.25 + lift * 0.4)],
      [x - size * 0.45, y - size * (0.32 + lift * 0.2)],
      [x, y + size * 0.08],
    ]);
    wings.push([
      [x, y + size * 0.08],
      [x + size * 0.45, y - size * (0.3 + lift * 0.25)],
      [x + size, y - size * (0.2 + lift * 0.45)],
    ]);
  }
  strokes(context, wings, Math.max(0.8, span * 0.16), { colour, alpha: 0.85 });
}

/** `shape` filled flat in `colour`, over whatever is under it: the ground a dark mass is drawn on, with no rim of
 *  paper left showing round it as a wash's wandering edge would leave. */
export function solid(context: Ink2D, shape: readonly Point[], colour: Colour, alpha = 1): void {
  laid(context, 'source-over', () => {
    context.fillStyle = css(colour, alpha);
    trace(context, shape, true);
    context.fill();
  });
}

/** The light's rim round `shape`: a pale line along the parts of its edge turned toward `light`, as a figure stands
 *  against a bright sky or a fire behind it. */
export function rim(context: Ink2D, shape: readonly Point[], width: number, light: Point, colour: Colour, alpha = 0.8) {
  const [left, top, right, bottom] = boundsOf(shape);
  const middle: Point = [(left + right) / 2, (top + bottom) / 2];
  const lit: Point[][] = [];
  const line = [...shape, shape[0] as Point];
  for (let index = 1; index < line.length; index++) {
    const [from, to] = [line[index - 1] as Point, line[index] as Point];
    const mid: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const [outX, outY] = [mid[0] - middle[0], mid[1] - middle[1]];
    const [lightX, lightY] = [light[0] - mid[0], light[1] - mid[1]];
    const facing =
      (outX * lightX + outY * lightY) / ((Math.hypot(outX, outY) || 1) * (Math.hypot(lightX, lightY) || 1));
    if (facing > 0.25) lit.push([from, to]);
  }
  strokes(context, lit, width, { colour, alpha, mode: 'screen' });
}
