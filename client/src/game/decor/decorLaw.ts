import { type CataloguePiece, DECOR_AUREM, cataloguePiece, isUnique, reachOf } from './catalogue.ts';

/**
 * The one law of decorating, for a home, a ship's cabin and an outpost alike, judged the same on the page and where the
 * space is kept: where a piece may stand, what placing it takes from what its owner holds, what taking it down gives
 * back, and whether a batch of changes goes through, all of it or none. A piece stands anywhere on the floor to the
 * centimetre (the placer's grid of a quarter metre is a help, not a rule), turned to the degree, lifted from a metre
 * under the floor to three over it, sized from half to twice, and may stand into another piece as its owner chooses;
 * never through the space's walls or ceiling, nor where the space is kept clear (its door, its stairs).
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

/** A space decorated: its floor, how high its ceiling stands, how many pieces it holds, where it is kept clear, and
 *  any storey over it. */
export interface Space {
  readonly floor: Rect;
  readonly height: number;
  readonly cap: number;
  readonly clear: readonly Rect[];
  readonly upper?: Storey;
}

/** A storey over a space's own: how high its floor stands over the space's, its floor, how high its ceiling stands
 *  over it, and where it is kept clear (its stairwell). */
export interface Storey {
  readonly level: number;
  readonly floor: Rect;
  readonly height: number;
  readonly clear: readonly Rect[];
}

/** The storey a piece lifted to `z` stands on: the upper one from the space's own ceiling up, so a piece sinks no
 *  further into the floor between them, else the space's own. */
export function storeyOf(space: Space, z: number): Storey {
  const { upper } = space;
  return upper && z >= space.height - 1e-9 ? upper : { level: 0, ...space };
}

/** A piece as placed: its id, its piece of the catalogue or unique one, the middle of its foot (x east, y south, z
 *  over the floor), its turn in degrees clockwise from north, and its size. */
export interface Placed {
  readonly id: string;
  readonly piece: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  readonly size: number;
}

/** A piece as a batch asks for it. */
export type Asked = Placed;

/** One change in a batch: a piece put (a new one, or one moved, turned or sized), or one taken down. */
export type Change = { readonly put: Asked } | { readonly drop: string };

/** A batch gone through: the pieces as they stand after it, the held pieces it takes from the owner and gives back to
 *  them, by catalogue id, and the unique pieces it places anew, each once, which the owner must have found. */
export interface Settled {
  readonly after: readonly Placed[];
  readonly takes: Readonly<Record<string, number>>;
  readonly gives: Readonly<Record<string, number>>;
  readonly uses: readonly string[];
}

/** What a piece costs at the Cabinetmaker's, in Aurem: by how far it reaches (`gear::furniture::furniture_price`). */
export function decorPrice(piece: Pick<CataloguePiece, 'size'> | undefined, size = 1): number {
  const { perMetre, least, most } = DECOR_AUREM;
  return Math.min(most, Math.max(least, Math.round((piece ? reachOf(piece) : 0) * size * perMetre)));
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
  const storey = storeyOf(space, placed.z);
  const lift = placed.z - storey.level;
  if (lift < LIFT_LEAST - 1e-9 || lift > LIFT_MOST + 1e-9) return 'That is too high or too low.';
  if (lift + piece.size[2] * placed.size > storey.height + WALL_CLIP_M) return 'It would go through the ceiling.';
  const [west, north, east, south] = footprintOf(placed);
  const [floorWest, floorNorth, floorEast, floorSouth] = storey.floor;
  const clip = WALL_CLIP_M + 1e-9;
  if (west < floorWest - clip || north < floorNorth - clip || east > floorEast + clip || south > floorSouth + clip)
    return 'It would go through the wall.';
  if (storey.clear.some((rect) => overlaps(rect, [west, north, east, south]))) return 'Keep the way clear.';
  return null;
}

/** A batch judged against the pieces standing in a space: refused whole with the words why, or gone through. A held
 *  piece put anew takes one from what its owner holds and taken down gives it back; a unique one costs nothing and
 *  gives nothing back; moving, turning or sizing a piece moves nothing. */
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
  const uses = new Set<string>();
  const count = (tally: Record<string, number>, piece: string) => (tally[piece] = (tally[piece] ?? 0) + 1);
  for (const change of changes) {
    const id = 'put' in change ? change.put.id : change.drop;
    if (typeof id !== 'string' || !PIECE_ID.test(id)) return { refusal: 'That piece is not known.' };
    if (touched.has(id)) return { refusal: 'Each piece changes once a batch.' };
    touched.add(id);
    const was = standing.get(id) ?? null;
    if ('drop' in change) {
      if (!was) return { refusal: 'That piece is gone already.' };
      if (!isUnique(was.piece)) count(gives, was.piece);
      standing.delete(id);
      continue;
    }
    const asked = change.put;
    const refusal = placedRefusal(space, asked);
    if (refusal) return { refusal };
    if (was && was.piece !== asked.piece) return { refusal: 'A piece stays what it is.' };
    if (!was) {
      if (isUnique(asked.piece)) uses.add(asked.piece);
      else count(takes, asked.piece);
    }
    standing.set(id, placedOf(asked));
  }
  if (standing.size > space.cap) return { refusal: `This space holds ${space.cap} pieces.` };
  return { after: [...standing.values()], takes, gives, uses: [...uses] };
}

/** A piece's own fields, nothing more, as a store keeps it. */
export function placedOf(asked: Asked): Placed {
  const { id, piece, x, y, z, turn, size } = asked;
  return { id, piece, x, y, z, turn, size };
}

/** How many pieces a space of these floors holds: one and a half a square metre, and never under the outposts'
 *  least. */
export function capOf(...floors: readonly Rect[]): number {
  const area = floors.reduce((sum, floor) => sum + (floor[2] - floor[0]) * (floor[3] - floor[1]), 0);
  return Math.max(40, Math.floor(area * 1.5));
}
