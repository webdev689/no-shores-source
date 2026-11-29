// The Sloop's deck as the ships manifest holds it (tools/ships/deck.py measures it from its mesh): the grid of heights
// a walker stands on, in its own frame (x to its starboard, y to its stern, the origin amidships, metres over its
// waterline), and the spot behind its wheel where its helm is kept. The sea room stands its walkers on the same grid.
import ships from '../../../content/ships/ships.json' with { type: 'json' };
import { shipAxes } from './shipAxes.ts';
import { HULL_NAMES } from './hulls.ts';

/** A ship's deck: its grid's west and north edges and square cell, its columns and rows, each cell's height row by
 *  row from the north (null where no body stands), and the spot behind its wheel. */
export interface Deck {
  readonly west: number;
  readonly north: number;
  readonly cell: number;
  readonly columns: number;
  readonly rows: number;
  readonly heights: readonly (number | null)[];
  readonly helm: readonly [number, number];
  /** Where a player stands to open her cabin's doors (`Cabin.Entrance`), behind her wheel where she has none. */
  readonly cabin: readonly [number, number];
}

interface DeckEntry {
  readonly cell_m: number;
  readonly west_m: number;
  readonly north_m: number;
  readonly columns: number;
  readonly rows: number;
  readonly heights_cm: readonly (readonly (number | null)[])[];
  readonly helm: readonly number[];
  readonly cabin?: readonly number[];
}

/** A deck from the manifest's entry; throws where its rows do not hold its cells. */
export function deckOf(entry: DeckEntry): Deck {
  const { columns, rows } = entry;
  if (entry.heights_cm.length !== rows || entry.heights_cm.some((row) => row.length !== columns))
    throw new Error(`a deck is not ${rows} rows of ${columns} cells`);
  const [helmX = 0, helmY = 0] = entry.helm;
  const [cabinX = helmX, cabinY = helmY] = entry.cabin ?? [];
  return {
    west: entry.west_m,
    north: entry.north_m,
    cell: entry.cell_m,
    columns,
    rows,
    // Centimetres to metres as the room's door divides them, so both hold the same numbers to the bit.
    heights: entry.heights_cm.flat().map((centimetres) => (centimetres === null ? null : centimetres / 100)),
    helm: [helmX, helmY],
    cabin: [cabinX, cabinY],
  };
}

/** The Sloop's deck. */
export const SLOOP_DECK: Deck = deckOf(ships.ships.sloop.deck);

/** Every hull's deck by its hull's number, as the sea room boards them (crates/room-wasm/src/deck_door.rs
 *  `hull_decks`): the Sloop's, the Schooner's, the Brig's and the Frigate's. */
export const HULL_DECKS: readonly Deck[] = HULL_NAMES.map((name) => deckOf(ships.ships[name].deck));

/** A boarder stands this far in from its outermost plank at the rail they come over, metres, the rail sought in
 *  steps of this (crates/room/src/deck_fight.rs `RAIL_IN_M`, `RAIL_STEP_M`). */
const RAIL_IN_M = 0.5;
const RAIL_STEP_M = 0.05;

/** Where a boarder comes over its rail on `side` (1 its starboard, -1 its port), as its deck room stands them
 *  (`rail_spot`): amidships, `RAIL_IN_M` in from its outermost plank there; at its helm where no plank lies across
 *  its middle. */
export function railSpot(deck: Deck, side: number): readonly [number, number] {
  const [west, east] = [deck.west, deck.west + deck.cell * deck.columns];
  const [edge, inward] = side < 0 ? [west, 1] : [east, -1];
  const steps = Math.floor((east - west) / RAIL_STEP_M);
  for (let step = 0; step <= steps; step += 1) {
    const plank = edge + inward * RAIL_STEP_M * step;
    if (cellHeight(deck, plank, 0) === null) continue;
    const spot = plank + inward * RAIL_IN_M;
    return cellHeight(deck, spot, 0) === null ? deck.helm : [spot, 0];
  }
  return deck.helm;
}

/** The deck as the movement crate's grid numbers it (`Heights::from_floats`): its shape, then each height, NaN for
 *  none. */
export function deckFloats(deck: Deck): number[] {
  return [deck.west, deck.north, deck.cell, deck.columns, deck.rows, ...deck.heights.map((height) => height ?? NaN)];
}

/** The height of the cell under (x, y) on its deck, or null where no body stands. */
export function cellHeight(deck: Deck, x: number, y: number): number | null {
  const column = Math.floor((x - deck.west) / deck.cell);
  const row = Math.floor((y - deck.north) / deck.cell);
  if (column < 0 || row < 0 || column >= deck.columns || row >= deck.rows) return null;
  return deck.heights[row * deck.columns + column] ?? null;
}

/** Each cell a body walks to from (x, y), from cell to cell across their edges, as its centre on its deck and its
 *  height: its walls and the rail tops beyond them left out. */
export function cellsReached(
  deck: Deck,
  x: number,
  y: number,
): { readonly x: number; readonly y: number; readonly z: number }[] {
  const { columns, rows, heights } = deck;
  const column = Math.floor((x - deck.west) / deck.cell);
  const row = Math.floor((y - deck.north) / deck.cell);
  if (cellHeight(deck, x, y) === null) return [];
  const reached = new Set([row * columns + column]);
  for (const cell of reached) {
    const [down, across] = [Math.floor(cell / columns), cell % columns];
    const near = [
      down > 0 && cell - columns,
      down < rows - 1 && cell + columns,
      across > 0 && cell - 1,
      across < columns - 1 && cell + 1,
    ];
    for (const next of near) if (next !== false && (heights[next] ?? null) !== null) reached.add(next);
  }
  return [...reached].map((cell) => ({
    x: deck.west + ((cell % columns) + 0.5) * deck.cell,
    y: deck.north + (Math.floor(cell / columns) + 0.5) * deck.cell,
    z: heights[cell] ?? 0,
  }));
}

/** Where a ship lies as it is drawn: its middle on the water, its heading (radians clockwise from north), how many
 *  times its size it is drawn, how far the swell lifts it, and its bow's rise and heel to starboard (radians). */
export interface Lying {
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly scale: number;
  readonly heave: number;
  readonly pitch: number;
  readonly roll: number;
}

/** A point on its deck (x to its starboard, y to its stern, z over its waterline) in the world as it lies. */
export function deckToWorld(lying: Lying, x: number, y: number, z: number): readonly [number, number, number] {
  const [bow, starboard, up] = shipAxes(lying.heading, lying.pitch, lying.roll);
  const along = (axis: number) =>
    ((bow[axis] ?? 0) * -y + (starboard[axis] ?? 0) * x + (up[axis] ?? 0) * z) * lying.scale;
  return [lying.x + along(0), lying.y + along(1), lying.heave + along(2)];
}

/** A point in the world on its deck as it lies: `deckToWorld` undone. */
export function worldToDeck(lying: Lying, x: number, y: number, z: number): readonly [number, number, number] {
  const [bow, starboard, up] = shipAxes(lying.heading, lying.pitch, lying.roll);
  const offset = [(x - lying.x) / lying.scale, (y - lying.y) / lying.scale, (z - lying.heave) / lying.scale];
  const onto = (axis: readonly number[]) => offset.reduce((sum, value, index) => sum + value * (axis[index] ?? 0), 0);
  return [onto(starboard), -onto(bow), onto(up)];
}
