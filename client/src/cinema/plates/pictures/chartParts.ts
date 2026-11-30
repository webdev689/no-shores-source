// What an old chart is drawn with besides its coasts: the compass rose, its points each a kite half inked and half
// washed, ringed and ticked; and the rhumb lines it throws across the whole sheet, the eight winds heavier than the
// rest.
import {
  CHART_INK,
  css,
  darker,
  INK,
  type Ink2D,
  pen,
  PARCHMENT,
  type Point,
  type Random,
  trace,
  WASH,
} from '../inkKit.ts';

/** Thirty-two rhumb lines from `middle` out to the edge of `sheet` (left, top, right, bottom), the eight winds
 *  heavier, at `strength`. */
export function rhumbLines(
  context: Ink2D,
  middle: Point,
  sheet: readonly [number, number, number, number],
  unit: number,
  random: Random,
  strength = 1,
) {
  const [left, top, right, bottom] = sheet;
  for (let line = 0; line < 32; line++) {
    const angle = (line / 32) * Math.PI * 2;
    const wind = line % 4 === 0;
    const [stepX, stepY] = [Math.cos(angle), Math.sin(angle)];
    const reach = Math.min(
      stepX > 1e-9 ? (right - middle[0]) / stepX : stepX < -1e-9 ? (left - middle[0]) / stepX : Infinity,
      stepY > 1e-9 ? (bottom - middle[1]) / stepY : stepY < -1e-9 ? (top - middle[1]) / stepY : Infinity,
    );
    if (!(reach > 0)) continue;
    const end: Point = [middle[0] + stepX * reach, middle[1] + stepY * reach];
    pen(context, [middle, end], unit * (wind ? 0.0011 : 0.0007), random, {
      colour: line % 2 ? WASH.umber : CHART_INK,
      alpha: (wind ? 0.5 : 0.3) * strength,
      tremble: unit * 0.0005,
    });
  }
}

/** One point of the rose: a kite toward `angle`, `length` long, its one half inked and the other washed. */
function roseKite(context: Ink2D, middle: Point, angle: number, length: number, unit: number, random: Random): void {
  const tip: Point = [middle[0] + Math.cos(angle) * length, middle[1] + Math.sin(angle) * length];
  const side = length * 0.16;
  const rise = length * 0.18;
  const base = (turn: number): Point => [
    middle[0] + Math.cos(angle) * rise + Math.cos(angle + turn) * side,
    middle[1] + Math.sin(angle) * rise + Math.sin(angle + turn) * side,
  ];
  const [left, right] = [base(-Math.PI / 2), base(Math.PI / 2)];
  context.save();
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = css(darker(PARCHMENT, 0.06));
  trace(context, [middle, left, tip], true);
  context.fill();
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = css(WASH.sepia, 0.4);
  context.fill();
  context.fillStyle = css(INK, 0.92);
  trace(context, [middle, tip, right], true);
  context.fill();
  context.restore();
  pen(context, [middle, left, tip, right, middle], unit * 0.0014, random, { colour: INK, tremble: unit * 0.0004 });
}

/** A ring of `radius` round `middle`, in pen. */
function ring(context: Ink2D, middle: Point, radius: number, width: number, random: Random): void {
  const points = Array.from({ length: 73 }, (_none, index): Point => {
    const angle = (index / 72) * Math.PI * 2;
    return [middle[0] + Math.cos(angle) * radius, middle[1] + Math.sin(angle) * radius];
  });
  pen(context, points, width, random, { colour: CHART_INK, tremble: width * 0.3 });
}

/** The compass rose at `middle`, `radius` to the tips of its cardinal points: two rings ticked between, then the
 *  sixteen lesser points, the four between the winds, and the four winds over them, north the longest. */
export function compassRose(context: Ink2D, middle: Point, radius: number, unit: number, random: Random): void {
  context.save();
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = css(PARCHMENT, 0.55);
  context.beginPath();
  context.arc(middle[0], middle[1], radius * 0.8, 0, Math.PI * 2);
  context.fill();
  context.restore();
  ring(context, middle, radius * 0.8, unit * 0.0018, random);
  ring(context, middle, radius * 0.72, unit * 0.0011, random);
  for (let tick = 0; tick < 64; tick++) {
    const angle = (tick / 64) * Math.PI * 2;
    const inner = radius * (tick % 2 ? 0.75 : 0.72);
    pen(
      context,
      [
        [middle[0] + Math.cos(angle) * inner, middle[1] + Math.sin(angle) * inner],
        [middle[0] + Math.cos(angle) * radius * 0.8, middle[1] + Math.sin(angle) * radius * 0.8],
      ],
      unit * 0.0009,
      random,
      { colour: CHART_INK },
    );
  }
  const north = -Math.PI / 2;
  for (let point = 0; point < 16; point++)
    roseKite(context, middle, north + Math.PI / 16 + (point / 16) * Math.PI * 2, radius * 0.48, unit, random);
  for (let point = 0; point < 4; point++)
    roseKite(context, middle, north + Math.PI / 4 + (point / 4) * Math.PI * 2, radius * 0.7, unit, random);
  for (let point = 0; point < 4; point++)
    roseKite(context, middle, north + (point / 4) * Math.PI * 2, radius * (point === 0 ? 1.15 : 1), unit, random);
  // North's mark past its tip: a small lozenge, as old charts set their lily there.
  const tip: Point = [middle[0], middle[1] - radius * 1.15];
  const size = radius * 0.06;
  context.save();
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = css(INK, 0.9);
  trace(
    context,
    [
      [tip[0], tip[1] - size * 2.4],
      [tip[0] + size, tip[1] - size * 1.1],
      [tip[0], tip[1]],
      [tip[0] - size, tip[1] - size * 1.1],
    ],
    true,
  );
  context.fill();
  context.beginPath();
  context.arc(middle[0], middle[1], radius * 0.035, 0, Math.PI * 2);
  context.fill();
  context.restore();
}
