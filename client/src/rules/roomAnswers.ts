// Reading what the room module answers the page: a text lent to it and its answer taken back, and the answer's JSON
// checked whole at the boundary, each fault thrown naming whose answer it was, so nothing unchecked is drawn from.

/** A point of a ground's own frame: metres, x east, y south. */
export type Point2 = readonly [number, number];
/** A module set on a ground, as an island's placement is: its number in the islands' contract, its base's middle
 *  (x, y, z), the bearing it faces, its size and its lift. */
export type IslePlacement = readonly [number, number, number, number, number, number, number];
/** A solid: west, north, east, south, top. */
export type IsleBlock = readonly [number, number, number, number, number];

/** A JSON object as it comes, every field still unchecked. */
export type Raw = Record<string, unknown>;

/** The checks on one door's answers, each throwing an Error that begins with `whose` (e.g. "the forest's"). */
export function answerChecks(whose: string) {
  const fail = (what: string): never => {
    throw new Error(`${whose} ${what}`);
  };
  const objectOf = (value: unknown, what: string): Raw =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Raw)
      : fail(`${what} is no object`);
  const finite = (value: unknown, what: string): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : fail(`${what} is no number`);
  const whole = (value: unknown, what: string): number =>
    Number.isInteger(value) && (value as number) >= 0 ? (value as number) : fail(`${what} is no whole number`);
  const text = (value: unknown, what: string): string =>
    typeof value === 'string' ? value : fail(`${what} is no text`);
  const numbers = (value: unknown, count: number, what: string): number[] =>
    Array.isArray(value) && value.length === count && value.every((each) => Number.isFinite(each))
      ? (value as number[])
      : fail(`${what} is not ${count} numbers`);
  const point = (value: unknown, what: string): Point2 => numbers(value, 2, what) as unknown as Point2;
  const list = <T>(value: unknown, what: string, each: (item: unknown) => T): T[] =>
    Array.isArray(value) ? (value as unknown[]).map(each) : fail(`${what} is no list`);
  const oneOf = <T extends string>(value: unknown, known: readonly T[], what: string): T =>
    known.find((each) => each === value) ?? fail(`${what} ${String(value)} is not one the page knows`);
  const parsed = (answer: string, what: string): Raw => {
    let raw: unknown;
    try {
      raw = JSON.parse(answer);
    } catch (error) {
      fail(`${what} is not JSON (${error instanceof Error ? error.message : String(error)})`);
    }
    return objectOf(raw, what);
  };
  /** A module set on the ground: a whole module number, a place, a bearing, a size above nothing and a lift. */
  const placement = (value: unknown): IslePlacement => {
    const numbered = numbers(value, 7, 'a placement');
    if (!Number.isInteger(numbered[0]) || (numbered[0] ?? -1) < 0) fail('placement names no whole module');
    if (!((numbered[5] ?? 0) > 0)) fail(`placement of module ${numbered[0]} is sized ${numbered[5]}`);
    return numbered as unknown as IslePlacement;
  };
  /** A solid, its west no further east than its east and its north no further south than its south. */
  const block = (value: unknown, what = 'a block'): IsleBlock => {
    const [west = NaN, north = NaN, east = NaN, south = NaN] = numbers(value, 5, what);
    if (west > east || north > south) fail(`${what} [${String(value)}] is turned inside out`);
    return value as unknown as IsleBlock;
  };
  /** The ring a ground is laid in: three points at least. */
  const ring = (value: unknown): Point2[] => {
    const points = list(value, 'ring', (each) => point(each, 'a ring point'));
    return points.length >= 3 ? points : fail(`ring of ${points.length} points holds no ground`);
  };
  return { fail, objectOf, finite, whole, text, numbers, point, list, oneOf, parsed, placement, block, ring };
}

/** What the room module lends text and answers by: its memory, and reserving and releasing bytes in it. */
export interface RoomLending {
  readonly memory: WebAssembly.Memory;
  reserve(length: number): number;
  release(address: number, length: number): void;
}

/** `words` lent to the room module for one call of `entry` (given where they lie and how long they are), and its
 *  answer (an address and a length packed high and low in 64 bits) copied out and released. */
export function askRoom(
  room: RoomLending,
  words: string,
  entry: (address: number, length: number) => bigint,
): Uint8Array {
  const bytes = new TextEncoder().encode(words);
  const address = room.reserve(bytes.length);
  new Uint8Array(room.memory.buffer, address, bytes.length).set(bytes);
  let packed: bigint;
  try {
    packed = entry(address, bytes.length);
  } finally {
    room.release(address, bytes.length);
  }
  const [handed, length] = [Number(packed >> 32n), Number(packed & 0xffff_ffffn)];
  const answer = new Uint8Array(room.memory.buffer, handed, length).slice();
  room.release(handed, length);
  return answer;
}

/** A number the room module takes as a u32 (a week, a depth, a zone), or a throw naming it: a fraction, a negative or
 *  one past 2³² would otherwise be cut to another number silently. */
export const u32 = (value: number, what: string): number =>
  Number.isInteger(value) && value >= 0 && value <= 0xffff_ffff
    ? value
    : (() => {
        throw new Error(`${what} ${value} is no whole number the room module takes`);
      })();

/** Reads a ground's heights (`movement::Heights::to_floats`, little-endian) as its numbers, as an island's are held,
 *  or throws by `fail` if they are no grid; empty bytes (no ground above) are null. */
export function readHeights(bytes: Uint8Array, fail: (what: string) => never): Float64Array | null {
  if (bytes.length === 0) return null;
  if (bytes.length % 8 !== 0) fail(`ground of ${bytes.length} bytes is no whole count of numbers`);
  const floats = new Float64Array(bytes.slice().buffer);
  // A grid's west, north, cell, columns and rows, then a height for each of its cells.
  const [columns = NaN, rows = NaN] = [floats[3], floats[4]];
  if (
    !Number.isInteger(columns) ||
    !Number.isInteger(rows) ||
    columns < 2 ||
    rows < 2 ||
    floats.length !== 5 + columns * rows
  )
    fail(`ground of ${floats.length} numbers is no grid`);
  return floats;
}
