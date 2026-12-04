// The boxes of a place binned on a grid of squares by where they stand, so a question about a small part of it (a
// drop of blood's ray, a plate's sight, the camera's boom, a footstep, a shot's mark) reads the few boxes there and
// not each of a patrol area's thirty thousand, as the movement's own grid does in the rules.
import type { Block } from './rules/movementRules.ts';

/** A square's side, metres: a drop's ray or a footstep meets one to four of them. */
const SQUARE_M = 8;
/** The most squares a grid holds: a wider place takes wider squares. */
const SQUARES_MOST = 1 << 20;
/** A box over more squares than this, a wide floor, is kept apart and read for every question. */
const WIDE_SQUARES = 256;
/** A list shorter than this, or asked about fewer times, is read whole: binning it would cost more than it saves. */
const SHORT_LIST = 64;
const ASKED_BEFORE_BINNING = 8;

/** The squares a plan covers: its first and last column and row. */
interface Span {
  readonly first: number;
  readonly top: number;
  readonly last: number;
  readonly bottom: number;
}

/** A list's boxes by square, each square's by their place in the list; kept apart, those no square holds (wide,
 *  inside out or not finite), which every question reads. */
class BoxGrid {
  private readonly blocks: readonly Block[];
  private readonly west: number;
  private readonly north: number;
  private readonly side: number;
  private readonly columns: number;
  private readonly rows: number;
  /** Where each square's boxes start in `held`, and where the last one's end. */
  private readonly starts: Int32Array;
  private readonly held: Int32Array;
  private readonly apart: number[] = [];
  /** The question that last found each box, so a box over two squares is answered once. */
  private readonly foundBy: Uint32Array;
  private readonly found: Int32Array;
  private asked = 0;

  constructor(blocks: readonly Block[]) {
    this.blocks = blocks;
    let [west, north, east, south] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const block of blocks.filter(binnable)) {
      [west, north] = [Math.min(west, block.minX), Math.min(north, block.minY)];
      [east, south] = [Math.max(east, block.maxX), Math.max(south, block.maxY)];
    }
    const any = west <= east;
    const [across, down] = any ? [east - west, south - north] : [0, 0];
    let side = SQUARE_M;
    while ((Math.floor(across / side) + 1) * (Math.floor(down / side) + 1) > SQUARES_MOST) side *= 2;
    [this.west, this.north, this.side] = [any ? west : 0, any ? north : 0, side];
    [this.columns, this.rows] = [Math.floor(across / side) + 1, Math.floor(down / side) + 1];
    const squares = this.columns * this.rows;
    const spans = blocks.map((block) => (binnable(block) ? this.spanOf(block) : null));
    this.starts = new Int32Array(squares + 1);
    spans.forEach((span, index) => {
      if (span) this.eachSquare(span, (square) => this.starts[square + 1]++);
      else this.apart.push(index);
    });
    for (let square = 0; square < squares; square++) this.starts[square + 1] += this.starts[square];
    this.held = new Int32Array(this.starts[squares]);
    const next = this.starts.slice(0, squares);
    spans.forEach((span, index) => {
      if (span) this.eachSquare(span, (square) => (this.held[next[square]++] = index));
    });
    this.foundBy = new Uint32Array(blocks.length);
    this.found = new Int32Array(blocks.length);
  }

  /** The squares a box stands over; null for one too wide, kept apart. */
  private spanOf(block: Block): Span | null {
    const span = this.squaresOf(block.minX, block.minY, block.maxX, block.maxY);
    return span && (span.last - span.first + 1) * (span.bottom - span.top + 1) <= WIDE_SQUARES ? span : null;
  }

  /** The squares of the grid a plan from (west, north) to (east, south) meets; null where it meets none. */
  private squaresOf(west: number, north: number, east: number, south: number): Span | null {
    const column = (x: number) => Math.floor((x - this.west) / this.side);
    const row = (y: number) => Math.floor((y - this.north) / this.side);
    const [first, top, last, bottom] = [column(west), row(north), column(east), row(south)];
    if (last < 0 || bottom < 0 || first >= this.columns || top >= this.rows) return null;
    return {
      first: Math.max(0, first),
      top: Math.max(0, top),
      last: Math.min(this.columns - 1, last),
      bottom: Math.min(this.rows - 1, bottom),
    };
  }

  private eachSquare(span: Span, visit: (square: number) => void): void {
    for (let row = span.top; row <= span.bottom; row++)
      for (let column = span.first; column <= span.last; column++) visit(row * this.columns + column);
  }

  near(west: number, north: number, east: number, south: number): readonly Block[] {
    this.asked += 1;
    if (this.asked === 0xffffffff) {
      this.foundBy.fill(0);
      this.asked = 1;
    }
    let count = 0;
    const take = (index: number) => {
      if (this.foundBy[index] === this.asked) return;
      this.foundBy[index] = this.asked;
      this.found[count++] = index;
    };
    for (const index of this.apart) take(index);
    const span = this.squaresOf(west, north, east, south);
    if (span)
      this.eachSquare(span, (square) => {
        for (let slot = this.starts[square]; slot < this.starts[square + 1]; slot++) take(this.held[slot]);
      });
    return Array.from(this.found.subarray(0, count).sort(), (index) => this.blocks[index] as Block);
  }
}

/** The boxes that move where they stand once binned (a Chasm's platform, `dungeonPlatforms.ts`), kept apart. */
export const MOVING = new WeakSet<Block>();

/** Whether a box is binned on the grid: one not finite, inside out or moving is kept apart. */
function binnable(block: Block): boolean {
  const { minX, minY, maxX, maxY } = block;
  return Number.isFinite(minX + minY + maxX + maxY) && minX <= maxX && minY <= maxY && !MOVING.has(block);
}

/** Each list's grid, with the list's length and ends as it was binned: a list made anew in place (a Breach's, as its
 *  slabs stand) is binned again. */
const grids = new WeakMap<readonly Block[], { asked: number; grid: BoxGrid | null; binnedAs: readonly unknown[] }>();

/** The boxes of `blocks` that may meet the plan from (west, north) to (east, south), metres, each once and in the
 *  list's order: every box that does, and a few beside it that do not. A plan not finite is answered the whole list. */
export function boxesNear(
  blocks: readonly Block[],
  west: number,
  north: number,
  east: number,
  south: number,
): readonly Block[] {
  if (blocks.length < SHORT_LIST || !Number.isFinite(west + north + east + south)) return blocks;
  const now = [blocks.length, blocks[0], blocks[blocks.length - 1]];
  let kept = grids.get(blocks);
  if (!kept || kept.binnedAs.some((value, index) => value !== now[index])) {
    kept = { asked: 0, grid: null, binnedAs: now };
    grids.set(blocks, kept);
  }
  kept.asked += 1;
  if (!kept.grid && kept.asked < ASKED_BEFORE_BINNING) return blocks;
  kept.grid ??= new BoxGrid(blocks);
  return kept.grid.near(west, north, east, south);
}
