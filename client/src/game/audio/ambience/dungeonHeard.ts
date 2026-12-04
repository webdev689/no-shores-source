// Where a listener stands in a dungeon, as its ambience hears it: the style of the cell under them (a dungeon's last
// block may stand in another style), how deep their storey lies, whether the room is one of dread, and whether its
// torches burn or stand cold (`dungeonDread.ts`). In a story mission's dig (`dungeonDig.ts`) besides: the wind at the
// mouth dying out as they go in, the picks of the next post's diggers heard from its room ahead until they come
// into it or a fight begins, and the hum from the pit at the dig, growing nearer it, quiet once its boss has fallen.
// By a great space's waterfall, its water falling, heard from the stretch of it nearest the listener.
import { coldRooms, DREAD_ROLES } from '../../dungeonDread.ts';
import { digOf } from '../../dungeonDig.ts';
import { type DungeonLayout, floorOf, storeyAt, styleAt } from '../../dungeonLayout.ts';

type Point3 = readonly [number, number, number];

/** A dungeon's ambience's place, but its climate: its style's key, and its drives (`dungeonScapes.ts`); in a dig, the
 *  points its picks and its hum stand at. */
export interface DungeonHeard {
  readonly style: string;
  /** From the top storey (0.2) to five down (1), so the top still hears a little of what lies deep. */
  readonly deep: number;
  readonly dread: number;
  readonly lit: number;
  /** In a dig: 1 at its mouth, dying out going in; 1 while its picks are heard; its hum, from the dig's far reach to
   *  1 at the pit; and 1 anywhere in it. Each 0 in any other dungeon. */
  readonly mouth?: number;
  readonly picks?: number;
  readonly hum?: number;
  readonly tithe?: number;
  readonly dig?: { readonly pit: Point3 | null; readonly picks: Point3 | null };
  /** A great space's waterfall: 1 by it, dying out away from it; where its water falls nearest the listener. */
  readonly falls?: number;
  readonly fallsAt?: Point3 | null;
}

/** What a dig's sounds hang on as it goes: whether the listener's fight is on, and whether its boss has fallen. */
export interface DigNow {
  readonly fighting: boolean;
  readonly fallen: boolean;
  /** The trip into the run, so a run gone into again hears its posts afresh; the layout itself where none is told. */
  readonly trip?: object;
  /** The mission's fights cleared, by their places (`clearedFights`): their posts are heard no more that trip. */
  readonly cleared?: ReadonlySet<string>;
}

/** The storey the deep reaches its most at, counted from the top. */
const DEEPEST = 4;
/** How far the wind is heard in from the mouth, the picks from their post and the hum from the pit, metres. */
export const DIG_HEARD_M = { mouth: 45, picks: 55, hum: 40 } as const;
/** How far a waterfall is heard, metres: a great space's whole width. */
export const FALLS_HEARD_M = 45;
/** Each layout's cold rooms, worked out once. */
const cold = new WeakMap<DungeonLayout, ReadonlySet<number>>();
/** Each trip's posts its listener has come into or seen cleared, so their diggers are heard no more. */
const entered = new WeakMap<object, Set<number>>();

/** Where `[x, y, z]` stands in `layout`: a corridor is lit, its torches never cold. */
export function dungeonHeardAt(
  layout: DungeonLayout,
  [x, y, z]: readonly [number, number, number],
  now: DigNow = { fighting: false, fallen: false },
): DungeonHeard {
  const storey = storeyAt(layout, z);
  const [column, row] = [Math.floor(x / layout.cell), Math.floor(y / layout.cell)];
  const inside = column >= 0 && row >= 0 && column < layout.columns && row < layout.rows;
  const cell = (storey * layout.rows + row) * layout.columns + column;
  const room = inside ? (layout.cells[cell] ?? -1) : -1;
  const style = (inside ? styleAt(layout, cell) : null) ?? layout.style;
  const dread = room >= 0 && DREAD_ROLES.has(layout.rooms[room]?.role ?? '') ? 1 : 0;
  let colds = cold.get(layout);
  if (!colds) cold.set(layout, (colds = coldRooms(layout)));
  const heard = {
    style,
    deep: 0.2 + 0.8 * Math.min(1, storey / DEEPEST),
    dread,
    lit: room >= 0 && colds.has(room) ? 0 : 1,
  };
  return { ...heard, ...digHeard(layout, [x, y, z], room, now), ...fallsHeard(layout, [x, y, z]) };
}

/** The nearest waterfall's sound: its water falls the whole height of its column, from its cleft to its pool. */
function fallsHeard(layout: DungeonLayout, listener: Point3) {
  let [falls, fallsAt] = [0, null as Point3 | null];
  for (const space of layout.spaces ?? []) {
    const spectacle = space.sights?.spectacle;
    if (spectacle?.kind !== 'falls') continue;
    const [x, y] = spectacle.pool;
    const water: Point3 = [x, y, Math.min(spectacle.top, Math.max(spectacle.foot, listener[2]))];
    const near = 1 - Math.hypot(water[0] - listener[0], water[1] - listener[1], water[2] - listener[2]) / FALLS_HEARD_M;
    if (near > falls) [falls, fallsAt] = [near, water];
  }
  return { falls, fallsAt };
}

/** A dig's own drives where the listener stands in room `room` (or a way, below 0); none outside a dig. */
function digHeard(layout: DungeonLayout, listener: Point3, room: number, now: DigNow) {
  const dig = digOf(layout);
  const fights = layout.mission?.fights ?? [];
  if (!dig) return { mouth: 0, picks: 0, hum: 0, tithe: 0 };
  const near = (point: Point3 | null, reach: number) =>
    point
      ? Math.max(0, 1 - Math.hypot(point[0] - listener[0], point[1] - listener[1], point[2] - listener[2]) / reach)
      : 0;
  const arrival: Point3 = [layout.arrival.x, layout.arrival.y, layout.arrival.z ?? 0];
  const trip = now.trip ?? layout;
  const posts = entered.get(trip) ?? new Set<number>();
  entered.set(trip, posts);
  if (fights.some((fight) => fight.room === room)) posts.add(room);
  // A post cleared, whoever cleared it, is heard no more: no diggers work among the dead.
  for (const fight of fights) if (now.cleared?.has(fight.place)) posts.add(fight.room);
  // The next post not yet come into, its diggers at work in its room's middle.
  const next = fights.find((fight) => !fight.boss && !posts.has(fight.room));
  const post = next ? layout.rooms[next.room] : undefined;
  const picks: Point3 | null = post
    ? [
        (post.x + post.width / 2) * layout.cell,
        (post.y + post.depth / 2) * layout.cell,
        floorOf(layout, post.storey ?? 0) + 1.2,
      ]
    : null;
  return {
    mouth: near(arrival, DIG_HEARD_M.mouth),
    picks: picks && !now.fighting && near(picks, DIG_HEARD_M.picks) > 0 ? 1 : 0,
    hum: now.fallen ? 0 : near(dig.hum, DIG_HEARD_M.hum),
    tithe: 1,
    dig: { pit: now.fallen ? null : dig.hum, picks },
  };
}
