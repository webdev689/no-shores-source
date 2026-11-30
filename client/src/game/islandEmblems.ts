// The emblem each kind of place on the island's tiles bears, drawn large on its ground (`islandArt.ts`): shapes laid
// on a mask in a square of the sheet, then shaded as worked metal lit from the top left (a bevel at each edge, a
// gradient across each face, an outline round it), in its tier's metal, and laid over the ground at an opacity that
// fades toward its foot, so it sinks into the ground under the tile's words.
import { disc, dot, line, makeSheet, patternOn, shape, type Sheet } from '../art/sheet.ts';

/** The kinds of emblem: the port's anchor, the Playlist's crest, a patrol zone's snowy peaks and pennant, an Elite
 *  Dungeon's door under its chevron between braziers, a region's dungeon's door, the outposts' banner over a palisade,
 *  and the story's open book. */
export type Emblem = 'port' | 'playlist' | 'patrol' | 'elite' | 'dungeon' | 'outpost' | 'story';

/** A metal's ramp: its outline, shade, body, lit face and highlight. */
type Ramp = readonly [string, string, string, string, string];
/** Each tier's metal (steel for Normal, gold for Elite, violet for Abyss, as the frames' tones), and the bronze of a
 *  place of no tier, duller than the Elite's gold so the two tell apart. */
export const METALS: readonly Ramp[] = [
  ['#0b0e13', '#3e4a5c', '#7a889c', '#b4c0d0', '#e4ecf4'],
  ['#140d02', '#7a4c08', '#d0961e', '#ffc840', '#fff0b0'],
  ['#0d0814', '#3e2a62', '#7a5aae', '#b48ae8', '#e6d8ff'],
];
export const BRASS: Ramp = ['#120e0a', '#54402a', '#8a7458', '#bca482', '#e6d8bc'];

/** What a cell of the mask is: worked metal, its face turned from the light, a dark opening, a joint cut in the metal,
 *  snow, a light (a gem, a chevron, a pennant), fire, and a brazier's iron. Fire and a brazier stand solid, never
 *  seen through. */
const [METAL, SHADED, VOID, JOINT, SNOW, LIGHT, FIRE, IRON] = ['m', 's', 'v', 'j', 'w', 'l', 'f', 'i'];
const SOLID = new Set([METAL, SHADED, SNOW, LIGHT, FIRE, IRON]);
const WHOLE = new Set([FIRE, IRON]);
/** Fire's own inks, whatever the metal: its edge, its body and its heart; and snow's, in shade and in the light. */
const FLAME = ['#c0501a', '#f09a30', '#ffe28a'] as const;
const SNOWS = ['#aebccb', '#dfe7ef'] as const;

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

/** A patrol zone's peaks: a great one and a lesser before it, under snow, a pennant on the lesser summit, on a line of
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
      [0.54, 0.44],
      [0.48, 0.41],
      [0.42, 0.48],
      [0.36, 0.4],
      [0.28, 0.44],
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
      [0.79, 0.58],
      [0.74, 0.55],
      [0.69, 0.61],
      [0.65, 0.55],
      [0.61, 0.58],
    ],
    SNOW,
  );
  cut(pen, 0.43, 0.9, 0.7, 0.42);
  // The pennant on the lesser summit, clear of the glyphs at the tile's head.
  rect(pen, 0.695, 0.27, 0.71, 0.43, METAL);
  poly(
    pen,
    [
      [0.71, 0.27],
      [0.86, 0.31],
      [0.71, 0.35],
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
    LIGHT,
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
  // Each brazier: a bowl held out from the door's side on a bracket and its brace, its fire in tongues over the rim,
  // all clear of the words at the tile's foot.
  for (const [x, jamb] of [
    [0.1, 0.25],
    [0.9, 0.75],
  ] as const) {
    rect(pen, Math.min(x, jamb), 0.53, Math.max(x, jamb), 0.56, IRON);
    cut(pen, x, 0.56, jamb, 0.64, IRON);
    ring(pen, [x, 0.46], [0, 0.08], IRON, (bearing) => bearing >= 0);
    rect(pen, x - 0.09, 0.44, x + 0.09, 0.47, IRON);
    poly(
      pen,
      [
        [x - 0.075, 0.44],
        [x - 0.07, 0.37],
        [x - 0.04, 0.33],
        [x - 0.03, 0.37],
        [x - 0.005, 0.26],
        [x + 0.025, 0.32],
        [x + 0.035, 0.22],
        [x + 0.065, 0.34],
        [x + 0.075, 0.44],
      ],
      FIRE,
    );
  }
}

/** The outposts' banner over a palisade: a guild's banner hung from the crossbar of a tall pole, a gem at its heart
 *  and its foot cut in a swallowtail, the pole planted behind a row of sharpened stakes lashed twice across, tallest
 *  in the middle where the pole rises, on a line of ground. */
function banner(pen: Pen): void {
  poly(
    pen,
    [
      [0.5, 0.01],
      [0.535, 0.06],
      [0.5, 0.1],
      [0.465, 0.06],
    ],
    METAL,
  );
  rect(pen, 0.47, 0.08, 0.53, 0.9, METAL);
  rect(pen, 0.5, 0.15, 0.53, 0.9, SHADED);
  rect(pen, 0.25, 0.11, 0.75, 0.15, METAL);
  round(pen, 0.25, 0.13, 0.03, METAL);
  round(pen, 0.75, 0.13, 0.03, METAL);
  const cloth = [
    [0.29, 0.15],
    [0.71, 0.15],
    [0.71, 0.52],
    [0.5, 0.43],
    [0.29, 0.52],
  ] as const;
  poly(pen, cloth, METAL);
  poly(
    pen,
    [
      [0.33, 0.19],
      [0.67, 0.19],
      [0.67, 0.46],
      [0.5, 0.385],
      [0.33, 0.46],
    ],
    VOID,
  );
  poly(
    pen,
    [
      [0.5, 0.21],
      [0.56, 0.285],
      [0.5, 0.36],
      [0.44, 0.285],
    ],
    LIGHT,
  );
  // The stakes, each pointed, its right side turned from the light, a seam between each and the next.
  const tops = [0.6, 0.57, 0.59, 0.56, 0.56, 0.59, 0.57, 0.6];
  const [first, wide, shoulder] = [0.06, 0.11, 0.06];
  tops.forEach((top, stake) => {
    const [left, right] = [first + stake * wide, first + (stake + 1) * wide];
    poly(
      pen,
      [
        [left, 0.9],
        [left, top + shoulder],
        [(left + right) / 2, top],
        [right, top + shoulder],
        [right, 0.9],
      ],
      METAL,
    );
    rect(pen, right - 0.035, top + shoulder, right, 0.9, SHADED);
    if (stake > 0) cut(pen, left, Math.max(top, tops[stake - 1] ?? top) + shoulder, left, 0.9);
  });
  cut(pen, first, 0.7, first + tops.length * wide, 0.7);
  cut(pen, first, 0.82, first + tops.length * wide, 0.82);
  rect(pen, 0.01, 0.9, 0.99, 0.94, METAL);
}

/** The story's mission: a book lying open, its pages bowed down to the spine and written in lines, a ribbon marker
 *  laid across the right-hand page, and the story's light over it, as the Playlist's crest wears its gem. */
function book(wide: Pen): void {
  // Drawn across the square, then narrowed to stand as wide as the other emblems.
  const pen: Pen = { ...wide, at: (x, y) => wide.at(0.5 + (x - 0.5) * 0.84, y) };
  // The cover, showing a little past the pages at their foot and outer edges.
  poly(
    pen,
    [
      [0.03, 0.34],
      [0.5, 0.42],
      [0.97, 0.34],
      [0.97, 0.84],
      [0.5, 0.92],
      [0.03, 0.84],
    ],
    METAL,
  );
  const page = (side: -1 | 1, ink: string) =>
    poly(
      pen,
      (
        [
          [0.02, 0.3],
          [0.16, 0.26],
          [0.32, 0.28],
          [0.46, 0.36],
          [0.46, 0.85],
          [0.32, 0.77],
          [0.16, 0.75],
          [0.02, 0.79],
        ] as const
      ).map(([x, y]) => [0.5 + side * (0.5 - x - 0.02), y] as const),
      ink,
    );
  page(-1, METAL);
  page(1, SHADED);
  // Each page's foot cut from the cover under it, and the gutter dark between the pages.
  for (const side of [-1, 1]) {
    cut(pen, 0.5 + side * 0.46, 0.79, 0.5 + side * 0.34, 0.77);
    cut(pen, 0.5 + side * 0.34, 0.77, 0.5 + side * 0.18, 0.78);
    cut(pen, 0.5 + side * 0.18, 0.78, 0.5 + side * 0.04, 0.85);
  }
  rect(pen, 0.47, 0.37, 0.53, 0.87, VOID);
  // The lines of writing, following each page's bow down to the spine; on the page turned from the light, cut dark
  // so they read on its shade.
  for (const row of [0.38, 0.46, 0.54, 0.62, 0.7])
    for (const side of [-1, 1] as const) {
      const [outer, inner, ink] = [0.5 + side * 0.4, 0.5 + side * 0.08, side < 0 ? JOINT : VOID];
      const short = row === 0.7 ? 0.14 : 0;
      cut(pen, outer, row - 0.02, 0.5 + side * 0.24, row - 0.01, ink);
      cut(pen, 0.5 + side * 0.24, row - 0.01, inner - side * short, row + 0.04, ink);
    }
  // The ribbon marker, from the head of the spine across the right-hand page, its tail forked.
  poly(
    pen,
    [
      [0.515, 0.33],
      [0.59, 0.34],
      [0.7, 0.79],
      [0.65, 0.73],
      [0.615, 0.8],
    ],
    LIGHT,
  );
  round(pen, 0.5, 0.15, 0.05, LIGHT);
}

const DRAWN: Readonly<Record<Emblem, (pen: Pen) => void>> = {
  port: anchor,
  playlist: crest,
  patrol: peaks,
  elite: eliteDoor,
  dungeon: door,
  outpost: banner,
  story: book,
};

/** How opaque the emblem stands at its head and at its foot; its lights stand as at its head throughout. */
const OPACITY = { head: 0.72, foot: 0.22 } as const;

/** Each ink read as a number once, as a sheet holds few. */
const READ = new Map<string, number>();
const valueOf = (ink: string): number => {
  let value = READ.get(ink);
  if (value === undefined) READ.set(ink, (value = Number.parseInt(ink.slice(1), 16)));
  return value;
};

/** A colour `share` of the way from `from` to `to`. */
function mix(from: string, to: string, share: number): string {
  const [one, other] = [valueOf(from), valueOf(to)];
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
  const { width, height } = sheet;
  const mask = makeSheet(width, height);
  DRAWN[emblem]({ mask, at: (across, down) => [left + across * side, top + down * side], side });
  const kind = (column: number, row: number) =>
    column < 0 || row < 0 || column >= width || row >= height ? '' : (mask.cells[row * width + column] ?? '');
  // Whether each cell holds the emblem (a joint too), read once, as each cell asks of its eight neighbours.
  const held = Uint8Array.from(mask.cells, (cell) => (WHOLE.has(cell) ? 2 : SOLID.has(cell) || cell === JOINT ? 1 : 0));
  const [outline, shade, body, lit, high] = metal;
  // Only the emblem's own square and the outline round it are looked at.
  const [firstRow, lastRow] = [Math.max(0, top - 2), Math.min(height - 1, top + side + 2)];
  const [firstColumn, lastColumn] = [Math.max(0, left - 2), Math.min(width - 1, left + side + 2)];
  let [row, column] = [0, 0];
  const solid = (across: number, down: number) => {
    const [nextColumn, nextRow] = [column + across, row + down];
    return nextColumn >= 0 && nextRow >= 0 && nextColumn < width && nextRow < height
      ? (held[nextRow * width + nextColumn] ?? 0) > 0
      : false;
  };
  /** Whether a fire's or a brazier's cell touches (`at`, `down`), so its outline stands as solid as it. */
  const wholeNear = (atColumn: number, atRow: number) =>
    [-1, 0, 1].some((down) => [-1, 0, 1].some((across) => held[(atRow + down) * width + atColumn + across] === 2));
  for (row = firstRow; row <= lastRow; row++)
    for (column = firstColumn; column <= lastColumn; column++) {
      const here = kind(column, row);
      let ink = '';
      if (here === '') {
        const near =
          solid(-1, -1) || solid(0, -1) || solid(1, -1) || solid(-1, 0) || solid(1, 0) || solid(-1, 1) || solid(0, 1);
        if (near || solid(1, 1)) ink = outline;
      } else if (here === JOINT) ink = shade;
      else if (here === VOID) {
        // Dark within, lit from below.
        const below = Math.min(1, Math.max(0, (row - top - side * 0.55) / (side * 0.4)));
        ink = patternOn(column, row, below * 0.75) ? shade : outline;
      } else {
        // A bevel at each edge, lit at its top and left, and a face shaded from its top left to its foot and right.
        const slope = ((column - left) / side + (row - top) / side) / 2;
        const turned = here === SHADED ? 1 : 0;
        if (here === FIRE) {
          // Hottest low in the flame, its tongues cooling to its edge.
          const edge = !solid(0, -1) || !solid(-1, 0) || !solid(1, 0);
          ink = edge ? FLAME[0] : patternOn(column, row, ((row - top) / side - 0.24) * 4) ? FLAME[2] : FLAME[1];
        } else if (here === LIGHT)
          ink = !solid(0, -1) || !solid(-1, 0) ? high : patternOn(column, row, slope) ? lit : high;
        else if (here === SNOW)
          ink = !solid(0, 1) || !solid(1, 0) || patternOn(column, row, slope * 0.6) ? SNOWS[0] : SNOWS[1];
        else if (!solid(0, -1) || !solid(-1, 0)) ink = turned ? body : high;
        else if (!solid(0, 1) || !solid(1, 0)) ink = shade;
        else {
          const tones = turned ? [body, shade] : [lit, body];
          ink = patternOn(column, row, Math.min(1, slope * 1.3 - 0.15)) ? (tones[1] ?? body) : (tones[0] ?? body);
        }
      }
      if (!ink) continue;
      // Fire and a brazier, and the outline round them, stand solid; its other lights (a gem, a chevron, a pennant) at
      // its strongest wherever they stand.
      const whole = WHOLE.has(here) || (here === '' && wholeNear(column, row));
      const down = here === LIGHT ? 0 : Math.min(1, Math.max(0, (row - top) / side));
      const fade = whole ? 1 : OPACITY.head + (OPACITY.foot - OPACITY.head) * down;
      const under = sheet.cells[row * width + column] || outline;
      sheet.cells[row * width + column] = mix(under, ink, fade);
    }
}
