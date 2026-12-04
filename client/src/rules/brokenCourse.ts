// A place's course less what a hit has broken there, as its room keeps it (crates/room/src/breakables.rs): the page's
// movement and its fight each keep the course they were last given whole, and step on it without the boxes of every
// breakable the room's snapshot says lies smashed, so a body predicted walks where the room's bodies walk; and with the
// boxes one lays once broken, as a Crossing's lever lays its section. A box is matched by its six numbers exactly, as
// the room matches it: both come from the same layout's numbers.
import type { Block } from './movementRules.ts';

/** A box as a layout writes it: west, north, east, south, top and bottom. */
export type LaidBox = readonly [number, number, number, number, number, number];

/** A box's six numbers as one key. */
const keyOf = (minX: number, minY: number, maxX: number, maxY: number, top: number, bottom: number): string =>
  `${minX},${minY},${maxX},${maxY},${top},${bottom}`;

/** Whether the bits say breakable `index` is broken: a bit each, eight to a byte, lowest bit first. */
const broken = (bits: readonly number[], index: number): boolean =>
  (((bits[index >> 3] ?? 0) >> (index & 7)) & 1) === 1;

/** A course kept whole, handed on (`send`) without the boxes of the breakables the room's bits say are broken, and
 *  with the boxes each of them lays. */
export class BrokenCourse {
  private base: readonly Block[] = [];
  private sets: readonly (readonly LaidBox[])[] = [];
  private opens: readonly (readonly LaidBox[])[] = [];
  /** The breakables broken, by their numbers, as last handed on. */
  private down = '';
  private readonly send: (blocks: readonly Block[]) => void;

  constructor(send: (blocks: readonly Block[]) => void) {
    this.send = send;
  }

  /** Keeps `blocks` as the course whole, and hands it on less what lies broken. */
  setCourse(blocks: readonly Block[]): void {
    this.base = blocks;
    this.handOn();
  }

  /** Keeps a place's breakables, each the boxes of the course it is and those it lays once broken (`opens`, by the
   *  same numbers), every one standing. */
  setBreakables(sets: readonly (readonly LaidBox[])[], opens: readonly (readonly LaidBox[])[] = []): void {
    [this.sets, this.opens] = [sets, opens];
    if (this.down === '') return;
    this.down = '';
    this.handOn();
  }

  /** Forgets the course and its breakables: another kind of ground (a dungeon's, a passage's, a Breach's, a deck)
   *  lays its own course past this, which no later bits may lay over. */
  forget(): void {
    [this.base, this.sets, this.opens, this.down] = [[], [], [], ''];
  }

  /** Takes the room's bits of what lies broken, handing the course on again only when they changed. */
  setBroken(bits: readonly number[]): void {
    const numbers = Array.from({ length: Math.max(this.sets.length, this.opens.length) }, (_unused, index) => index);
    const down = numbers.filter((index) => broken(bits, index)).join(',');
    if (down === this.down) return;
    this.down = down;
    this.handOn();
  }

  private handOn(): void {
    const down = this.down === '' ? [] : this.down.split(',').map(Number);
    const gone = new Set(down.flatMap((index) => (this.sets[index] ?? []).map((box) => keyOf(...box))));
    const laid = down.flatMap((index) => this.opens[index] ?? []);
    if (gone.size === 0 && laid.length === 0) return void this.send(this.base);
    const left = (block: Block) =>
      !gone.has(keyOf(block.minX, block.minY, block.maxX, block.maxY, block.top, block.bottom));
    const opened = laid.map(([minX, minY, maxX, maxY, top, bottom]) => ({ minX, minY, maxX, maxY, top, bottom }));
    this.send([...this.base.filter(left), ...opened]);
  }
}
