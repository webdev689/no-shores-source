import { type CataloguePiece, DECOR_AUREM, cataloguePiece, reachOf } from './catalogue.ts';

/**
 * The one law of decorating, for a home, a ship's cabin and an outpost alike, judged the same on the page and where
 * the space is kept: where a piece may stand, what it costs, what taking it down gives back, and whether a batch of
 * changes goes through, all of it or none. A piece stands anywhere on the floor to the centimetre (the placer's grid
 * of a quarter metre is a help, not a rule), turned to the degree, lifted from a metre under the floor to three over
 * it, sized from half to twice, and may stand into another piece as its owner chooses; never through the space's
 * walls or ceiling, nor where the space is kept clear (its door, its stairs).
 */

/** The placer's grid, metres. */
export const DECOR_GRID_M = 0.25;
/** A turn's step and its fine step, degrees. */
export const TURN_STEP = 15;
export const TURN_FINE = 1;
/** A lift's step and its fine step, and how far a piece may sink under or rise over where it would stand, metres. */
export const LIFT_STEP = 0.05;
export const LIFT_FINE = 0.01;
export const LIFT_LEAST = -1;
export const LIFT_MOST = 3;
/** A nudge's step and its fine step, metres. */
export const NUDGE_STEP = 0.05;
export const NUDGE_FINE = 0.01;
/** The sizes a piece may be, and the step between them, a share of its own. */
export const SIZE_LEAST = 0.5;
export const SIZE_MOST = 2;
export const SIZE_STEP = 1.1;
/** How far a piece may stand into a wall, metres: its back against it as it stands, not through. */
export const WALL_CLIP_M = 0.05;
/** The most changes one batch carries. */
export const BATCH_MOST = 64;
/** A placed piece's id: eight lowercase letters or digits, minted where it is first placed. */
export const PIECE_ID = /^[a-z0-9]{8}$/;

/** A rect on a floor: west, north, east, south, metres. */
export type Rect = readonly [number, number, number, number];

/** A space decorated: its floor, how high its ceiling stands, how many pieces it holds, and where it is kept clear. */
export interface Space {
  readonly floor: Rect;
  readonly height: number;
  readonly cap: number;
  readonly clear: readonly Rect[];
}

/** A piece as placed: its id, its catalogue piece, the middle of its foot (x east, y south, z over the floor), its
 *  turn in degrees clockwise from north, its size, and the Aurem it cost (0 for one that was the owner's own). */
export interface Placed {
  readonly id: string;
  readonly piece: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  readonly size: number;
  readonly paid: number;
  readonly owned?: boolean;
}

/** A piece as a batch asks for it: what it pays is the law's to say. */
export type Asked = Omit<Placed, 'paid'>;

/** One change in a batch: a piece put (a new one, or one moved, turned or sized), or one taken down. */
export type Change = { readonly put: Asked } | { readonly drop: string };

/** A batch gone through: the pieces as they stand after it, the Aurem it costs and gives back, and the owned pieces
 *  it takes from the owner and gives back to them, by catalogue id. */
export interface Settled {
  readonly after: readonly Placed[];
  readonly pay: number;
  readonly back: number;
  readonly takes: Readonly<Record<string, number>>;
  readonly gives: Readonly<Record<string, number>>;
}

/** What a piece costs at a size, in Aurem: by how far it reaches. */
export function decorPrice(piece: Pick<CataloguePiece, 'size'> | undefined, size = 1): number {
  const { perMetre, least, most } = DECOR_AUREM;
  return Math.min(most, Math.max(least, Math.round((piece ? reachOf(piece) : 0) * size * perMetre)));
}

/** What taking down a piece that cost `paid` gives back: half. */
export const decorRefund = (paid: number): number => Math.trunc(Math.max(0, paid) / 2);

/** The Aurem a change moves: negative paid, positive given back. Put anew it pays its price; sized up, the difference;
 *  sized down, half the difference back; taken down, half what it cost. */
export function goldMove(was: Placed | null, now: Placed | null): number {
  const before = was?.paid ?? 0;
  if (!now) return decorRefund(before);
  return now.paid >= before ? before - now.paid : decorRefund(before - now.paid);
}

/** Whether a number is a whole count of hundredths. */
const hundredths = (value: number) => Number.isFinite(value) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

/** A point a piece's own frame holds (x across, y toward its front), turned `turn` degrees clockwise seen from over
 *  it (its front, south at 0, toward the west at 90), sized, and stood at (`x`, `y`). */
export function turnedPoint(
  stood: readonly [number, number],
  turn: number,
  size: number,
  local: readonly [number, number],
) {
  const angle = (turn * Math.PI) / 180;
  const [cosine, sine] = [Math.cos(angle), Math.sin(angle)];
  const [across, toward] = [local[0] * size, local[1] * size];
  return [stood[0] + across * cosine - toward * sine, stood[1] + across * sine + toward * cosine] as const;
}

/** The rect a piece covers in its own frame at size 1: its foot's middle at its origin, but one that hangs, whose
 *  origin is on the wall behind it. */
export function ownRect(piece: Pick<CataloguePiece, 'size' | 'hangs'>): Rect {
  const [across, deep] = piece.size;
  return piece.hangs ? [-across / 2, 0, across / 2, deep] : [-across / 2, -deep / 2, across / 2, deep / 2];
}

/** The rect a placed piece covers on the floor, turned and sized. */
export function footprintOf(placed: Pick<Placed, 'piece' | 'x' | 'y' | 'turn' | 'size'>): Rect {
  const piece = cataloguePiece(placed.piece);
  if (!piece) return [placed.x, placed.y, placed.x, placed.y];
  const [west, north, east, south] = ownRect(piece);
  const corners = [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ].map((corner) => turnedPoint([placed.x, placed.y], placed.turn, placed.size, corner as [number, number]));
  const [eastings, southings] = [corners.map((corner) => corner[0]), corners.map((corner) => corner[1])];
  return [Math.min(...eastings), Math.min(...southings), Math.max(...eastings), Math.max(...southings)];
}

/** Whether two rects overlap. */
export const overlaps = (one: Rect, two: Rect): boolean =>
  one[0] < two[2] && two[0] < one[2] && one[1] < two[3] && two[1] < one[3];

/** Why a piece may not stand so in a space, in the words a player reads; null when it may. */
export function placedRefusal(space: Space, placed: Asked): string | null {
  const piece = cataloguePiece(placed.piece);
  if (!piece) return 'No such piece.';
  if (!Number.isInteger(placed.turn) || placed.turn < 0 || placed.turn >= 360) return 'Turn it by the degree.';
  if (!hundredths(placed.size) || placed.size < SIZE_LEAST - 1e-9 || placed.size > SIZE_MOST + 1e-9)
    return 'It may be half its size to twice it.';
  if (![placed.x, placed.y, placed.z].every(hundredths)) return 'Place it to the centimetre.';
  if (placed.z < LIFT_LEAST - 1e-9 || placed.z > LIFT_MOST + 1e-9) return 'That is too high or too low.';
  if (placed.z + piece.size[2] * placed.size > space.height + WALL_CLIP_M) return 'It would go through the ceiling.';
  const [west, north, east, south] = footprintOf(placed);
  const [floorWest, floorNorth, floorEast, floorSouth] = space.floor;
  const clip = WALL_CLIP_M + 1e-9;
  if (west < floorWest - clip || north < floorNorth - clip || east > floorEast + clip || south > floorSouth + clip)
    return 'It would go through the wall.';
  if (space.clear.some((rect) => overlaps(rect, [west, north, east, south]))) return 'Keep the way clear.';
  return null;
}

/** A batch judged against the pieces standing in a space: refused whole with the words why, or gone through. */
export function settleBatch(
  space: Space,
  before: readonly Placed[],
  changes: readonly Change[],
): { readonly refusal: string } | Settled {
  if (changes.length === 0) return { refusal: 'Nothing to confirm.' };
  if (changes.length > BATCH_MOST) return { refusal: `Confirm at most ${BATCH_MOST} changes at once.` };
  const standing = new Map(before.map((placed) => [placed.id, placed]));
  const touched = new Set<string>();
  const [takes, gives]: [Record<string, number>, Record<string, number>] = [{}, {}];
  let [pay, back] = [0, 0];
  const count = (tally: Record<string, number>, piece: string) => (tally[piece] = (tally[piece] ?? 0) + 1);
  const moved = (amount: number) => (amount < 0 ? (pay -= amount) : (back += amount));
  for (const change of changes) {
    const id = 'put' in change ? change.put.id : change.drop;
    if (typeof id !== 'string' || !PIECE_ID.test(id)) return { refusal: 'That piece is not known.' };
    if (touched.has(id)) return { refusal: 'Each piece changes once a batch.' };
    touched.add(id);
    const was = standing.get(id) ?? null;
    if ('drop' in change) {
      if (!was) return { refusal: 'That piece is gone already.' };
      if (was.owned) count(gives, was.piece);
      else moved(goldMove(was, null));
      standing.delete(id);
      continue;
    }
    const asked = change.put;
    const refusal = placedRefusal(space, asked);
    if (refusal) return { refusal };
    if (was && was.piece !== asked.piece) return { refusal: 'A piece stays what it is.' };
    const owned = was ? was.owned === true : asked.owned === true;
    const sized = !was || was.size !== asked.size;
    const paid = owned ? 0 : sized ? decorPrice(cataloguePiece(asked.piece), asked.size) : (was?.paid ?? 0);
    const now: Placed = { ...placedOf(asked), paid, ...(owned ? { owned: true } : {}) };
    if (!was && owned) count(takes, asked.piece);
    else if (!owned) moved(goldMove(was, now));
    standing.set(id, now);
  }
  if (standing.size > space.cap) return { refusal: `This space holds ${space.cap} pieces.` };
  return { after: [...standing.values()], pay, back, takes, gives };
}

/** A piece's own fields, nothing more, as a store keeps it. */
function placedOf(asked: Asked): Omit<Placed, 'paid' | 'owned'> {
  const { id, piece, x, y, z, turn, size } = asked;
  return { id, piece, x, y, z, turn, size };
}

/** How many pieces a space of this floor holds: one and a half a square metre, and never under the outposts' least. */
export function capOf(floor: Rect): number {
  const area = (floor[2] - floor[0]) * (floor[3] - floor[1]);
  return Math.max(40, Math.floor(area * 1.5));
}
