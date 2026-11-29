// The paper a plate is drawn on: the chart's parchment, mottled and darkened toward its edges by handling, foxed with
// rust spots, ringed where a cup stood, its fibres and tooth showing; a torn edge where the sheet is torn. Laid first,
// so every ink and wash after it darkens it as ink darkens paper.
import {
  between,
  type Colour,
  css,
  darker,
  type Ink2D,
  PARCHMENT,
  type Point,
  type Random,
  roughRound,
  trace,
} from './inkKit.ts';
import { smoothNoise } from '../seeded.ts';

const FOX: Colour = [138, 88, 42];
const STAIN: Colour = [120, 86, 46];

export interface PaperAsked {
  readonly colour?: Colour;
  /** How heavily handled it is, 0 to 1: its mottling, edges and foxing. */
  readonly age?: number;
  /** How many cup rings stand on it. */
  readonly rings?: number;
}

/** Fills the square `radius` round `middle`, as much of it as lies on the sheet. */
function onSheet(context: Ink2D, width: number, height: number, middle: Point, radius: number): void {
  const [left, top] = [Math.max(0, middle[0] - radius), Math.max(0, middle[1] - radius)];
  const [right, bottom] = [Math.min(width, middle[0] + radius), Math.min(height, middle[1] + radius)];
  if (right > left && bottom > top) context.fillRect(left, top, right - left, bottom - top);
}

/** Lays the paper over the whole of the plate. */
export function paper(context: Ink2D, width: number, height: number, random: Random, asked: PaperAsked = {}): void {
  const { colour = PARCHMENT, age = 0.6, rings = 0 } = asked;
  const unit = Math.min(width, height);
  context.save();
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = css(colour);
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = 'multiply';
  // Mottling: broad soft clouds of a darker tone, as the sheet browned unevenly.
  for (let cloud = 0; cloud < 26; cloud++) {
    const [x, y] = [random() * width, random() * height];
    const radius = unit * between(random, 0.12, 0.45);
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, css(darker(colour, 0.18), 0.12 * age));
    gradient.addColorStop(1, css(darker(colour, 0.18), 0));
    context.fillStyle = gradient;
    onSheet(context, width, height, [x, y], radius);
  }
  // Darker toward every edge, where hands held it.
  const edge = unit * 0.22;
  for (const [fromX, fromY, toX, toY] of [
    [0, 0, edge, 0],
    [width, 0, width - edge, 0],
    [0, 0, 0, edge],
    [0, height, 0, height - edge],
  ] as const) {
    const gradient = context.createLinearGradient(fromX, fromY, toX, toY);
    gradient.addColorStop(0, css(STAIN, 0.42 * age));
    gradient.addColorStop(1, css(STAIN, 0));
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  }
  // Foxing: rust spots in loose clusters, a dark speck in each.
  for (let cluster = 0; cluster < Math.round(8 * age) + 2; cluster++) {
    const [x, y] = [random() * width, random() * height];
    for (let spot = 0; spot < 4 + Math.floor(random() * 10); spot++) {
      const spot: Point = [x + between(random, -1, 1) * unit * 0.06, y + between(random, -1, 1) * unit * 0.06];
      const radius = unit * between(random, 0.002, 0.012);
      const gradient = context.createRadialGradient(spot[0], spot[1], 0, spot[0], spot[1], radius);
      gradient.addColorStop(0, css(darker(FOX, 0.3), between(random, 0.35, 0.6)));
      gradient.addColorStop(0.4, css(FOX, 0.22));
      gradient.addColorStop(1, css(FOX, 0));
      context.fillStyle = gradient;
      onSheet(context, width, height, spot, radius);
    }
  }
  // Cup rings: a pale stain inside, its rim dried darker and broken.
  for (let ring = 0; ring < rings; ring++) {
    const middle: Point = [between(random, 0.15, 0.85) * width, between(random, 0.15, 0.85) * height];
    const radius = unit * between(random, 0.06, 0.11);
    const rim = roughRound(middle, radius, 0.04, Math.floor(random() * 1e6));
    context.fillStyle = css(STAIN, 0.06);
    trace(context, rim, true);
    context.fill();
    context.strokeStyle = css(STAIN, 0.3);
    context.lineWidth = unit * 0.003;
    trace(context, rim.slice(0, Math.floor(rim.length * between(random, 0.6, 0.95))));
    context.stroke();
  }
  // Fibres: faint short hairs laid every way in the sheet.
  context.lineWidth = Math.max(0.5, unit * 0.0008);
  for (let fibre = 0; fibre < 500; fibre++) {
    const [x, y] = [random() * width, random() * height];
    const angle = random() * Math.PI;
    const length = unit * between(random, 0.004, 0.018);
    context.strokeStyle = css(darker(colour, 0.25), between(random, 0.05, 0.14));
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(
      x + Math.cos(angle) * length * 0.5 + between(random, -1, 1) * length * 0.2,
      y + Math.sin(angle) * length * 0.5,
      x + Math.cos(angle) * length,
      y + Math.sin(angle) * length,
    );
    context.stroke();
  }
  context.restore();
  tooth(context, width, height, random);
}

/** The paper's tooth: each pixel a little lighter or darker, so a flat wash shows the grain under it. */
function tooth(context: Ink2D, width: number, height: number, random: Random): void {
  // Its own pixels, which a canvas drawn at a smaller scale has fewer of than the plate.
  const [canvasWide, canvasTall] = [context.canvas?.width ?? Infinity, context.canvas?.height ?? Infinity];
  const wide = Math.max(1, Math.floor(Math.min(width, canvasWide)));
  const tall = Math.max(1, Math.floor(Math.min(height, canvasTall)));
  const image = context.getImageData(0, 0, wide, tall);
  const { data } = image;
  let state = Math.floor(random() * 4_294_967_296) >>> 0;
  for (let index = 0; index < data.length; index += 4) {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    const shift = ((state >>> 24) / 255 - 0.5) * 14;
    data[index] = (data[index] ?? 0) + shift;
    data[index + 1] = (data[index + 1] ?? 0) + shift;
    data[index + 2] = (data[index + 2] ?? 0) + shift * 0.8;
  }
  context.putImageData(image, 0, 0);
}

/** The sheet torn `inset` of the plate in from its edges: past the tear, `beyond` (the dark it lies on), or nothing
 *  where it is null, so what lies under the sheet shows; along it, the torn fibres, paler, then a browned rim. */
export function tornEdge(
  context: Ink2D,
  width: number,
  height: number,
  random: Random,
  inset: number,
  beyond: Colour | null,
) {
  const seed = Math.floor(random() * 1e6);
  const step = Math.max(3, Math.min(width, height) * 0.004);
  const rim: Point[] = [];
  const side = (from: Point, to: Point, salt: number) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [stepX, stepY] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    for (let along = 0; along < length; along += step) {
      const tear =
        (smoothNoise(seed + salt, along / (inset * 4)) - 0.5) * inset * 1.5 +
        (smoothNoise(seed + salt + 1, along / (inset * 0.7)) - 0.5) * inset * 0.45 +
        (smoothNoise(seed + salt + 2, along / (step * 2.5)) - 0.5) * step * 1.6;
      rim.push([from[0] + stepX * along - stepY * tear, from[1] + stepY * along + stepX * tear]);
    }
  };
  side([inset, inset], [width - inset, inset], 1);
  side([width - inset, inset], [width - inset, height - inset], 2);
  side([width - inset, height - inset], [inset, height - inset], 3);
  side([inset, height - inset], [inset, inset], 4);
  context.save();
  context.strokeStyle = css(darker(PARCHMENT, 0.45), 0.5);
  context.lineWidth = inset * 0.5;
  trace(context, rim, true);
  context.globalCompositeOperation = 'multiply';
  context.stroke();
  context.globalCompositeOperation = 'source-over';
  context.strokeStyle = css([236, 226, 200], 0.9);
  context.lineWidth = Math.max(1, step * 0.7);
  context.stroke();
  context.beginPath();
  context.rect(0, 0, width, height);
  for (const [index, point] of [...rim].reverse().entries()) context[index ? 'lineTo' : 'moveTo'](point[0], point[1]);
  context.closePath();
  if (!beyond) context.globalCompositeOperation = 'destination-out';
  context.fillStyle = css(beyond ?? [0, 0, 0]);
  context.fill('evenodd');
  context.restore();
}
