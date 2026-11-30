// The emblem each kind of place on the island's tiles bears, drawn large on its ground (`islandArt.ts`): shapes laid
// on a mask in a square of the sheet, then shaded as worked metal lit from the top left (a bevel at each edge, a
// gradient across each face, an outline round it), in its tier's metal, and laid over the ground at an opacity that
// fades toward its foot, so it sinks into the ground under the tile's words.
import { disc, dot, line, makeSheet, patternOn, shape, type Sheet } from '../art/sheet.ts';

/** The kinds of emblem: the port's anchor, the Playlist's crest, a patrol zone's peaks under a pennant, an Elite
 *  Dungeon's door under its chevron between braziers, and a region's dungeon's door. */
export type Emblem = 'port' | 'playlist' | 'patrol' | 'elite' | 'dungeon';

/** A metal's ramp: its outline, shade, body, lit face and highlight. */
type Ramp = readonly [string, string, string, string, string];
/** Each tier's metal (steel for Normal, gold for Elite, violet for Abyss, as the frames' tones), and the brass of a
 *  place of no tier. */
export const METALS: readonly Ramp[] = [
  ['#0b0e13', '#3e4a5c', '#7a889c', '#b4c0d0', '#e4ecf4'],
  ['#140d04', '#6a4410', '#c08a2e', '#f0c060', '#fff0c0'],
  ['#0d0814', '#3e2a62', '#7a5aae', '#b48ae8', '#e6d8ff'],
];
export const BRASS: Ramp = ['#120e0a', '#5e3f17', '#a8783a', '#e0b060', '#f6dc9c'];

/** What a cell of the mask is: worked metal, its face turned from the light, a dark opening, a joint cut in the metal,
 *  snow, a light (a gem, a chevron, a pennant) and fire. */
const [METAL, SHADED, VOID, JOINT, SNOW, LIGHT, FIRE] = ['m', 's', 'v', 'j', 'w', 'l', 'f'];
const SOLID = new Set([METAL, SHADED, SNOW, LIGHT, FIRE]);
/** Fire's own inks, whatever the metal: its edge, its body and its heart. */
const FLAME = ['#c0501a', '#f09a30', '#ffe28a'] as const;

/** Drawing in the emblem's own square: shares of its side from its top left. */
interface Pen {
  readonly mask: Sheet;
  readonly at: (x: number, y: number) => [number, number];
  readonly side: number;
}
const poly = (pen: Pen, corners: readonly (readonly [number, number])[], ink: string) =>
  shape(
    pen.mask,
    corners.map(([x, y]) => pen.at(x, y)),
    ink,
  );
const round = (pen: Pen, x: number, y: number, reach: number, ink: string) =>
  disc(pen.mask, ...pen.at(x, y), reach * pen.side, reach * pen.side, ink);
const rect = (pen: Pen, left: number, top: number, right: number, bottom: number, ink: string) =>
  poly(
    pen,
    [
      [left, top],
      [right, top],
      [right, bottom],
      [left, bottom],
    ],
    ink,
  );
const cut = (pen: Pen, fromX: number, fromY: number, toX: number, toY: number, ink = JOINT) =>
  line(pen.mask, ...pen.at(fromX, fromY), ...pen.at(toX, toY), ink);
/** The cells between `inner` and `outer` from (`x`, `y`) whose bearing (radians, 0 east, clockwise as y runs down)
 *  `keep` keeps. */
function ring(
  pen: Pen,
  [x, y]: readonly [number, number],
  [inner, outer]: readonly [number, number],
  ink: string,
  keep: (bearing: number) => boolean = () => true,
) {
  const [middleX, middleY] = pen.at(x, y);
  const reach = Math.ceil(outer * pen.side);
  for (let row = -reach; row <= reach; row++)
    for (let column = -reach; column <= reach; column++) {
      const away = Math.hypot(column, row) / pen.side;
      if (away >= inner && away <= outer && keep(Math.atan2(row, column)))
        dot(pen.mask, middleX + column, middleY + row, ink);
    }
}

/** The port's anchor: a ring at its head, its stock across, its shank, and its arms curving up to their flukes. */
function anchor(pen: Pen): void {
  ring(pen, [0.5, 0.12], [0.045, 0.095], METAL);
  rect(pen, 0.26, 0.24, 0.74, 0.31, METAL);
  round(pen, 0.26, 0.275, 0.04, METAL);
  round(pen, 0.74, 0.275, 0.04, METAL);
  rect(pen, 0.455, 0.2, 0.545, 0.86, METAL);
  rect(pen, 0.5, 0.31, 0.545, 0.82, SHADED);
  ring(pen, [0.5, 0.52], [0.3, 0.38], METAL, (bearing) => bearing > 0.25 && bearing < Math.PI - 0.25);
  poly(
    pen,
    [
      [0.08, 0.5],
      [0.26, 0.64],
      [0.13, 0.68],
    ],
    METAL,
  );
  poly(
    pen,
    [
      [0.92, 0.5],
      [0.87, 0.68],
      [0.74, 0.64],
    ],
    METAL,
  );
  round(pen, 0.5, 0.88, 0.05, METAL);
}

/** The Playlist's crest: a shield, its dark field bearing two chevrons, a gem at its head. */
function crest(pen: Pen): void {
  const shield = [
    [0.15, 0.06],
    [0.85, 0.06],
    [0.85, 0.5],
    [0.79, 0.66],
    [0.67, 0.8],
    [0.5, 0.94],
    [0.33, 0.8],
    [0.21, 0.66],
    [0.15, 0.5],
  ] as const;
  poly(pen, shield, METAL);
  const inset = (scale: number) => shield.map(([x, y]) => [0.5 + (x - 0.5) * scale, 0.5 + (y - 0.5) * scale] as const);
  poly(pen, inset(0.8), VOID);
  const chevron = (top: number, wide: number) =>
    poly(
      pen,
      [
        [0.5 - wide, top + wide * 0.95],
        [0.5, top],
        [0.5 + wide, top + wide * 0.95],
        [0.5 + wide, top + wide * 0.95 + 0.09],
        [0.5, top + 0.09],
        [0.5 - wide, top + wide * 0.95 + 0.09],
      ],
      METAL,
    );
  chevron(0.3, 0.17);
  chevron(0.48, 0.23);
  round(pen, 0.5, 0.17, 0.045, LIGHT);
}

/** A patrol zone's peaks: a great one and a lesser before it, under snow, a pennant on the summit, on a line of
 *  ground. */
function peaks(pen: Pen): void {
  poly(
    pen,
    [
      [0.03, 0.9],
      [0.4, 0.17],
      [0.76, 0.9],
    ],
    METAL,
  );
  poly(
    pen,
    [
      [0.4, 0.17],
      [0.76, 0.9],
      [0.47, 0.9],
    ],
    SHADED,
  );
  poly(
    pen,
    [
      [0.4, 0.17],
      [0.51, 0.38],
      [0.46, 0.35],
      [0.41, 0.41],
      [0.36, 0.33],
      [0.3, 0.37],
    ],
    SNOW,
  );
  poly(
    pen,
    [
      [0.43, 0.9],
      [0.7, 0.42],
      [0.98, 0.9],
    ],
    METAL,
  );
  poly(
    pen,
    [
      [0.7, 0.42],
      [0.98, 0.9],
      [0.74, 0.9],
    ],
    SHADED,
  );
  poly(
    pen,
    [
      [0.7, 0.42],
      [0.77, 0.54],
      [0.73, 0.52],
      [0.69, 0.57],
      [0.65, 0.51],
      [0.63, 0.54],
    ],
    SNOW,
  );
  cut(pen, 0.43, 0.9, 0.7, 0.42);
  rect(pen, 0.395, 0.03, 0.41, 0.18, METAL);
  poly(
    pen,
    [
      [0.41, 0.03],
      [0.58, 0.075],
      [0.41, 0.12],
    ],
    LIGHT,
  );
  rect(pen, 0.01, 0.9, 0.99, 0.94, METAL);
}

/** A dungeon's door: a stone arch, its voussoirs and keystone cut, its jambs coursed, the dark within lit from below,
 *  and its step; within the square's share `[left, top, side]`. */
function door(pen: Pen, [left, top, side]: readonly [number, number, number] = [0, 0, 1]): void {
  const into: Pen = { ...pen, at: (x, y) => pen.at(left + x * side, top + y * side), side: pen.side * side };
  const head: readonly [number, number] = [0.5, 0.44];
  rect(into, 0.16, 0.44, 0.84, 0.92, METAL);
  ring(into, head, [0, 0.34], METAL, (bearing) => bearing <= 0);
  rect(into, 0.32, 0.46, 0.68, 0.92, VOID);
  ring(into, [0.5, 0.46], [0, 0.18], VOID, (bearing) => bearing <= 0);
  // The voussoirs' joints, from the opening out across the arch.
  for (const bearing of [0.2, 0.4, 0.6, 0.8].map((share) => -Math.PI * share)) {
    const [across, down] = [Math.cos(bearing), Math.sin(bearing)];
    cut(into, 0.5 + across * 0.19, 0.44 + down * 0.19, 0.5 + across * 0.34, 0.44 + down * 0.34);
  }
  for (const [row, step] of [
    [0.58, 0.24],
    [0.72, 0.2],
    [0.86, 0.25],
  ] as const) {
    cut(into, 0.16, row, 0.32, row);
    cut(into, 0.68, row, 0.84, row);
    cut(into, step, row, step, row + 0.14);
    cut(into, 1 - step, row, 1 - step, row + 0.14);
  }
  poly(
    into,
    [
      [0.44, 0.09],
      [0.56, 0.09],
      [0.54, 0.26],
      [0.46, 0.26],
    ],
    SNOW,
  );
  rect(into, 0.08, 0.92, 0.92, 0.98, METAL);
}

/** An Elite Dungeon's door, under a chevron and between two braziers. */
function eliteDoor(pen: Pen): void {
  door(pen, [0.12, 0.19, 0.76]);
  poly(
    pen,
    [
      [0.28, 0.2],
      [0.5, 0.04],
      [0.72, 0.2],
      [0.72, 0.28],
      [0.5, 0.12],
      [0.28, 0.28],
    ],
    LIGHT,
  );
  // Each brazier: a bowl on three legs, its fire in tongues over the rim.
  for (const x of [0.1, 0.9]) {
    cut(pen, x, 0.7, x, 0.94, METAL);
    cut(pen, x, 0.74, x - 0.06, 0.94, METAL);
    cut(pen, x, 0.74, x + 0.06, 0.94, METAL);
    ring(pen, [x, 0.62], [0, 0.09], METAL, (bearing) => bearing >= 0);
    rect(pen, x - 0.09, 0.6, x + 0.09, 0.63, METAL);
    poly(
      pen,
      [
        [x - 0.075, 0.6],
        [x - 0.07, 0.53],
        [x - 0.04, 0.49],
        [x - 0.03, 0.53],
        [x - 0.005, 0.42],
        [x + 0.025, 0.48],
        [x + 0.035, 0.38],
        [x + 0.065, 0.5],
        [x + 0.075, 0.6],
      ],
      FIRE,
    );
  }
}

const DRAWN: Readonly<Record<Emblem, (pen: Pen) => void>> = {
  port: anchor,
  playlist: crest,
  patrol: peaks,
  elite: eliteDoor,
  dungeon: door,
};

/** How opaque the emblem stands at its head and at its foot. */
const OPACITY = { head: 0.72, foot: 0.22 } as const;

/** A colour `share` of the way from `from` to `to`. */
function mix(from: string, to: string, share: number): string {
  const [one, other] = [Number.parseInt(from.slice(1), 16), Number.parseInt(to.slice(1), 16)];
  const channel = (shift: number) => {
    const [a, b] = [(one >> shift) & 255, (other >> shift) & 255];
    return Math.round(a + (b - a) * share);
  };
  return `#${((channel(16) << 16) | (channel(8) << 8) | channel(0)).toString(16).padStart(6, '0')}`;
}

/** Lays `emblem` on `sheet` in `metal`, its square `side` texels with its middle at (`x`, `y`). */
export function emblemOn(
  sheet: Sheet,
  emblem: Emblem,
  metal: Ramp,
  [x, y]: readonly [number, number],
  side: number,
): void {
  const [left, top] = [Math.round(x - side / 2), Math.round(y - side / 2)];
  const mask = makeSheet(sheet.width, sheet.height);
  DRAWN[emblem]({ mask, at: (across, down) => [left + across * side, top + down * side], side });
  const kind = (column: number, row: number) =>
    column < 0 || row < 0 || column >= mask.width || row >= mask.height
      ? ''
      : (mask.cells[row * mask.width + column] ?? '');
  const [outline, shade, body, lit, high] = metal;
  for (let row = 0; row < sheet.height; row++)
    for (let column = 0; column < sheet.width; column++) {
      const here = kind(column, row);
      const solid = (across: number, down: number) =>
        SOLID.has(kind(column + across, row + down)) || kind(column + across, row + down) === JOINT;
      let ink = '';
      if (here === '') {
        const near = [-1, 0, 1].some((down) => [-1, 0, 1].some((across) => solid(across, down)));
        if (near) ink = outline;
      } else if (here === JOINT) ink = shade;
      else if (here === VOID) {
        // Dark within, lit from below.
        const below = Math.min(1, Math.max(0, (row - top - side * 0.55) / (side * 0.4)));
        ink = patternOn(column, row, below * 0.75) ? shade : outline;
      } else {
        // A bevel at each edge, lit at its top and left, and a face shaded from its top left to its foot and right.
        const open = (across: number, down: number) => !solid(across, down);
        const slope = ((column - left) / side + (row - top) / side) / 2;
        const turned = here === SHADED ? 1 : 0;
        if (here === FIRE) {
          // Hottest low in the flame, its tongues cooling to its edge.
          const edge = open(0, -1) || open(-1, 0) || open(1, 0);
          ink = edge ? FLAME[0] : patternOn(column, row, ((row - top) / side - 0.4) * 4) ? FLAME[2] : FLAME[1];
        } else if (here === LIGHT) ink = open(0, -1) || open(-1, 0) ? high : patternOn(column, row, slope) ? lit : high;
        else if (here === SNOW) ink = open(0, 1) || open(1, 0) ? lit : patternOn(column, row, slope * 0.6) ? lit : high;
        else if (open(0, -1) || open(-1, 0)) ink = turned ? body : high;
        else if (open(0, 1) || open(1, 0)) ink = shade;
        else {
          const tones = turned ? [body, shade] : [lit, body];
          ink = patternOn(column, row, Math.min(1, slope * 1.3 - 0.15)) ? (tones[1] ?? body) : (tones[0] ?? body);
        }
      }
      if (!ink) continue;
      const fade = OPACITY.head + (OPACITY.foot - OPACITY.head) * Math.min(1, Math.max(0, (row - top) / side));
      const under = sheet.cells[row * sheet.width + column] || outline;
      sheet.cells[row * sheet.width + column] = mix(under, ink, fade);
    }
}
