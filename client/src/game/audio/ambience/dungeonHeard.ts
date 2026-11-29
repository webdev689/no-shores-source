// Where a listener stands in a dungeon, as its ambience hears it: the style of the cell under them (a dungeon's last
// block may stand in another style), how deep their storey lies, whether the room is one of dread, and whether its
// torches burn or stand cold (`dungeonDread.ts`).
import { coldRooms, DREAD_ROLES } from '../../dungeonDread.ts';
import { type DungeonLayout, storeyAt, styleAt } from '../../dungeonLayout.ts';

/** A dungeon's ambience's place, but its climate: its style's key, and its drives (`dungeonScapes.ts`). */
export interface DungeonHeard {
  readonly style: string;
  /** From the top storey (0.2) to five down (1), so the top still hears a little of what lies deep. */
  readonly deep: number;
  readonly dread: number;
  readonly lit: number;
}

/** The storey the deep reaches its most at, counted from the top. */
const DEEPEST = 4;
/** Each layout's cold rooms, worked out once. */
const cold = new WeakMap<DungeonLayout, ReadonlySet<number>>();

/** Where `[x, y, z]` stands in `layout`: a corridor is lit, its torches never cold. */
export function dungeonHeardAt(layout: DungeonLayout, [x, y, z]: readonly [number, number, number]): DungeonHeard {
  const storey = storeyAt(layout, z);
  const [column, row] = [Math.floor(x / layout.cell), Math.floor(y / layout.cell)];
  const inside = column >= 0 && row >= 0 && column < layout.columns && row < layout.rows;
  const cell = (storey * layout.rows + row) * layout.columns + column;
  const room = inside ? (layout.cells[cell] ?? -1) : -1;
  const style = (inside ? styleAt(layout, cell) : null) ?? layout.style;
  const dread = room >= 0 && DREAD_ROLES.has(layout.rooms[room]?.role ?? '') ? 1 : 0;
  let colds = cold.get(layout);
  if (!colds) cold.set(layout, (colds = coldRooms(layout)));
  return { style, deep: 0.2 + 0.8 * Math.min(1, storey / DEEPEST), dread, lit: room >= 0 && colds.has(room) ? 0 : 1 };
}
