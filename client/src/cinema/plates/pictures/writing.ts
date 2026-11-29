// A clerk's hand as the plates write it: no words anyone could read, but a hand's shape, loops and strokes along a
// line with tall letters looped up and some dropped below, a capital at a name's start; and figures in columns, each
// from a clerk's own strokes for it.
import { between, type Point, type Random } from '../inkKit.ts';
import { smoothed } from '../shapes.ts';

/** Each figure's strokes in a box a unit across and up, as a clerk writes them. */
const DIGITS: readonly (readonly Point[])[][] = [
  [
    [
      [0.5, 0],
      [0.15, 0.3],
      [0.2, 0.8],
      [0.6, 1],
      [0.85, 0.6],
      [0.7, 0.1],
      [0.5, 0],
    ],
  ],
  [
    [
      [0.3, 0.8],
      [0.6, 1],
      [0.55, 0],
    ],
  ],
  [
    [
      [0.15, 0.8],
      [0.5, 1],
      [0.8, 0.75],
      [0.2, 0],
      [0.9, 0.05],
    ],
  ],
  [
    [
      [0.2, 0.9],
      [0.75, 0.9],
      [0.4, 0.55],
      [0.8, 0.35],
      [0.55, 0],
      [0.15, 0.1],
    ],
  ],
  [
    [
      [0.6, 0],
      [0.65, 1],
      [0.1, 0.35],
      [0.9, 0.35],
    ],
  ],
  [
    [
      [0.8, 1],
      [0.25, 1],
      [0.2, 0.55],
      [0.7, 0.55],
      [0.75, 0.1],
      [0.2, 0.05],
    ],
  ],
  [
    [
      [0.75, 0.95],
      [0.25, 0.5],
      [0.3, 0.05],
      [0.75, 0.15],
      [0.7, 0.45],
      [0.3, 0.4],
    ],
  ],
  [
    [
      [0.15, 1],
      [0.85, 1],
      [0.35, 0],
    ],
  ],
  [
    [
      [0.5, 0.5],
      [0.2, 0.75],
      [0.5, 1],
      [0.8, 0.75],
      [0.5, 0.5],
      [0.15, 0.2],
      [0.5, 0],
      [0.85, 0.2],
      [0.5, 0.5],
    ],
  ],
  [
    [
      [0.75, 0.6],
      [0.3, 0.6],
      [0.3, 0.95],
      [0.75, 0.9],
      [0.7, 0],
    ],
  ],
];

/** A run of handwriting from `from`, `long` across and `size` high on its line: words of loops and strokes, tall
 *  letters looped up, some dropped below, a capital at a name's start. */
export function script(from: Point, long: number, size: number, random: Random, capital: boolean): Point[][] {
  const words: Point[][] = [];
  let x = from[0];
  let first = capital;
  while (x < from[0] + long) {
    const letters = 2 + Math.floor(random() * 7);
    const word: Point[] = [];
    if (first) {
      word.push(
        [x, from[1]],
        [x + size * 0.2, from[1] - size * 1.6],
        [x + size * 0.5, from[1] - size * 1.2],
        [x + size * 0.1, from[1] - size * 0.2],
      );
      first = false;
    }
    for (let letter = 0; letter < letters; letter++) {
      const kind = random();
      const spot = x + size * 0.6 + letter * size * 0.55;
      if (spot > from[0] + long) break;
      if (kind < 0.18)
        word.push(
          [spot, from[1]],
          [spot + size * 0.1, from[1] - size * 1.4],
          [spot + size * 0.25, from[1] - size * 1.2],
          [spot + size * 0.2, from[1]],
        );
      else if (kind < 0.3)
        word.push(
          [spot, from[1]],
          [spot + size * 0.15, from[1] + size * 0.9],
          [spot - size * 0.05, from[1] + size * 0.7],
          [spot + size * 0.25, from[1] - size * 0.2],
        );
      else
        word.push(
          [spot, from[1]],
          [spot + size * 0.15, from[1] - size * 0.55],
          [spot + size * 0.3, from[1] - size * 0.1],
          [spot + size * 0.4, from[1] - size * 0.5],
        );
    }
    if (word.length > 1) words.push(smoothed(word, 2, true));
    x += size * (0.6 + letters * 0.55) + size * between(random, 0.5, 1.1);
  }
  return words;
}

/** A sum in figures from `from`, `count` of them, `size` high. */
export function figures(from: Point, count: number, size: number, random: Random): Point[][] {
  const strokesOf: Point[][] = [];
  for (let place = 0; place < count; place++) {
    const glyph = DIGITS[Math.floor(random() * DIGITS.length)] ?? [];
    const left = from[0] + place * size * 0.75;
    for (const line of glyph)
      strokesOf.push(
        line.map(([uShare, vShare]): Point => [
          left + uShare * size * 0.6 + (1 - vShare) * size * 0.12,
          from[1] - vShare * size,
        ]),
      );
  }
  return strokesOf;
}
