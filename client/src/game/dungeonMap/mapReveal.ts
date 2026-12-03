// What of a dungeon its map draws: only where the player has walked this run. The feet are read five times a second
// onto a metre's grid (the walked trail), a step between two reads walked through where it is short enough to be a
// walk; a room is drawn whole once a foot is set in it, a corridor or a flight cell by cell as it is walked, a
// flight's cell on both the storeys it joins.
import type { DungeonLayout } from '../dungeonLayout.ts';
import { cellIndex, kindAt, storeyOfFeet, type Storeys } from './mapStoreys.ts';

type Point = readonly [number, number, number];

/** How the trail is read: the trail's metre, how often the feet are read (s), and the longest step between two reads
 *  that is walked (m). */
export const REVEAL = { trailM: 1, everyS: 0.2, fillM: 3 } as const;

/** The walked cells of one dungeon, storey-major, and the trail they were found from. */
export class Reveal {
  /** Each cell walked, or of a room walked into, by its storey-major index. */
  readonly cells = new Set<number>();
  /** Each metre walked, as `east,south,height` (the height to the half metre). */
  readonly walked = new Set<string>();
  private readonly layout: DungeonLayout;
  private readonly storeys: Storeys;
  /** Each room's cells, by its number, as storey-major indices. */
  private readonly rooms = new Map<number, number[]>();
  private last: Point | null = null;
  private since = 0;

  constructor(layout: DungeonLayout, storeys: Storeys) {
    this.layout = layout;
    this.storeys = storeys;
    layout.cells.forEach((code, index) => {
      if (code >= 0) this.rooms.set(code, [...(this.rooms.get(code) ?? []), index]);
    });
  }

  /** `seconds` on, the feet at `feet`: read them when it is time, and answer whether anything new is drawn. */
  tick(feet: Point, seconds: number): boolean {
    this.since += seconds;
    if (this.since < REVEAL.everyS) return false;
    this.since = 0;
    const last = this.last;
    this.last = feet;
    let found = false;
    const step = last ? Math.hypot(feet[0] - last[0], feet[1] - last[1], feet[2] - last[2]) : 0;
    if (last && step > REVEAL.trailM && step <= REVEAL.fillM) {
      const steps = Math.ceil(step / (REVEAL.trailM / 2));
      for (let each = 1; each < steps; each++) {
        const share = each / steps;
        const between: Point = [
          last[0] + (feet[0] - last[0]) * share,
          last[1] + (feet[1] - last[1]) * share,
          last[2] + (feet[2] - last[2]) * share,
        ];
        found = this.walk(between, false) || found;
      }
    }
    return this.walk(feet) || found;
  }

  /** Marks the metre under `feet` walked; a metre new to the trail draws its cell, or the whole room it is in. A room
   *  is drawn only where the feet were `read`, never from a point between two reads: a step cut across a corner never
   *  draws the room past it (a hidden vault's above all). */
  private walk(feet: Point, read = true): boolean {
    const key = `${Math.floor(feet[0] / REVEAL.trailM)},${Math.floor(feet[1] / REVEAL.trailM)},${Math.round(feet[2] * 2) / 2}`;
    if (this.walked.has(key)) return false;
    const size = this.cells.size;
    const { layout, storeys } = this;
    const storey = storeyOfFeet(layout, storeys, feet);
    const [column, row] = [Math.floor(feet[0] / layout.cell), Math.floor(feet[1] / layout.cell)];
    const room = this.rooms.get(layout.cells[cellIndex(layout, storey, column, row)] ?? -1);
    if (room && !read) return false;
    this.walked.add(key);
    if (kindAt(layout, storeys, storey, column, row) === 'rock') return false;
    for (const index of room ?? [cellIndex(layout, storey, column, row)]) this.see(index);
    return this.cells.size > size;
  }

  /** Draws a cell by its storey-major index; a flight's cell on both the storeys it joins. */
  private see(index: number): void {
    const { layout, storeys } = this;
    this.cells.add(index);
    const plane = index % storeys.plane;
    const storey = (index - plane) / storeys.plane;
    if (kindAt(layout, storeys, storey, plane % layout.columns, Math.floor(plane / layout.columns)) !== 'stair') return;
    const flight = storeys.stairs.find((stair) => stair.cells.includes(plane));
    if (flight) for (const each of [flight.upper, flight.upper + 1]) this.cells.add(each * storeys.plane + plane);
  }
}
