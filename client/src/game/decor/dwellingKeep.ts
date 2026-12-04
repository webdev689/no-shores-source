import type { Change, Placed, Rect } from './decorLaw.ts';
import { footprintOf, settleBatch } from './decorLaw.ts';
import { cataloguePiece } from './catalogue.ts';
import { AUREM_MOST, type Dwelling, ENTRIES, type Entry, dwellingIn, homePrice, saleBack } from './dwellings.ts';

/**
 * What a home's or a cabin's host does with each ask of it, judged the same wherever the host runs: on the server
 * (`server/dwellingHost.ts`), or on the page played alone. Only the owner decorates, sets who comes in, or sells; a
 * home no one owns is bought by whoever asks first with its price. What it pays and gives back is settled on the
 * asker's character by the room, all of it or none (`gear::furniture`); the host keeps the space only once that is
 * done. The page and the host speak in JSON words over the room's own socket.
 */

/** A dwelling as its host keeps it: its owner's account and name (none for a home no one owns), who else may come
 *  in, what its home cost, and its pieces. */
export interface Kept {
  readonly owner: string | null;
  readonly ownerName: string | null;
  readonly entry: Entry;
  readonly paid: number;
  readonly pieces: readonly Placed[];
}

/** What a player holds to pay and furnish with: their Aurem, their held pieces by catalogue id with how many, and the
 *  unique pieces they have found. */
export interface Purse {
  readonly aurem: number;
  readonly furniture: Readonly<Record<string, number>>;
  readonly uniques?: readonly string[];
}

/** What is settled on a player's character: Aurem paid and given back, held pieces taken and given back, and the
 *  unique pieces placed, which they must have found. */
export interface Settling {
  readonly pay: number;
  readonly back: number;
  readonly takes: Readonly<Record<string, number>>;
  readonly gives: Readonly<Record<string, number>>;
  readonly uses?: readonly string[];
}

/** What the page asks: a batch of changes, the home bought or sold, who else may come in. */
export type DwellingAsk =
  { readonly decor: readonly Change[] } | { readonly buy: true } | { readonly sell: true } | { readonly entry: Entry };

/** What the host tells a player of the dwelling: whose it is and whether theirs, who may come in, its price while no
 *  one owns it, its pieces, and the player's own purse. */
export interface DwellingView {
  readonly kind: 'home' | 'cabin';
  readonly key: string;
  readonly owner: string | null;
  readonly owned: boolean;
  readonly mine: boolean;
  readonly entry: Entry;
  readonly price: number;
  readonly pieces: readonly Placed[];
  readonly purse: Purse | null;
}

/** An ask judged: refused with the words why, or what to settle on the asker and the dwelling after it. */
export type Judged =
  | { readonly refusal: string }
  | { readonly settling: Settling | null; readonly after: Kept; readonly done: 'decor' | 'buy' | 'sell' | 'entry' };

const NOTHING: Settling = { pay: 0, back: 0, takes: {}, gives: {} };

/** Reads an ask from the page's words; null for words that are no ask. */
export function askOf(words: string): DwellingAsk | null {
  let read: unknown;
  try {
    read = JSON.parse(words);
  } catch {
    return null;
  }
  if (typeof read !== 'object' || read === null) return null;
  const asked = read as Record<string, unknown>;
  const decor = asked['decor'];
  if (Array.isArray(decor)) return decor.every(isChange) ? { decor: decor as Change[] } : null;
  if (asked['buy'] === true) return { buy: true };
  if (asked['sell'] === true) return { sell: true };
  if (typeof asked['entry'] === 'string' && ENTRIES.includes(asked['entry'] as Entry))
    return { entry: asked['entry'] as Entry };
  return null;
}

/** Whether words read as one change of a batch: a piece put, every field of the kind the law reads, or one taken
 *  down by its id, and nothing else beside it. */
function isChange(read: unknown): boolean {
  if (typeof read !== 'object' || read === null || Object.keys(read).length !== 1) return false;
  const change = read as Record<string, unknown>;
  if ('drop' in change) return typeof change['drop'] === 'string';
  const put = change['put'];
  if (typeof put !== 'object' || put === null) return false;
  const piece = put as Record<string, unknown>;
  const numbers = ['x', 'y', 'z', 'turn', 'size'].every((field) => Number.isFinite(piece[field]));
  return typeof piece['id'] === 'string' && typeof piece['piece'] === 'string' && numbers;
}

/** Judges a player's ask of a dwelling as kept, holding `purse`; `account` and `name` are theirs. */
export function judge(
  dwelling: Dwelling,
  kind: 'home' | 'cabin',
  kept: Kept,
  asker: { readonly account: string; readonly name: string | null; readonly purse: Purse },
  ask: DwellingAsk,
): Judged {
  const mine = kept.owner === asker.account;
  if ('buy' in ask) {
    const price = homePrice(dwelling);
    if (kind !== 'home' || kept.owner !== null) return { refusal: 'This home is owned already.' };
    if (asker.purse.aurem < price) return { refusal: `This home costs ${aurem(price)}.` };
    const after = { owner: asker.account, ownerName: asker.name, entry: 'private' as const, paid: price, pieces: [] };
    return { settling: { ...NOTHING, pay: price }, after, done: 'buy' };
  }
  if (!mine) return { refusal: kept.owner === null ? 'No one owns this home.' : 'Only its owner may change it.' };
  if ('sell' in ask) {
    if (kind !== 'home') return { refusal: 'A cabin is not sold.' };
    if (kept.pieces.length > 0) return { refusal: 'Take your furniture down first.' };
    if (asker.purse.aurem + saleBack(kept.paid) > AUREM_MOST)
      return { refusal: 'That would be more Aurem than you may hold.' };
    const settling = { ...NOTHING, back: saleBack(kept.paid) };
    const after = { owner: null, ownerName: null, entry: 'private' as const, paid: 0, pieces: [] };
    return { settling, after, done: 'sell' };
  }
  if ('entry' in ask) return { settling: null, after: { ...kept, entry: ask.entry }, done: 'entry' };
  const settled = settleBatch(dwelling.space, kept.pieces, ask.decor);
  if ('refusal' in settled) return settled;
  const { takes, gives, uses } = settled;
  return { settling: { ...NOTHING, takes, gives, uses }, after: { ...kept, pieces: settled.after }, done: 'decor' };
}

/** The words for a settling the room refused, by its number (`gear::furniture::Unsettled`). */
export function unsettledWords(code: number): string {
  return (
    [
      '',
      'You need more Aurem.',
      'That would be more Aurem than you may hold.',
      'You do not own that piece.',
      'You keep as many of that piece as you may.',
      'No such piece.',
      'You have not found that piece.',
    ][code] ?? 'That could not be done. Try again.'
  );
}

/** A settling undone: what it paid given back, what it took returned; a unique piece placed takes nothing back. */
export const undone = (settling: Settling): Settling => ({
  pay: settling.back,
  back: settling.pay,
  takes: settling.gives,
  gives: settling.takes,
});

/** A block of a room's course, as the host stands it: its footprint, its top and its underside. */
export interface DwellingBlock {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly top: number;
  readonly bottom: number;
}

/** How thick a dwelling's walls stand outside its floor, metres. */
const WALL_M = 0.4;

/** The walls round a dwelling's floor and any storey's over it, that storey's floor, and what is built in it, which no
 *  one walks through. */
export function wallsOf(dwelling: Dwelling): DwellingBlock[] {
  const { floor, height, upper } = dwelling.space;
  const block = ([minX, minY, maxX, maxY]: Rect, bottom: number, top: number): DwellingBlock => ({
    minX,
    minY,
    maxX,
    maxY,
    top,
    bottom,
  });
  const round = ([west, north, east, south]: Rect, bottom: number, top: number) => [
    block([west - WALL_M, north - WALL_M, east + WALL_M, north], bottom, top),
    block([west - WALL_M, south, east + WALL_M, south + WALL_M], bottom, top),
    block([west - WALL_M, north, west, south], bottom, top),
    block([east, north, east + WALL_M, south], bottom, top),
  ];
  // A storey over the ground's: its floor from the ground's ceiling up, open over the stair, its own walls round it.
  const over = upper
    ? [
        ...round(upper.floor, height, upper.level + upper.height + 1),
        ...openOver(upper.floor, dwelling.well).map((rect) => block(rect, height, upper.level)),
      ]
    : [];
  // Over the top storey, a lid at its ceiling: a climb up its walls stops there, the head under it, and goes over none.
  const [west, north, east, south] = upper?.floor ?? floor;
  const ceiling = upper ? upper.level + upper.height : height;
  return [
    ...round(floor, -1, upper ? upper.level : height + 1),
    ...over,
    block([west - WALL_M, north - WALL_M, east + WALL_M, south + WALL_M], ceiling, ceiling + 1),
    ...dwelling.solids.map(([minX, minY, maxX, maxY, top, bottom = -1]) => ({ minX, minY, maxX, maxY, top, bottom })),
    // The floor, its top at 0: a room stands one arriving on it, under any storey over it (`Room::make_dwelling`),
    // and its course opens to walk over it.
    block(floor, -1, 0),
  ];
}

/** A floor's rects round the well open in it, if any: before it, behind it, and either side of it. */
export function openOver([west, north, east, south]: Rect, well: Rect | undefined): Rect[] {
  if (!well) return [[west, north, east, south]];
  const [wellWest, wellNorth, wellEast, wellSouth] = well;
  const rects: Rect[] = [
    [west, north, east, wellNorth],
    [west, wellSouth, east, south],
    [west, wellNorth, wellWest, wellSouth],
    [wellEast, wellNorth, east, wellSouth],
  ];
  return rects.filter(([rectWest, rectNorth, rectEast, rectSouth]) => rectEast > rectWest && rectSouth > rectNorth);
}

/** The blocks a dwelling's pieces stand as: each its footprint, from its foot to its top. */
export function piecesOf(pieces: readonly Placed[]): DwellingBlock[] {
  return pieces.flatMap((placed) => {
    const high = (cataloguePiece(placed.piece)?.size[2] ?? 0) * placed.size;
    if (high <= 0) return [];
    const [minX, minY, maxX, maxY] = footprintOf(placed);
    return [{ minX, minY, maxX, maxY, top: placed.z + high, bottom: placed.z }];
  });
}

/** Aurem as a player reads it. */
const aurem = (amount: number) => `${amount.toLocaleString('en-GB')} Aurem`;

/** What a player is told of a dwelling as kept, holding `purse` (none for another's). */
export function viewOf(
  kind: 'home' | 'cabin',
  key: string,
  kept: Kept,
  account: string,
  purse: Purse | null,
): DwellingView {
  const owned = kept.owner !== null;
  const { entry, pieces } = kept;
  return {
    kind,
    key,
    owner: kept.ownerName,
    owned,
    mine: kept.owner === account,
    entry,
    price: homePrice(dwellingIn(kind, key)),
    pieces,
    purse,
  };
}
