// A hand-built chamber as the page reads it from its layout (crates/room-wasm/src/dungeon_door.rs `chamber_json`).
import type { Box, DungeonLayout } from './dungeonLayout.ts';

/** How a chamber's piece stands: a solid among the boxes, a block a body climbs, or drawn alone. */
export const CHAMBER_STANDS = { solid: 0, climbed: 1, drawn: 2 } as const;

/** How far a chapel's hole in its vault reaches from its middle at its narrowest, and how much further it may (m). */
export const CHAPEL_HOLE_M = { least: 0.85, more: 0.45 } as const;

/** One piece of a hand-built chamber: its kind ("pew", "altar", "hull", ...), its box, the side it faces (0 east, 1
 *  south, 2 west, 3 north) and how it stands (`CHAMBER_STANDS`). */
export interface ChamberPieceLaid {
  readonly kind: string;
  readonly box: Box;
  readonly facing: number;
  readonly stands: number;
}

/** A hand-built chamber: its kind, its room, the side its far end lies on, the water over its floor (m), and its
 *  pieces. */
export interface ChamberLayout {
  readonly kind: 'chapel' | 'pit' | 'ship' | 'gaol';
  readonly room: number;
  readonly far: number;
  readonly water: number;
  readonly pieces: readonly ChamberPieceLaid[];
}

/** The cells a chamber's great pit opens in its floor: those its hollow's box holds, on its room's storey. */
export function chamberOpenCells(layout: DungeonLayout): number[] {
  const chamber = layout.chamber;
  const hollow = chamber?.pieces.find((piece) => piece.kind === 'hollow');
  if (!chamber || !hollow) return [];
  const [minX, minY, maxX, maxY] = hollow.box;
  const storey = layout.rooms[chamber.room]?.storey ?? 0;
  const first = storey * layout.columns * layout.rows;
  const span = (low: number, high: number) => {
    const [from, to] = [Math.round(low / layout.cell), Math.round(high / layout.cell)];
    return Array.from({ length: Math.max(0, to - from) }, (unused, nth) => from + nth);
  };
  return span(minY, maxY).flatMap((row) => span(minX, maxX).map((column) => first + row * layout.columns + column));
}

/** A chamber's climbed pieces' boxes (a chapel's dais): blocks a body climbs. */
export function chamberClimbed(layout: DungeonLayout): Box[] {
  return (layout.chamber?.pieces ?? []).flatMap((piece) =>
    piece.stands === CHAMBER_STANDS.climbed ? [piece.box] : [],
  );
}
