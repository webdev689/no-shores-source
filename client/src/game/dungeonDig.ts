// The Grey Tithe's dig under the Downs: a story mission's run (`DungeonLayout.mission`) dressed so the place tells
// its story, by the page alone where no body meets it, so the rules never know it. Going deeper the Tithe's lamps
// thin out and more torches stand cold; ship's timber holds the roof; rails, carts, spoil and dropped tools lie
// along the ways; a side way has caved in; water stands and runs; frost grows near the dig. The dig's chamber holds a
// great pit under staked tarpaulins, a cold light under their edges, the ledgers and crates in a corner of it. Each is
// drawn from where it stands (`kitHash`), so every machine lays the same.
import { CORRIDOR, type DungeonLayout } from './dungeonLayout.ts';
import { besideCell, centreOf, columnRow, isOpen, rockOn, SIDES, stepOf, wallPoint, wayTurns } from './dungeonCells.ts';
import { ceilingHeights } from './dungeonCeilings.ts';
import { kitHash } from './dungeonKits.ts';
import { type StoreyPlane, storeyPlanes } from './dungeonStoreyPlanes.ts';

type Point = readonly [number, number, number];
type Flat = readonly [number, number];

/** A set of ship's timber holding a way's roof: two posts at its walls and a cap across, `across` the axis the cap
 *  spans (0 east to west, the way running north to south), from its middle out to each post (m), its cap's foot over
 *  the floor (m); a hull's curved ribs or a mast cut down, and whether a lantern hangs from it. */
export interface TimberSet {
  readonly at: Flat;
  readonly across: 0 | 1;
  readonly half: number;
  readonly cap: number;
  readonly ship: 'ribs' | 'mast';
  readonly lamp: boolean;
}

/** Something laid on the floor where it stands: a cart (full of spoil or not), a pick, a shovel, a bucket, a heap of
 *  spoil or a puddle; its middle, its turn (radians from east) and its size. */
export interface Laid {
  readonly kind: 'cart' | 'spoilCart' | 'pick' | 'shovel' | 'bucket' | 'heap' | 'puddle';
  readonly at: Flat;
  readonly turn: number;
  readonly size: number;
}

/** A run of the dig along a straight way's cell: from one edge to the other along `along` (0 east, 1 south). */
export interface Run {
  readonly from: Flat;
  readonly to: Flat;
  /** Off the way's middle, across it (m): 0 the rails', a channel's beside a wall. */
  readonly off: number;
}

/** A side way caved in on a wall: the wall's middle, the side it stands on and how wide its frame is (m). */
export interface Fall {
  readonly at: Flat;
  readonly side: number;
  readonly width: number;
}

/** Frost on a cell's rock wall: the wall's middle, its side, how far along the wall from its middle (m), its width
 *  and how high it grows (m). */
export interface Frost {
  readonly at: Flat;
  readonly side: number;
  readonly shift: number;
  readonly width: number;
  readonly height: number;
}

/** The dig's pit on the cells the rules keep solid: its middle and its half sizes east and south (m), its kerb's
 *  height, and the Tithe's ledgers and crates in the chamber's quiet corner, each a forged prop's model, where it
 *  stands and its yaw; and the lamp post beside them, its foot and the way its arm reaches (radians from east). */
export interface Pit {
  readonly at: Flat;
  readonly half: Flat;
  /** How high its kerb stands over the floor (m), as the rules' solid does. */
  readonly kerb: number;
  readonly crates: readonly (readonly [model: number, x: number, y: number, yaw: number, stacked: number])[];
  readonly lectern: readonly [x: number, y: number, yaw: number];
  readonly post: readonly [x: number, y: number, arm: number];
  /** The corner of the canvas that has slipped, turned back off the pit, east and south of its middle (each 1 or
   *  -1): the one toward the chamber's way in, so the hollow is glimpsed from there. */
  readonly slipped: Flat;
}

/** One storey of the dig, every height from its own floor. */
export interface DigStorey {
  readonly storey: number;
  readonly floor: number;
  readonly sets: readonly TimberSet[];
  readonly rails: readonly Run[];
  readonly channels: readonly Run[];
  readonly laid: readonly Laid[];
  readonly falls: readonly Fall[];
  readonly frost: readonly Frost[];
  readonly pit: Pit | null;
}

/** The whole dig: each storey's, the rooms whose torches stand cold, and its lanterns' and its pit's light. */
export interface Dig {
  readonly storeys: readonly DigStorey[];
  readonly cold: ReadonlySet<number>;
  /** Each set's lantern's light, under its cap, every height absolute. */
  readonly lamps: readonly Point[];
  /** The lantern's light on the ledgers' post by the pit, absolute; none without a pit. */
  readonly ledgersLamp: Point | null;
  /** Where the pit's hum stands, under its canvas, absolute: what the ear hears and the look frames. */
  readonly hum: Point | null;
  /** The pit's cold lights seeping from under its canvas (`seepsOf`), absolute. */
  readonly seeps: readonly Point[];
}

/** The forged props the ledgers stand as (content/forged/props.json): two crates and a lectern. */
export const LEDGER_PROPS = { crate: 41816, longCrate: 41817, lectern: 41021 } as const;

/** By a block's depth from the way in (0) to the dig (the last), how likely: a set hangs a lantern; a room's torches
 *  stand cold; a cell lays a pick, a shovel or a bucket, a cart, a heap of spoil, a puddle; and a rock face grows
 *  frost. A fight's room, the diggers' post, lays more of the tools. */
const BY_DEPTH = {
  lamp: [1, 0.55, 0.3, 0.12, 0],
  cold: [0, 0.2, 0.45, 0.65, 0.8],
  tool: [0.04, 0.05, 0.06, 0.07, 0.1],
  cart: [0.05, 0.06, 0.06, 0.05, 0.04],
  heap: [0.04, 0.06, 0.07, 0.08, 0.08],
  puddle: [0.02, 0.04, 0.07, 0.1, 0.12],
  frost: [0, 0, 0, 0.14, 0.55],
} as const;
const POST_TOOLS = 0.3;
/** A timber set stands every this many cells along a straight way. */
const SET_EVERY = 3;
/** How far in from a way's rock wall a set's post stands, clear of its bulge (m); its cap's foot under the rock at
 *  the lowest, at most and at least. */
const POST_IN_M = 0.4;
const CAP = { under: 0.15, most: 3.4, least: 2.3 } as const;
/** How far off its wall a cart, a heap or a channel's middle stands (m): a channel's launder runs inside the posts of
 *  the sets over its way (`POST_IN_M` and a mast's half width), clear of them by a hand. */
const OFF_WALL_M = { cart: 0.75, heap: 0.7, channel: 0.79 } as const;
/** A channel's timber launder, from its middle (m): its water, its planks' middles and its ties' ends. */
export const LAUNDER_M = { water: 0.16, plank: 0.19, tie: 0.24 } as const;
/** How far out from the rails' middle their sleepers reach (m). */
export const SLEEPER_HALF_M = 0.55;

/** A number from 0 to 1 for a thing at a cell, the same everywhere. */
const drawOf = (layout: DungeonLayout, cell: number, salt: string) => kitHash(layout.name, cell, salt) / 4_294_967_296;

/** The block (its number in the way's order) a storey's cell lies in, -1 for none. */
export function blockOf(layout: DungeonLayout, cell: number): number {
  const mission = layout.mission;
  if (!mission) return -1;
  const [column, row] = columnRow(layout, cell % (layout.columns * layout.rows));
  const square = [Math.floor(column / mission.blockCells), Math.floor(row / mission.blockCells)];
  return mission.squares.findIndex(([east, south]) => east === square[0] && south === square[1]);
}

/** How deep a block lies, from the way in's (0) to the dig's (the last). */
const depthOf = (block: number) => Math.min(BY_DEPTH.lamp.length - 1, Math.max(0, block)) as 0 | 1 | 2 | 3 | 4;

/** The dig of each mission layout, worked out once. */
const digs = new WeakMap<DungeonLayout, Dig>();

/** The dig a story mission's run is dressed as; none for any other dungeon. */
export function digOf(layout: DungeonLayout): Dig | null {
  if (!layout.mission) return null;
  const known = digs.get(layout);
  if (known) return known;
  const planes = storeyPlanes(layout);
  const storeys = planes.map((plane) => storeyOf(layout, plane));
  const lamps = storeys.flatMap((each) =>
    each.sets
      .filter((set) => set.lamp)
      .map((set): Point => [set.at[0], set.at[1], each.floor + set.cap - LAMP_UNDER_CAP_M]),
  );
  const pitStorey = storeys.find((each) => each.pit);
  const pit = pitStorey?.pit;
  const hum: Point | null = pit && pitStorey ? [pit.at[0], pit.at[1], pitStorey.floor + 0.3] : null;
  const seeps = pit && pitStorey ? seepsOf(pit, pitStorey.floor) : [];
  const ledgersLamp: Point | null =
    pit && pitStorey
      ? [
          pit.post[0] + Math.cos(pit.post[2]) * POST_ARM_M,
          pit.post[1] + Math.sin(pit.post[2]) * POST_ARM_M,
          pitStorey.floor + POST_LAMP_M,
        ]
      : null;
  const dig = { storeys, cold: coldOf(layout), lamps, ledgersLamp, hum, seeps };
  digs.set(layout, dig);
  return dig;
}

/** How far under a set's cap its lantern's light hangs, and how high the ledgers' post holds its lantern (m). */
export const LAMP_UNDER_CAP_M = 0.75;
export const POST_LAMP_M = 2.1;
/** How far out from the ledgers' post its arm holds the lantern (m). */
export const POST_ARM_M = 0.45;

/** The rooms whose torches stand cold, more the deeper the block; never the way in's or a post's, which must be lit
 *  to be read; and always the dig's, lit by the cold light from its pit and the Tithe's lantern by the ledgers, so the
 *  pit's light is the strongest there. */
function coldOf(layout: DungeonLayout): ReadonlySet<number> {
  const mission = layout.mission;
  const posts = (mission?.fights ?? []).filter((fight) => !fight.boss).map((fight) => fight.room);
  const kept = new Set([layout.wayIn.room, layout.end, ...posts]);
  const cold = new Set<number>(mission?.pit ? [layout.end] : []);
  const firstCell = new Map<number, number>();
  layout.cells.forEach((room, cell) => {
    if (room >= 0 && !firstCell.has(room)) firstCell.set(room, cell);
  });
  layout.rooms.forEach((_room, number) => {
    const cell = firstCell.get(number);
    if (kept.has(number) || cell === undefined) return;
    const chance = BY_DEPTH.cold[depthOf(blockOf(layout, cell))];
    if (kitHash(layout.name, number, 'dig cold') / 4_294_967_296 < chance) cold.add(number);
  });
  return cold;
}

/** One storey's dig, laid from its own floor (`plane.layout`). */
function storeyOf(whole: DungeonLayout, plane: StoreyPlane): DigStorey {
  const { layout } = plane;
  const heightOf = ceilingHeights(layout);
  const torchCells = new Set(layout.torches.map(([x, y]) => cellAtOf(layout, x, y)));
  const fightRooms = new Set((whole.mission?.fights ?? []).map((fight) => fight.room));
  const mines = (block: number) => (whole.mission?.blockLooks[block] ?? 0) === 1;
  const sets: TimberSet[] = [];
  const rails: Run[] = [];
  const channels: Run[] = [];
  const laid: Laid[] = [];
  const frost: Frost[] = [];
  const fallsOf = new Map<number, Fall & { readonly draw: number }>();
  const plane2 = layout.columns * layout.rows;
  const pitCells = new Set(whole.mission?.pit?.cells ?? []);
  const pit = pitOf(whole, plane);
  // The ledgers' corner grows no frost: its rime stands a hand off the wall, where the crates and lectern stand, on
  // whichever cell's wall it grows (a cave's cut corner is two cells' walls).
  const ledgers = pit?.crates.map(([, x, y]) => [x, y] as const) ?? [];
  const byLedgers = ([wallX, wallY]: readonly [number, number], width: number) =>
    ledgers.some(([x, y]) => Math.hypot(wallX - x, wallY - y) < layout.cell * 0.75 + width / 2);
  for (let cell = 0; cell < plane2; cell++) {
    const kind = layout.cells[cell] ?? -2;
    if (!isOpen(layout, cell) || kind < CORRIDOR || pitCells.has(cell + plane.storey * plane2)) continue;
    const block = blockOf(whole, cell);
    if (block < 0) continue;
    const depth = depthOf(block);
    const chance = (salt: string) => drawOf(layout, cell, salt);
    const [x, y] = centreOf(layout, cell);
    const turns = kind === CORRIDOR ? wayTurns(layout, cell) : null;
    if (turns !== null) {
      // A straight way: rails down its middle, a channel by one wall in the deeper blocks, a set every few cells.
      const along = stepOf(turns === 0 ? 0 : 1);
      const half = layout.cell / 2;
      const from: Flat = [x - along[0] * half, y - along[1] * half];
      const to: Flat = [x + along[0] * half, y + along[1] * half];
      rails.push({ from, to, off: 0 });
      if (depth >= 2)
        channels.push({ from, to, off: (half - OFF_WALL_M.channel) * (blockSide(whole, block) ? 1 : -1) });
      const [column, row] = columnRow(layout, cell);
      const step = turns === 0 ? column : row;
      if (!mines(block) && step % SET_EVERY === 0 && !torchCells.has(cell)) {
        const across = turns === 0 ? 1 : 0;
        const roof = Math.min(
          heightOf(cell)(
            x + (across === 0 ? -1 : 0) * (half - POST_IN_M),
            y + (across === 1 ? -1 : 0) * (half - POST_IN_M),
          ),
          heightOf(cell)(
            x + (across === 0 ? 1 : 0) * (half - POST_IN_M),
            y + (across === 1 ? 1 : 0) * (half - POST_IN_M),
          ),
          heightOf(cell)(x, y),
        );
        const cap = Math.min(CAP.most, Math.max(CAP.least, roof - CAP.under));
        if (roof - CAP.under >= CAP.least)
          sets.push({
            at: [x, y],
            across,
            half: half - POST_IN_M,
            cap,
            ship: chance('ship') < 0.6 ? 'ribs' : 'mast',
            lamp: chance('lamp') < BY_DEPTH.lamp[depth],
          });
      }
    }
    const walls = SIDES.filter((side) => rockOn(layout, cell, side));
    // What the diggers left lying: more in their posts' rooms and at the dig.
    const tools = fightRooms.has(kind) ? POST_TOOLS : BY_DEPTH.tool[depth];
    if (chance('tool') < tools) {
      const kinds = ['pick', 'shovel', 'bucket'] as const;
      const tool = kinds[Math.floor(chance('tool kind') * kinds.length)] ?? 'pick';
      const spread = layout.cell / 2 - 0.6;
      laid.push({
        kind: tool,
        at: [x + (chance('tool east') - 0.5) * 2 * spread, y + (chance('tool south') - 0.5) * 2 * spread],
        turn: chance('tool turn') * Math.PI * 2,
        size: 1,
      });
    }
    if (kind >= 0 && walls.length === 1 && kind !== whole.end && !torchCells.has(cell)) {
      const side = walls[0] ?? 0;
      const [east, south] = stepOf(side);
      const turn = Math.atan2(east, -south);
      const offWall = (off: number): Flat => [x + east * (layout.cell / 2 - off), y + south * (layout.cell / 2 - off)];
      if (chance('cart') < BY_DEPTH.cart[depth])
        laid.push({ kind: chance('spoil') < 0.7 ? 'spoilCart' : 'cart', at: offWall(OFF_WALL_M.cart), turn, size: 1 });
      else if (chance('heap') < BY_DEPTH.heap[depth])
        laid.push({ kind: 'heap', at: offWall(OFF_WALL_M.heap), turn, size: 0.7 + chance('heap size') * 0.6 });
      // Each block's one caved-in side way: on the wall whose draw is least, but a fight's room or the dig's.
      const draw = chance('fall');
      const known = fallsOf.get(block);
      if (!fightRooms.has(kind) && !mines(block) && (!known || draw < known.draw))
        fallsOf.set(block, { at: wallPoint(layout, cell, side), side, width: 2.2, draw });
    }
    if (kind >= 0 && chance('puddle') < BY_DEPTH.puddle[depth])
      laid.push({
        kind: 'puddle',
        at: [x, y],
        turn: chance('puddle turn') * Math.PI,
        size: 0.5 + chance('pool') * 0.6,
      });
    for (const side of walls) {
      const [wall, width] = [wallPoint(layout, cell, side), 0.8 + chance(`frost wide ${side}`) * 1.4];
      if (chance(`frost ${side}`) >= BY_DEPTH.frost[depth] || byLedgers(wall, width)) continue;
      frost.push({
        at: wall,
        side,
        shift: (chance(`frost along ${side}`) - 0.5) * layout.cell * 0.5,
        width,
        height: 0.4 + chance(`frost high ${side}`) * 1.1 * (depth === 4 ? 1.3 : 1),
      });
    }
  }
  const falls = [...fallsOf.values()].map(({ at, side, width }) => ({ at, side, width }));
  return {
    storey: plane.storey,
    floor: plane.floor,
    sets,
    rails,
    channels,
    laid,
    falls,
    frost,
    pit,
  };
}

/** Which wall of its ways a block's channel runs by: the same all down the block, so it reads as one run of water. */
const blockSide = (layout: DungeonLayout, block: number) => kitHash(layout.name, block, 'dig channel') % 2 === 0;

/** The cell a point stands in on a storey's plane. */
const cellAtOf = (layout: DungeonLayout, x: number, y: number) =>
  Math.floor(y / layout.cell) * layout.columns + Math.floor(x / layout.cell);

/** The pit in the dig's chamber, the end room, on its storey: on the cells the rules dig it on and keep solid
 *  (`MissionLaid.pit`), the ledgers in the chamber's corner where no body walks; none on any other storey, or where
 *  the rules dug none. */
function pitOf(whole: DungeonLayout, plane: StoreyPlane): Pit | null {
  const room = whole.rooms[whole.end];
  const dug = whole.mission?.pit;
  if (!room || !dug || (room.storey ?? 0) !== plane.storey) return null;
  const [west, north, east, south] = dug.span;
  const half: Flat = [(east - west) / 2, (south - north) / 2];
  const middle: Flat = [(west + east) / 2, (north + south) / 2];
  const [cornerX, cornerY, inX, inY] = quietCorner(whole, plane);
  // Each piece `along` the corner's east or west wall and `off` it, or along its north or south wall.
  const byX = (off: number, along: number): Flat => [cornerX + inX * off, cornerY + inY * along];
  const byY = (along: number, off: number): Flat => [cornerX + inX * along, cornerY + inY * off];
  // Faced into the chamber: the crates off the corner's east or west wall, the lectern off its north or south wall.
  const [facingX, facingY] = [Math.atan2(inX, 0), Math.atan2(0, -inY)];
  const [stack, long] = [byX(LEDGERS.stack, LEDGERS.stack), byX(LEDGERS.off, LEDGERS.long)];
  const lectern = byY(LEDGERS.lectern, LEDGERS.lecternOff);
  const post = byX(LEDGERS.post, LEDGERS.post);
  return {
    at: middle,
    half,
    kerb: dug.kerb,
    crates: [
      [LEDGER_PROPS.crate, stack[0], stack[1], facingX, 0],
      [LEDGER_PROPS.crate, stack[0], stack[1], facingX + 0.2, 1],
      [LEDGER_PROPS.longCrate, long[0], long[1], facingX - 0.1, 0],
    ],
    lectern: [lectern[0], lectern[1], facingY],
    post: [post[0], post[1], Math.atan2(inY, inX)],
    slipped: slippedOf(plane, whole.end, middle),
  };
}

/** Where the ledgers stand in the chamber's corner, from its walls (m): the stacked crates this far off both, the
 *  long crate this far off the east or west wall and along it, the lectern along the north or south wall and off it,
 *  and the lantern's post this far off both, in the corner itself. */
const LEDGERS = { stack: 0.68, off: 0.5, long: 1.75, lectern: 1.75, lecternOff: 0.35, post: 0.1 } as const;
/** How near two corners' distances to their nearest openings count as the same (m). */
const TIE_M = 0.25;

/** The chamber's corner where no body walks: of the end room's four, the one farthest from its nearest opening (a
 *  doorway's mouth or the portal), and of two as far (within `TIE_M`), the one farther from the portal; its point,
 *  and the ways into the room from it, east and south (each 1 or -1). */
function quietCorner(whole: DungeonLayout, plane: StoreyPlane): readonly [number, number, number, number] {
  const { layout } = plane;
  const room = whole.rooms[whole.end]!;
  const side = layout.cell;
  const mouths: Flat[] = [[whole.portal.x, whole.portal.y]];
  layout.cells.forEach((owner, cell) => {
    if (owner !== whole.end) return;
    for (const wall of SIDES) {
      const beside = besideCell(layout, cell, wall);
      if (beside !== null && isOpen(layout, beside) && layout.cells[beside] !== whole.end)
        mouths.push(wallPoint(layout, cell, wall));
    }
  });
  const [west, north] = [room.x * side, room.y * side];
  const [east, south] = [west + room.width * side, north + room.depth * side];
  const corners = [
    [west, north, 1, 1],
    [east, north, -1, 1],
    [east, south, -1, -1],
    [west, south, 1, -1],
  ] as const;
  const nearest = ([x, y]: readonly number[]) =>
    Math.min(...mouths.map(([atX, atY]) => Math.hypot(atX - x!, atY - y!)));
  const portal = ([x, y]: readonly number[]) => Math.hypot(whole.portal.x - x!, whole.portal.y - y!);
  return corners.reduce((best, each) =>
    nearest(each) > nearest(best) + TIE_M ||
    (Math.abs(nearest(each) - nearest(best)) <= TIE_M && portal(each) > portal(best))
      ? each
      : best,
  );
}

/** The canvas's corner toward the chamber's way in: the middle of the cells the end room opens onto, else its
 *  south-east. */
function slippedOf(plane: StoreyPlane, end: number, middle: Flat): Flat {
  const { layout } = plane;
  const doors: Flat[] = [];
  layout.cells.forEach((room, cell) => {
    if (room !== end) return;
    for (const side of SIDES) {
      const beside = besideCell(layout, cell, side);
      if (beside !== null && isOpen(layout, beside) && layout.cells[beside] !== end)
        doors.push(centreOf(layout, beside));
    }
  });
  const [east, south] = doors.reduce(([sumX, sumY], [x, y]) => [sumX + x - middle[0], sumY + y - middle[1]], [
    0, 0,
  ] as readonly [number, number]);
  return [east < 0 ? -1 : 1, south < 0 ? -1 : 1];
}

/** The feet of the shear legs over the pit, the two spars standing on the kerb's timbers where no body walks, on the
 *  corners off the diagonal through the slipped one, so the look across the pit from the way in passes between them;
 *  each leans to their head 3.2 m over its middle; every height from its floor. */
export const SHEAR_HEAD_M = 3.2;
/** How far in from the pit's edge a shear leg's foot stands on the kerb (m): the middle of its timbers. */
const SHEAR_IN_M = 0.12;
export function shearFeet(pit: Pit): readonly Point[] {
  const [halfX, halfY] = [pit.half[0] - SHEAR_IN_M, pit.half[1] - SHEAR_IN_M];
  const [east, south] = pit.slipped;
  return [
    [pit.at[0] + east * halfX, pit.at[1] - south * halfY, pit.kerb],
    [pit.at[0] - east * halfX, pit.at[1] + south * halfY, pit.kerb],
  ];
}

/** How deep the pit's hollow falls under its floor (m), and how far out past its edge, and how high over its floor,
 *  each seep of its cold light shines from under the canvas's hem: low and just out, so it pools on the floor round
 *  the kerb and lights the canvas's underside and the legs of those standing by it. */
export const PIT_DEEP_M = 3.2;
export const SEEP_OUT_M = 0.3;
export const SEEP_UP_M = 0.22;

/** The pit's cold lights: two seeping from under each edge of its canvas, low, and one down in its hollow lighting
 *  the walls the gaps show; every height absolute. */
function seepsOf(pit: Pit, floor: number): Point[] {
  const [x, y] = pit.at;
  const [halfX, halfY] = pit.half;
  const [outX, outY] = [halfX + SEEP_OUT_M, halfY + SEEP_OUT_M];
  const edges = [-1, 1].flatMap((side) =>
    [-0.45, 0.45].flatMap((along): Point[] => [
      [x + side * outX, y + along * halfY * 2 * 0.6, floor + SEEP_UP_M],
      [x + along * halfX * 2 * 0.6, y + side * outY, floor + SEEP_UP_M],
    ]),
  );
  return [...edges, [x, y, floor - PIT_DEEP_M * 0.4]];
}
