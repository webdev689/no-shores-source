// The story's pictures are drawn as an illustrator draws in ink and wash, and this is the pen box: every stroke is
// seeded, so a plate drawn twice is the same plate. A dry brush that loads, presses and runs out, leaving broken
// bristle marks; a pen that trembles; hatching laid inside a shape; washes laid in layers that granulate in the paper's
// tooth and dry darker at their edges; blots and spatter; and the paper itself, stained and foxed (inkPaper.ts). Every
// mark is a canvas path, laid with multiply so ink and wash darken what is under them as on paper.
import { smoothNoise } from '../seeded.ts';

/** A point on a plate, pixels. */
export type Point = readonly [number, number];
/** A colour, 0 to 255 a channel. */
export type Colour = readonly [number, number, number];
/** The 2D context a plate is drawn in. */
export type Ink2D = OffscreenCanvasRenderingContext2D;
/** Numbers in [0, 1), the same for the same seed. */
export type Random = () => number;

/** The game's ink, near black, and the chart's warmer brown-black. */
export const INK: Colour = [28, 20, 12];
export const CHART_INK: Colour = [58, 44, 28];
/** The chart's parchment. */
export const PARCHMENT: Colour = [230, 215, 180];
/** The washes: muted, and a dull red kept for fire and the crystal alone. */
export const WASH = {
  sepia: [150, 112, 70],
  umber: [96, 70, 44],
  greyGreen: [120, 128, 104],
  sea: [104, 122, 130],
  deepSea: [58, 72, 82],
  fog: [168, 166, 156],
  night: [40, 44, 54],
  fire: [176, 72, 38],
  ember: [214, 128, 58],
  crystal: [132, 30, 34],
  crystalPurple: [92, 48, 96],
  gold: [184, 146, 70],
  cold: [150, 166, 176],
} as const satisfies Record<string, Colour>;

/** A seeded random (mulberry32). */
export function randomOf(seed: number): Random {
  let state = Math.trunc(seed * 2_654_435_761) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** A number between `low` and `high`. */
export const between = (random: Random, low: number, high: number): number => low + (high - low) * random();

/** `colour` as CSS at `alpha`. */
export const css = (colour: Colour, alpha = 1): string =>
  `rgba(${Math.round(colour[0])},${Math.round(colour[1])},${Math.round(colour[2])},${alpha.toFixed(3)})`;

/** `colour` darkened toward black by `share`. */
export const darker = (colour: Colour, share: number): Colour => [
  colour[0] * (1 - share),
  colour[1] * (1 - share),
  colour[2] * (1 - share),
];

/** The points of `line` laid every `step` pixels along it. */
export function resample(line: readonly Point[], step: number): Point[] {
  const first = line[0];
  if (!first) return [];
  const laid: Point[] = [first];
  let carried = 0;
  for (let index = 1; index < line.length; index++) {
    const [from, to] = [line[index - 1] as Point, line[index] as Point];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    let along = step - carried;
    while (along <= length) {
      const share = along / length;
      laid.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]);
      along += step;
    }
    carried = length - (along - step);
  }
  const last = line.at(-1) as Point;
  const end = laid.at(-1) as Point;
  if (end[0] !== last[0] || end[1] !== last[1]) laid.push(last);
  return laid;
}

/** Each point's unit normal along `line`, from its neighbours. */
function normalsOf(line: readonly Point[]): Point[] {
  return line.map((_point, index) => {
    const before = line[Math.max(0, index - 1)] as Point;
    const after = line[Math.min(line.length - 1, index + 1)] as Point;
    const [stepX, stepY] = [after[0] - before[0], after[1] - before[1]];
    const length = Math.hypot(stepX, stepY) || 1;
    return [-stepY / length, stepX / length];
  });
}

/** `line` shaken sideways by a smooth wander `amount` pixels at most, one bump every `wave` pixels. */
export function wobble(line: readonly Point[], amount: number, wave: number, seed: number): Point[] {
  const laid = resample(line, Math.max(1, wave / 6));
  const normals = normalsOf(laid);
  let along = 0;
  return laid.map((point, index) => {
    if (index > 0)
      along += Math.hypot(point[0] - (laid[index - 1] as Point)[0], point[1] - (laid[index - 1] as Point)[1]);
    const push = (smoothNoise(seed, along / wave) - 0.5) * 2 * amount;
    const normal = normals[index] as Point;
    return [point[0] + normal[0] * push, point[1] + normal[1] * push];
  });
}

/** Traces `points` as the context's path, closed where asked. */
export function trace(context: Ink2D, points: readonly Point[], closed = false): void {
  context.beginPath();
  for (const [index, point] of points.entries()) context[index ? 'lineTo' : 'moveTo'](point[0], point[1]);
  if (closed) context.closePath();
}

/** A closed shape round `middle`, `radius` across, its rim shaken by `rough` of its radius. */
export function roughRound(middle: Point, radius: number, rough: number, seed: number, squash = 1): Point[] {
  const count = Math.max(12, Math.round(radius * 0.8));
  return Array.from({ length: count }, (_none, index): Point => {
    const angle = (index / count) * Math.PI * 2;
    const reach = radius * (1 + (smoothNoise(seed, (index / count) * 7) - 0.5) * 2 * rough);
    return [middle[0] + Math.cos(angle) * reach, middle[1] + Math.sin(angle) * reach * squash];
  });
}

/** How a mark is laid: multiply darkens what is under it, as ink on paper. */
function laying(context: Ink2D, mode: GlobalCompositeOperation, draw: () => void): void {
  context.save();
  context.globalCompositeOperation = mode;
  draw();
  context.restore();
}

export interface BrushAsked {
  readonly colour?: Colour;
  readonly alpha?: number;
  /** How far the brush has run dry by the stroke's end, 0 a loaded brush to 1 bristles alone at its tail. */
  readonly dryness?: number;
  /** The pressure along the stroke, 0 to 1 from its start to its end; a taper at both ends unless said. */
  readonly pressure?: (along: number) => number;
}

const TAPER = (along: number) => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, along))), 0.45);

/** A dry brush's stroke along `line`, `width` pixels at its fullest: a body that swells with the pressure, its edges
 *  ragged, and the bristles' marks beside it, broken where the brush skips over the paper's tooth, more as it dries. */
export function dryBrush(
  context: Ink2D,
  line: readonly Point[],
  width: number,
  random: Random,
  asked: BrushAsked = {},
) {
  const { colour = INK, alpha = 0.94, dryness = 0.35, pressure = TAPER } = asked;
  const laid = resample(line, Math.max(1, width * 0.3));
  if (laid.length < 2) return;
  const normals = normalsOf(laid);
  const seed = Math.floor(random() * 1e6);
  const last = laid.length - 1;
  const half = (index: number, side: number) => {
    const along = index / last;
    const rough = 1 + (smoothNoise(seed + side, index * 0.9) - 0.5) * 0.55;
    const drying = 1 - dryness * Math.max(0, (along - 0.5) / 0.5) * 0.85;
    return (width / 2) * pressure(along) * rough * drying;
  };
  const left = laid.map((point, index): Point => {
    const normal = normals[index] as Point;
    const reach = half(index, 1);
    return [point[0] + normal[0] * reach, point[1] + normal[1] * reach];
  });
  const right = laid.map((point, index): Point => {
    const normal = normals[index] as Point;
    const reach = half(index, 2);
    return [point[0] - normal[0] * reach, point[1] - normal[1] * reach];
  });
  laying(context, 'multiply', () => {
    context.fillStyle = css(colour, alpha);
    trace(context, [...left, ...right.reverse()], true);
    context.fill();
    // The bristles, each its own thread across the stroke's width, skipping more as the brush dries.
    const bristles = Math.max(3, Math.min(14, Math.round(width / 2.2)));
    context.lineCap = 'round';
    for (let bristle = 0; bristle < bristles; bristle++) {
      const across = (bristle / (bristles - 1) - 0.5) * 1.25;
      context.lineWidth = Math.max(0.6, (width / bristles) * between(random, 0.5, 1.1));
      context.strokeStyle = css(colour, alpha * between(random, 0.55, 0.95));
      const skip = seed + 31 * bristle;
      let drawing = false;
      context.beginPath();
      for (let index = 0; index <= last; index++) {
        const along = index / last;
        const dry = dryness * (0.25 + along) + 0.12;
        const inked = smoothNoise(skip, index * 0.45) > dry;
        const point = laid[index] as Point;
        const normal = normals[index] as Point;
        const reach = width * across * pressure(along) * 0.6;
        const [x, y] = [point[0] + normal[0] * reach, point[1] + normal[1] * reach];
        if (inked) context[drawing ? 'lineTo' : 'moveTo'](x, y);
        drawing = inked;
      }
      context.stroke();
    }
  });
}

export interface PenAsked {
  readonly colour?: Colour;
  readonly alpha?: number;
  /** How far the hand trembles, pixels. */
  readonly tremble?: number;
  readonly cap?: CanvasLineCap;
  /** How it is laid: multiply, as ink darkens paper, unless it is light laid over the dark. */
  readonly mode?: GlobalCompositeOperation;
}

/** A pen's line along `line`, `width` pixels: it trembles a little, and the ink thickens and thins as it goes. */
export function pen(context: Ink2D, line: readonly Point[], width: number, random: Random, asked: PenAsked = {}) {
  const { colour = INK, alpha = 0.9, tremble = Math.max(0.4, width * 0.6), cap = 'round', mode = 'multiply' } = asked;
  const seed = Math.floor(random() * 1e6);
  const shaken = wobble(line, tremble, Math.max(6, width * 14), seed);
  if (shaken.length < 2) return;
  laying(context, mode, () => {
    context.lineCap = cap;
    context.lineJoin = 'round';
    context.strokeStyle = css(colour, alpha);
    const run = Math.max(3, Math.round(shaken.length / 6));
    for (let start = 0; start < shaken.length - 1; start += run) {
      context.lineWidth = width * (0.75 + 0.5 * smoothNoise(seed + 7, start / run));
      trace(context, shaken.slice(start, start + run + 1));
      context.stroke();
    }
  });
}

/** The part of the line from `from` to `to` inside `bounds` (left, top, right, bottom), or null where none is. */
function trimmed(from: Point, to: Point, bounds: readonly [number, number, number, number]): [Point, Point] | null {
  let [enter, leave] = [0, 1];
  const [stepX, stepY] = [to[0] - from[0], to[1] - from[1]];
  for (const [step, room] of [
    [-stepX, from[0] - bounds[0]],
    [stepX, bounds[2] - from[0]],
    [-stepY, from[1] - bounds[1]],
    [stepY, bounds[3] - from[1]],
  ] as const) {
    if (step === 0) {
      if (room < 0) return null;
      continue;
    }
    const share = room / step;
    if (step < 0) enter = Math.max(enter, share);
    else leave = Math.min(leave, share);
  }
  if (enter >= leave) return null;
  return [
    [from[0] + stepX * enter, from[1] + stepY * enter],
    [from[0] + stepX * leave, from[1] + stepY * leave],
  ];
}

export interface HatchAsked {
  /** The lines' slant, radians from level. */
  readonly angle: number;
  /** Pixels between lines. */
  readonly spacing: number;
  readonly width?: number;
  readonly colour?: Colour;
  readonly alpha?: number;
  /** How likely a stretch of line is laid at a point, 0 to 1: shading thicker where the shadow deepens. */
  readonly density?: (x: number, y: number) => number;
  /** A second set laid across the first at this slant, where the shadow is deepest. */
  readonly cross?: number;
}

/** Hatching laid inside `shape`: trembling parallel strokes, broken in places, thicker where `density` asks. */
export function hatch(context: Ink2D, shape: readonly Point[], random: Random, asked: HatchAsked): void {
  const xValues = shape.map((point) => point[0]);
  const yValues = shape.map((point) => point[1]);
  const [left, right, top, bottom] = [
    Math.min(...xValues),
    Math.max(...xValues),
    Math.min(...yValues),
    Math.max(...yValues),
  ];
  if (!(right > left && bottom > top)) return;
  const { spacing, width = Math.max(0.7, spacing * 0.22), colour = INK, alpha = 0.7, density = () => 1 } = asked;
  const middle: Point = [(left + right) / 2, (top + bottom) / 2];
  const reach = Math.hypot(right - left, bottom - top) / 2 + spacing;
  context.save();
  trace(context, shape, true);
  context.clip();
  const sets =
    asked.cross === undefined
      ? [[asked.angle, 1]]
      : [
          [asked.angle, 1],
          [asked.cross, 0.55],
        ];
  for (const [angle = 0, weight = 1] of sets) {
    const along: Point = [Math.cos(angle), Math.sin(angle)];
    const across: Point = [-along[1], along[0]];
    for (let offset = -reach; offset <= reach; offset += spacing * between(random, 0.8, 1.2)) {
      const piece = spacing * between(random, 3, 7);
      for (let run = -reach; run < reach; run += piece) {
        const [x, y] = [
          middle[0] + across[0] * offset + along[0] * (run + piece / 2),
          middle[1] + across[1] * offset + along[1] * (run + piece / 2),
        ];
        if (x < left - spacing || x > right + spacing || y < top - spacing || y > bottom + spacing) continue;
        if (random() > density(x, y) * weight) continue;
        const lean = between(random, -0.04, 0.04);
        const [leanX, leanY] = [Math.cos(angle + lean), Math.sin(angle + lean)];
        const half = piece * between(random, 0.38, 0.52);
        const stroke = trimmed(
          [x - leanX * half, y - leanY * half],
          [x + leanX * half, y + leanY * half],
          [left, top, right, bottom],
        );
        if (!stroke) continue;
        pen(context, stroke, width, random, {
          colour,
          alpha: alpha * between(random, 0.6, 1),
          tremble: width * 0.5,
        });
      }
    }
  }
  context.restore();
}

export interface WashAsked {
  readonly alpha?: number;
  /** How many layers it is laid in, each a little off the last. */
  readonly layers?: number;
  /** How many pigment grains settle in the paper's tooth, for each 1000 square pixels. */
  readonly grains?: number;
  /** How much darker its edge dries, 0 none. */
  readonly edge?: number;
  /** A fade across it: full at the first point, none at the second. */
  readonly fade?: readonly [Point, Point];
}

/** A wash of `colour` over `shape`: layered, each layer's rim a little off the last; pigment granulated in the
 *  paper's tooth; and its edge dried darker, as water carries the pigment to where it stops. */
export function wash(context: Ink2D, shape: readonly Point[], colour: Colour, random: Random, asked: WashAsked = {}) {
  const { alpha = 0.45, layers = 3, grains = 6, edge = 0.5, fade } = asked;
  if (shape.length < 3) return;
  const xValues = shape.map((point) => point[0]);
  const yValues = shape.map((point) => point[1]);
  const [left, right, top, bottom] = [
    Math.min(...xValues),
    Math.max(...xValues),
    Math.min(...yValues),
    Math.max(...yValues),
  ];
  const size = Math.max(right - left, bottom - top);
  const paint = (strength: number) => {
    if (!fade) return css(colour, strength);
    const gradient = context.createLinearGradient(fade[0][0], fade[0][1], fade[1][0], fade[1][1]);
    gradient.addColorStop(0, css(colour, strength));
    gradient.addColorStop(1, css(colour, 0));
    return gradient;
  };
  laying(context, 'multiply', () => {
    for (let layer = 0; layer < layers; layer++) {
      const rim = wobble(
        [...shape, shape[0] as Point],
        size * 0.006,
        Math.max(18, size * 0.05),
        Math.floor(random() * 1e6),
      );
      context.fillStyle = paint(alpha / layers);
      trace(context, rim, true);
      context.fill();
      if (edge > 0 && layer === layers - 1) {
        context.strokeStyle = paint(alpha * edge * 0.6);
        context.lineWidth = Math.max(1, size * 0.0025);
        context.stroke();
      }
    }
    if (grains <= 0) return;
    context.save();
    trace(context, shape, true);
    context.clip();
    const count = Math.min(9000, Math.round((((right - left) * (bottom - top)) / 1000) * grains));
    const grain = darker(colour, 0.35);
    for (let index = 0; index < count; index++) {
      const [x, y] = [between(random, left, right), between(random, top, bottom)];
      // Grains settle in clumps, as pigment does in the paper's tooth.
      if (smoothNoise(91, x * 0.05 + smoothNoise(17, y * 0.05) * 3) < 0.4) continue;
      context.fillStyle = css(grain, alpha * between(random, 0.25, 0.6));
      const dot = between(random, 0.6, 1.8);
      context.fillRect(x, y, dot, dot);
    }
    context.restore();
  });
}

/** An ink blot at `middle`, `radius` across, its rim uneven, with the drops thrown off it round it. */
export function blot(context: Ink2D, middle: Point, radius: number, random: Random, colour: Colour = INK): void {
  laying(context, 'multiply', () => {
    context.fillStyle = css(colour, 0.92);
    trace(context, roughRound(middle, radius, 0.32, Math.floor(random() * 1e6)), true);
    context.fill();
    context.fillStyle = css(colour, 0.35);
    trace(context, roughRound(middle, radius * 1.12, 0.36, Math.floor(random() * 1e6)), true);
    context.fill();
    const drops = 4 + Math.floor(random() * 8);
    for (let drop = 0; drop < drops; drop++) {
      const angle = random() * Math.PI * 2;
      const away = radius * between(random, 1.2, 2.6);
      const size = radius * between(random, 0.04, 0.18);
      context.fillStyle = css(colour, between(random, 0.7, 0.95));
      trace(
        context,
        roughRound([middle[0] + Math.cos(angle) * away, middle[1] + Math.sin(angle) * away], size, 0.25, drop),
        true,
      );
      context.fill();
    }
  });
}

/** Spatter flicked from a loaded brush: sprays of dots, more toward the plate's edges, a few large among many fine. */
export function spatter(context: Ink2D, width: number, height: number, random: Random, sprays = 9, colour = INK) {
  const unit = Math.min(width, height);
  laying(context, 'multiply', () => {
    for (let spray = 0; spray < sprays; spray++) {
      // Toward an edge: a side picked, then a short way in from it.
      const side = Math.floor(random() * 4);
      const inward = Math.pow(random(), 2.2) * 0.22;
      const along = random();
      const [x, y] =
        side === 0
          ? [along * width, inward * height]
          : side === 1
            ? [along * width, (1 - inward) * height]
            : side === 2
              ? [inward * width, along * height]
              : [(1 - inward) * width, along * height];
      const spread = unit * between(random, 0.02, 0.08);
      const dots = 8 + Math.floor(random() * 30);
      for (let dot = 0; dot < dots; dot++) {
        const angle = random() * Math.PI * 2;
        const away = spread * Math.pow(random(), 0.7);
        const size = unit * 0.0011 * (1 + 5 * Math.pow(random(), 6));
        const [stepX, stepY] = [x + Math.cos(angle) * away, y + Math.sin(angle) * away];
        if (stepX < 0 || stepY < 0 || stepX > width || stepY > height) continue;
        context.fillStyle = css(colour, between(random, 0.55, 0.95));
        context.beginPath();
        context.ellipse(stepX, stepY, size, size * between(random, 0.7, 1), random() * Math.PI, 0, Math.PI * 2);
        context.fill();
      }
    }
  });
}

/** A solid mass in ink: `shape` filled near black, its contour gone over with the dry brush `width` wide. */
export function inkMass(context: Ink2D, shape: readonly Point[], width: number, random: Random, colour = INK): void {
  laying(context, 'multiply', () => {
    context.fillStyle = css(colour, 0.95);
    trace(context, shape, true);
    context.fill();
  });
  if (width > 0)
    dryBrush(context, [...shape, shape[0] as Point], width, random, { colour, dryness: 0.25, pressure: () => 0.8 });
}

/** Light scraped back out of the ink with a blade, in the paper's own colour: a glint on water, a lit edge. */
export function scrape(context: Ink2D, line: readonly Point[], width: number, random: Random, colour = PARCHMENT) {
  pen(context, line, width, random, { colour, alpha: 0.85, tremble: width * 0.4, mode: 'source-over' });
}

/** A soft glow of `colour` round `middle`, laid with screen, as firelight on wet ink. */
export function glow(context: Ink2D, middle: Point, radius: number, colour: Colour, alpha: number): void {
  context.save();
  context.globalCompositeOperation = 'screen';
  const gradient = context.createRadialGradient(middle[0], middle[1], 0, middle[0], middle[1], radius);
  gradient.addColorStop(0, css(colour, alpha));
  gradient.addColorStop(1, css(colour, 0));
  context.fillStyle = gradient;
  // Only as much as lies on the canvas.
  // The canvas's own size in the drawing's measures, as a layer drawn smaller is scaled to them.
  const scale = context.getTransform?.().a || 1;
  const [width, height] = [(context.canvas?.width ?? Infinity) / scale, (context.canvas?.height ?? Infinity) / scale];
  const [left, top] = [Math.max(0, middle[0] - radius), Math.max(0, middle[1] - radius)];
  const [right, bottom] = [Math.min(width, middle[0] + radius), Math.min(height, middle[1] + radius)];
  if (right > left && bottom > top) context.fillRect(left, top, right - left, bottom - top);
  context.restore();
}
