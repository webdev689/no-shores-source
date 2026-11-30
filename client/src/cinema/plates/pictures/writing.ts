// A clerk's hand as the plates write it: no words anyone could read, but a hand's shape, loops and strokes along a
// line with tall letters looped up and some dropped below, a capital at a name's start; and figures in columns, each
// from a clerk's own strokes for it.
import { between, type Point, type Random } from '../inkKit.ts';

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
  const base = from[1];
  // One stroke of the pen from the line up (or down) and back to it, `wide` along: a hump for a small letter, a loop
  // where it climbs (or drops) far enough that the pen turns back on itself, all leaning forward as a hand writes.
  const stroke = (word: Point[], x: number, wide: number, reach: number, loop: number) => {
    for (let step = 1; step <= 10; step++) {
      const turn = (step / 10) * Math.PI * 2;
      const y = base - reach * (1 - Math.cos(turn)) * 0.5;
      word.push([x + wide * (step / 10) + Math.sin(turn) * wide * loop + (base - y) * 0.35, y]);
    }
  };
  let x = from[0];
  let first = capital;
  while (x < from[0] + long) {
    const letters = 2 + Math.floor(random() * 7);
    const word: Point[] = [[x, base]];
    let pen = x;
    if (first) {
      stroke(word, pen, size * 0.7, size * 1.7, 0.3);
      pen += size * 0.7;
      first = false;
    }
    for (let letter = 0; letter < letters; letter++) {
      if (pen + size * 0.55 > from[0] + long) break;
      const kind = random();
      const wide = size * between(random, 0.42, 0.6);
      // Tall letters looped up, some dropped below the line, the rest small humps of the hand's own height.
      if (kind < 0.18) stroke(word, pen, wide, size * between(random, 1.3, 1.6), 0.26);
      else if (kind < 0.3) stroke(word, pen, wide, -size * between(random, 0.8, 1), 0.26);
      else stroke(word, pen, wide, size * between(random, 0.45, 0.62), between(random, 0.04, 0.12));
      pen += wide;
    }
    if (word.length > 1) words.push(word);
    x = pen + size * between(random, 0.5, 1.1);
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
