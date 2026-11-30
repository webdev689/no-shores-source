import { ICONS } from './emblemIcons.ts';
import { LANDMARKS } from './emblemLandmarks.ts';
import { SMALL_ICONS } from './emblemSmall.ts';
import { type Rgb, dark, dither, hash, mix } from './emblemGround.ts';

/**
 * An emblem's sign, its icon on its square: each icon is pixel art 32 cells square, drawn as it stands in the fine
 * sign (48 cells) and folded two cells to one for the small sign (24), keeping every line it has. Lit from the upper
 * left: an outline round it, its edges toward the light lit and away from it shaded, its body falling from a light
 * mid-tone to a shaded one, and a shadow cast down and right on the ground behind.
 */

/** Every icon by its name: '.' none, '#' ink, '+' accent, 'x' a dark line, 'o' a glint. */
export const SIGN_ICONS: Readonly<Record<string, readonly string[]>> = { ...ICONS, ...LANDMARKS };

/** What a cell of a sign is: none, the icon's ink, accent, dark line or glint, its outline, or its cast shadow. */
export const Cell = { None: 0, Ink: 1, Accent: 2, Line: 3, Glint: 4, Outline: 5, Cast: 6 } as const;
export type Cell = (typeof Cell)[keyof typeof Cell];

const CLASS: Readonly<Record<string, Cell>> = { '#': Cell.Ink, '+': Cell.Accent, x: Cell.Line, o: Cell.Glint };
/** Which class a folded cell keeps: the finer marks first, so a line a cell wide is not lost. */
const KEPT_FIRST: readonly Cell[] = [Cell.Line, Cell.Glint, Cell.Accent, Cell.Ink];

/** The icon's cells at its drawn size: as authored for the fine sign, folded for the small one. */
function iconCells(rows: readonly string[], fold: boolean): { cells: Cell[][]; size: number } {
  const authored = rows.map((row) => [...row].map((char) => CLASS[char] ?? Cell.None));
  if (!fold) return { cells: authored, size: authored.length };
  const size = Math.ceil(authored.length / 2);
  const cells = Array.from({ length: size }, (unused, y) =>
    Array.from({ length: size }, (unseen, x) => {
      const four = [0, 1, 2, 3].map((corner) => authored[y * 2 + (corner >> 1)]?.[x * 2 + (corner & 1)] ?? Cell.None);
      const empty = four.filter((cell) => cell === Cell.None).length;
      // Half the block empty is a gap kept open where marks stand beyond it (a crack, a stripe), else the edge of a
      // mark, which keeps the cell.
      const markAt = (across: number, down: number) => (authored[down]?.[across] ?? Cell.None) !== Cell.None;
      const [left, top] = [x * 2, y * 2];
      const gap =
        (four[0] === Cell.None && four[1] === Cell.None && (markAt(left, top - 1) || markAt(left + 1, top - 1))) ||
        (four[2] === Cell.None && four[3] === Cell.None && (markAt(left, top + 2) || markAt(left + 1, top + 2))) ||
        (four[0] === Cell.None && four[2] === Cell.None && (markAt(left - 1, top) || markAt(left - 1, top + 1))) ||
        (four[1] === Cell.None && four[3] === Cell.None && (markAt(left + 2, top) || markAt(left + 2, top + 1)));
      if (empty >= 3 || (empty === 2 && gap)) return Cell.None;
      // A dark line or a glint is kept wherever it stands, being a cell wide; else the most of the block's marks.
      const fine = KEPT_FIRST.slice(0, 2).find((kind) => four.includes(kind));
      if (fine !== undefined) return fine;
      const counts = KEPT_FIRST.map((kind) => four.filter((cell) => cell === kind).length);
      const most = Math.max(...counts);
      return KEPT_FIRST[counts.indexOf(most)] ?? Cell.None;
    }),
  );
  return { cells, size };
}

/** A sign's cells on its square `side` cells wide: the icon centred on its own marks, its outline and cast shadow. */
export function signCells(icon: string, side: number): Cell[] {
  const unit = side / 24;
  // The small sign takes its own drawing where folding would thin a line to a cell, else the fold.
  const small = unit < 2 ? SMALL_ICONS[icon] : undefined;
  const { cells: drawn } = small ? iconCells(small, false) : iconCells(SIGN_ICONS[icon] ?? [], unit < 2);
  const marks = drawn.flatMap((row, y) => row.flatMap((cell, x) => (cell === Cell.None ? [] : [[x, y] as const])));
  const cells: Cell[] = Array(side * side).fill(Cell.None);
  if (marks.length === 0) return cells;
  const [left, right] = [Math.min(...marks.map(([x]) => x)), Math.max(...marks.map(([x]) => x))];
  const [top, bottom] = [Math.min(...marks.map(([, y]) => y)), Math.max(...marks.map(([, y]) => y))];
  // Centred a cell up and left of the middle, so its cast shadow falls in the square as well.
  const offsetX = Math.floor((side - (right - left + 1) - unit) / 2) - left;
  const offsetY = Math.floor((side - (bottom - top + 1) - unit) / 2) - top;
  for (const [x, y] of marks) cells[(y + offsetY) * side + x + offsetX] = drawn[y]?.[x] ?? Cell.None;
  const cellAt = (x: number, y: number) => (x < 0 || y < 0 || x >= side || y >= side ? Cell.None : cells[y * side + x]);
  const marked = (cell: Cell | undefined) => cell !== undefined && cell !== Cell.None && cell < Cell.Outline;
  const outlined = cells.map((cell, place) => {
    if (cell !== Cell.None) return cell;
    const [x, y] = [place % side, Math.floor(place / side)];
    return [cellAt(x - 1, y), cellAt(x + 1, y), cellAt(x, y - 1), cellAt(x, y + 1)].some(marked) ? Cell.Outline : cell;
  });
  // The shadow falls a small cell down and right, where neither the icon nor its outline stands.
  return outlined.map((cell, place) => {
    if (cell !== Cell.None) return cell;
    const [x, y] = [place % side, Math.floor(place / side)];
    const caster = outlined[(y - unit) * side + x - unit];
    return x >= unit && y >= unit && caster !== undefined && caster !== Cell.None ? Cell.Cast : cell;
  });
}

/** The colour of a sign's cell over `ground`, lit from the upper left; null where the ground shows as it is. */
export function signColour(
  cells: readonly Cell[],
  side: number,
  x: number,
  y: number,
  inks: { readonly ink: Rgb; readonly accent: Rgb; readonly foot: Rgb },
  ground: Rgb,
): Rgb | null {
  const cell = cells[y * side + x] ?? Cell.None;
  if (cell === Cell.None) return null;
  if (cell === Cell.Outline) return mix(dark(inks.foot, 0.32), COOL, 0.2);
  if (cell === Cell.Cast) return mix(dark(ground, 0.62), COOL, 0.15);
  if (cell === Cell.Glint) return mix(inks.ink, WARM, 0.8);
  if (cell === Cell.Line) return mix(dark(mix(inks.ink, inks.foot, 0.55), 0.6), COOL, 0.2);
  const base = cell === Cell.Ink ? inks.ink : inks.accent;
  const open = (stepX: number, stepY: number) => {
    const near = cells[(y + stepY) * side + x + stepX];
    return near === undefined || near === Cell.None || near >= Cell.Outline;
  };
  // A rim of warm light along the edges toward the light, a cool shade along those away from it; the body falls
  // through three tones from a warm light to a cool shade, down and to the right.
  if (open(-1, 0) || open(0, -1)) return mix(base, WARM, 0.42);
  if (open(1, 0) || open(0, 1)) return mix(dark(base, 0.58), COOL, 0.18);
  const fall = (x + y) / (side * 2) + (dither(x, y) - 0.5) * 0.18;
  return fall < 0.38 ? mix(base, WARM, 0.16) : fall > 0.6 ? mix(dark(base, 0.8), COOL, 0.1) : base;
}

/** The warm light and the cool shade a sign's tones shift toward, as pixel art shifts hue along its ramps. */
const WARM: Rgb = [255, 240, 208];
const COOL: Rgb = [28, 34, 72];

/** How many frames an animated emblem's loop holds, and how many it shows a second. */
export const EMBER_FRAMES = 12;
export const EMBER_RATE = 8;

/** Where the embers stand in `frame`, each cell's colour by its place (`y * wide + x`): red sparks rising from the
 *  foot and drifting right as they go, each on its own loop, white-gold when young, orange, then a dying red, a trail
 *  behind each. Seamless: frame 12 is frame 0. */
export function embers(frame: number, wide: number, high: number): Map<number, Rgb> {
  const unit = high / 24;
  const count = Math.ceil(wide / (4 * unit)) + 6;
  const lit = new Map<number, Rgb>();
  const set = (x: number, y: number, colour: Rgb) => {
    if (x >= 0 && y >= 0 && x < wide && y < high) lit.set(y * wide + x, colour);
  };
  for (let ember = 0; ember < count; ember++) {
    const [start, phase, speed, sway] = [
      hash(ember, 1, 31),
      hash(ember, 2, 31),
      hash(ember, 3, 31),
      hash(ember, 4, 31),
    ];
    const laps = speed > 0.6 ? 2 : 1;
    const age = (phase + (laps * frame) / EMBER_FRAMES) % 1;
    const up = Math.round(high - 1 - age * (high + 4 * unit));
    const across = Math.round(start * wide + age * 14 * unit + Math.sin((age * 1.5 + sway) * Math.PI * 2) * 1.5 * unit);
    if (age < 0.7) set(across - 1, up + 1, [190, 50, 28]);
    // A young spark burns a cell wider at the fine drawing's size, so it reads as a glowing ember, not a speck.
    if (age < 0.4 && unit >= 2) set(across + 1, up, [255, 186, 96]);
    set(across, up, age < 0.35 ? [255, 236, 170] : age < 0.7 ? [255, 138, 60] : [200, 40, 30]);
  }
  return lit;
}
