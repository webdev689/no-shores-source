// A piece's kind drawn as a small pixel glyph, for the Compendium's tiles while the forge has no picture of the piece
// (always, where no forge runs): each weapon by its shape (a blade, a haft and head, a bow, a gun), a pair of weapons
// as two crossed, one with a shield as it with a shield at its foot, and each armour piece by its own. Drawn from
// strokes on a 12-cell square, outlined, lit from the upper left, in steel, wood and brass.
import { KINDS } from '../../player/gear.ts';

/** The glyph's cells across and down. */
export const KIND_CELLS = 12;

/** A cell's paint: none, the outline, steel's shade and light, wood, and brass. */
const Paint = { None: 0, Outline: 1, Steel: 2, Light: 3, Wood: 4, Brass: 5 } as const;
type Paint = (typeof Paint)[keyof typeof Paint];
const COLOURS: Readonly<Record<number, string>> = {
  [Paint.Outline]: '#0b0c0f',
  [Paint.Steel]: '#8d97a3',
  [Paint.Light]: '#e4ebf2',
  [Paint.Wood]: '#8a5a32',
  [Paint.Brass]: '#e0b050',
};

type Grid = Paint[];
const empty = (): Grid => Array<Paint>(KIND_CELLS * KIND_CELLS).fill(Paint.None);
const set = (grid: Grid, x: number, y: number, paint: Paint): void => {
  if (x >= 0 && y >= 0 && x < KIND_CELLS && y < KIND_CELLS) grid[y * KIND_CELLS + x] = paint;
};
/** A stroke from one cell to another, a cell at a time along its longer way. */
function line(grid: Grid, from: readonly [number, number], to: readonly [number, number], paint: Paint): void {
  const steps = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
  for (let step = 0; step <= steps; step++) {
    const share = steps === 0 ? 0 : step / steps;
    set(grid, Math.round(from[0] + (to[0] - from[0]) * share), Math.round(from[1] + (to[1] - from[1]) * share), paint);
  }
}
/** A filled box, its top row and left column lit where `lit`. */
function box(grid: Grid, left: number, top: number, right: number, bottom: number, paint: Paint, lit = false): void {
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) set(grid, x, y, lit && (x === left || y === top) ? Paint.Light : paint);
}

/** A blade held up and to the right: its pommel at `from`, a grip `grip` cells, a guard `guard` cells each side, and
 *  a blade `length` cells, `thick` strokes wide (its edge lit). */
function bladed(from: readonly [number, number], grip: number, guard: number, length: number, thick = 2): Grid {
  const grid = empty();
  const [x, y] = from;
  set(grid, x, y, Paint.Brass);
  for (let step = 1; step <= grip; step++) set(grid, x + step, y - step, Paint.Wood);
  const [guardX, guardY] = [x + grip + 1, y - grip - 1];
  for (let side = -guard; side <= guard; side++) set(grid, guardX + side, guardY + side, Paint.Brass);
  for (let step = 1; step <= length; step++) {
    set(grid, guardX + step, guardY - step, Paint.Light);
    for (let more = 1; more < thick; more++) set(grid, guardX + step, guardY - step + more, Paint.Steel);
  }
  return grid;
}

/** A haft from its foot up and to the right, its head drawn after. */
function hafted(foot: readonly [number, number], top: readonly [number, number], head: (grid: Grid) => void): Grid {
  const grid = empty();
  line(grid, foot, top, Paint.Wood);
  head(grid);
  return grid;
}

/** The shapes each kind is drawn from, by its key. */
const SHAPES: Readonly<Record<string, () => Grid>> = {
  dagger: () => bladed([2, 9], 1, 1, 4),
  sword: () => bladed([1, 10], 2, 2, 6),
  greatsword: () => bladed([1, 10], 2, 2, 6, 3),
  mace: () =>
    hafted([2, 10], [7, 5], (grid) => {
      box(grid, 7, 2, 9, 4, Paint.Steel, true);
      for (const [x, y] of [
        [8, 1],
        [10, 3],
        [6, 3],
        [8, 5],
      ] as const)
        set(grid, x, y, Paint.Steel);
    }),
  flail: () =>
    hafted([1, 10], [4, 7], (grid) => {
      for (const [x, y] of [
        [5, 7],
        [6, 6],
        [6, 5],
      ] as const)
        set(grid, x, y, Paint.Steel);
      box(grid, 7, 2, 9, 4, Paint.Steel, true);
      set(grid, 8, 1, Paint.Steel);
      set(grid, 10, 3, Paint.Steel);
    }),
  great_axe: () =>
    hafted([2, 11], [9, 4], (grid) => {
      for (const [x, y] of [
        [5, 2],
        [6, 2],
        [4, 3],
        [5, 3],
        [6, 3],
        [7, 3],
        [4, 4],
        [5, 4],
        [6, 4],
        [5, 5],
        [6, 5],
        [5, 6],
      ] as const)
        set(grid, x, y, x <= 4 || y === 2 ? Paint.Light : Paint.Steel);
    }),
  warhammer: () =>
    hafted([2, 10], [7, 5], (grid) => {
      box(grid, 7, 1, 10, 4, Paint.Steel, true);
      set(grid, 6, 5, Paint.Brass);
    }),
  staff: () =>
    hafted([1, 11], [8, 4], (grid) => {
      box(grid, 8, 2, 9, 3, Paint.Brass, true);
      set(grid, 10, 1, Paint.Light);
    }),
  bow: () => {
    const grid = empty();
    for (const [x, y] of [
      [3, 1],
      [4, 1],
      [5, 2],
      [6, 3],
      [6, 4],
      [7, 5],
      [7, 6],
      [6, 7],
      [6, 8],
      [5, 9],
      [4, 10],
      [3, 10],
    ] as const)
      set(grid, x, y, Paint.Wood);
    line(grid, [3, 2], [3, 9], Paint.Light);
    line(grid, [4, 5], [10, 5], Paint.Steel);
    set(grid, 10, 5, Paint.Light);
    return grid;
  },
  crossbow: () => {
    const grid = empty();
    line(grid, [2, 10], [8, 4], Paint.Wood);
    line(grid, [4, 2], [10, 8], Paint.Steel);
    set(grid, 4, 2, Paint.Light);
    set(grid, 10, 8, Paint.Light);
    set(grid, 9, 3, Paint.Light);
    return grid;
  },
  pistolet: () => {
    const grid = empty();
    box(grid, 3, 3, 10, 4, Paint.Steel, true);
    line(grid, [3, 5], [2, 9], Paint.Wood);
    line(grid, [4, 5], [3, 9], Paint.Wood);
    set(grid, 5, 5, Paint.Brass);
    return grid;
  },
  thunderlock: () => {
    const grid = empty();
    line(grid, [4, 7], [10, 1], Paint.Light);
    line(grid, [4, 8], [10, 2], Paint.Steel);
    box(grid, 1, 9, 3, 10, Paint.Wood);
    set(grid, 3, 8, Paint.Wood);
    set(grid, 5, 8, Paint.Brass);
    return grid;
  },
  head: () => {
    const grid = empty();
    box(grid, 3, 2, 8, 9, Paint.Steel, true);
    line(grid, [4, 1], [7, 1], Paint.Light);
    line(grid, [4, 5], [7, 5], Paint.Outline);
    line(grid, [5, 6], [5, 9], Paint.Outline);
    line(grid, [5, 0], [6, 0], Paint.Brass);
    return grid;
  },
  torso: () => {
    const grid = empty();
    box(grid, 2, 2, 9, 4, Paint.Steel, true);
    box(grid, 3, 5, 8, 9, Paint.Steel);
    line(grid, [3, 5], [3, 9], Paint.Light);
    line(grid, [4, 1], [7, 1], Paint.Brass);
    line(grid, [5, 5], [6, 5], Paint.Brass);
    return grid;
  },
  arms: () => {
    const grid = empty();
    box(grid, 3, 1, 7, 5, Paint.Steel, true);
    box(grid, 3, 6, 8, 9, Paint.Steel);
    line(grid, [3, 6], [8, 6], Paint.Brass);
    line(grid, [8, 7], [9, 8], Paint.Steel);
    for (const x of [4, 6]) set(grid, x, 9, Paint.Outline);
    return grid;
  },
  legs: () => {
    const grid = empty();
    box(grid, 2, 1, 4, 8, Paint.Steel, true);
    box(grid, 7, 1, 9, 8, Paint.Steel, true);
    box(grid, 1, 9, 4, 10, Paint.Steel);
    box(grid, 7, 9, 10, 10, Paint.Steel);
    set(grid, 3, 4, Paint.Brass);
    set(grid, 8, 4, Paint.Brass);
    return grid;
  },
  cloak: () => {
    const grid = empty();
    for (let y = 2; y <= 10; y++) {
      const half = 1 + Math.floor(((y - 2) * 3) / 8);
      line(grid, [5 - half, y], [6 + half, y], y === 10 ? Paint.Steel : Paint.Wood);
      set(grid, 5 - half, y, Paint.Brass);
    }
    box(grid, 4, 1, 7, 1, Paint.Brass, true);
    return grid;
  },
};

/** A shield set at a glyph's foot, over what is there. */
function withShield(grid: Grid): Grid {
  const shield: [number, number, Paint][] = [];
  for (let y = 6; y <= 11; y++) {
    const [from, to] = y < 10 ? [6, 10] : y === 10 ? [7, 9] : [8, 8];
    for (let x = from; x <= to; x++) shield.push([x, y, x === from || y === 6 ? Paint.Light : Paint.Steel]);
  }
  shield.push([8, 8, Paint.Brass]);
  for (const [x, y, paint] of shield) set(grid, x, y, paint);
  return grid;
}

/** Two of a glyph crossed, the second mirrored. */
function crossed(grid: Grid): Grid {
  const both = [...grid];
  for (let y = 0; y < KIND_CELLS; y++)
    for (let x = 0; x < KIND_CELLS; x++) {
      const paint = grid[y * KIND_CELLS + (KIND_CELLS - 1 - x)] ?? Paint.None;
      if (paint !== Paint.None && both[y * KIND_CELLS + x] === Paint.None) both[y * KIND_CELLS + x] = paint;
    }
  return both;
}

/** Each empty cell beside a painted one outlined. */
function outlined(grid: Grid): Grid {
  return grid.map((paint, place) => {
    if (paint !== Paint.None) return paint;
    const [x, y] = [place % KIND_CELLS, Math.floor(place / KIND_CELLS)];
    const near = [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ].some(
      ([nearX = -1, nearY = -1]) =>
        nearX >= 0 &&
        nearY >= 0 &&
        nearX < KIND_CELLS &&
        nearY < KIND_CELLS &&
        (grid[nearY * KIND_CELLS + nearX] ?? Paint.None) > Paint.Outline,
    );
    return near ? Paint.Outline : paint;
  });
}

/** A kind's cells, by its number (`KINDS`); none for a kind with no glyph. */
export function kindCells(kind: number): readonly number[] | null {
  const key = KINDS[kind] ?? '';
  const [base, pair, shield] = key.startsWith('double_')
    ? [key.slice('double_'.length).replace(/s$/, ''), true, false]
    : key.endsWith('_and_shield')
      ? [key.slice(0, -'_and_shield'.length), false, true]
      : [key, false, false];
  const shape = SHAPES[base];
  if (!shape) return null;
  let grid = shape();
  if (pair) grid = crossed(grid);
  if (shield) grid = withShield(grid);
  return outlined(grid);
}

/** A kind's glyph as an SVG picture, each cell a square; none for a kind with no glyph. */
export function kindSvg(kind: number): string | null {
  // Drawn once a kind: every tile of the Weapons and Armour asks each frame.
  if (!DRAWN.has(kind)) DRAWN.set(kind, drawn(kind));
  return DRAWN.get(kind) ?? null;
}

/** Each kind's glyph as first drawn. */
const DRAWN = new Map<number, string | null>();

function drawn(kind: number): string | null {
  const cells = kindCells(kind);
  if (!cells) return null;
  const rects = cells.flatMap((paint, place) =>
    paint === Paint.None
      ? []
      : [
          `<rect x="${place % KIND_CELLS}" y="${Math.floor(place / KIND_CELLS)}" width="1" height="1" fill="${COLOURS[paint] ?? ''}"/>`,
        ],
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${KIND_CELLS} ${KIND_CELLS}" shape-rendering="crispEdges">${rects.join('')}</svg>`;
}
