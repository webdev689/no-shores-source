// A dungeon as the page reads it: room-wasm's `room_dungeon` answer, and what the movement rules and the camera stand
// on in it.
import { startRoomDoor } from '../../../server/roomDoor.ts';
import type { LaidBox } from '../rules/brokenCourse.ts';
import type { Block } from '../rules/movementRules.ts';

type Triple = readonly [number, number, number];

/** A dungeon style's key: the Forge's crypt, hall, cells and temple, its cave and mine, and the passages' chalk and
 *  barrow. */
export type StyleKey = 'crypt' | 'halls' | 'cells' | 'sanctum' | 'caverns' | 'mines' | 'chalk' | 'barrow';

/** What a room's ceiling is drawn as: flat, a barrel vault along its longer side, a dome, or rough rock. */
export type CeilingForm = 'flat' | 'vault' | 'dome' | 'cave';

/** A light that is not a wall's torch, by its kind's number: what it is drawn as and how it lights. */
export const FIXTURE = {
  brazier: 0,
  candles: 1,
  crystals: 2,
  lantern: 3,
  hearth: 4,
  fungus: 5,
  greatBrazier: 6,
} as const;

/** A patrol's dungeon as `room_dungeon` answers it (crates/room-wasm/src/dungeon_door.rs): x east and y south from
 *  its north-west corner, z up from its top storey's floor, every z absolute. `cells`, `ceilings` and `cellLooks`
 *  hold a plane of `columns` by `rows` for each storey, storey by storey. A cell is -2 rock, -1 corridor, -3 a
 *  flight's, -4 open air over the storey under it, or its room's number; a side is 0 east, 1 south, 2 west, 3 north; a
 *  torch is x, y, z and its wall's side; a fixture x, y, z and its kind (`FIXTURE`); a frame is its room's cell, the
 *  side its corridor lies on and its height over its floor; a pillar its corner and its top; a box min x, min y, max x,
 *  max y, bottom and top: the jambs, then the pillars, then the props' solids, then the fixtures', then the
 *  dressing's (murals', statues' and relics'), then the landmarks'. */
export interface DungeonLayout {
  readonly name: string;
  /** The first block's style, which names the dungeon. */
  readonly style: StyleKey;
  /** The first look's two picture sets. */
  readonly pictures: readonly [number, number];
  /** Each look a part of the dungeon wears: its style and its two picture sets, the first block's look first. */
  readonly looks: readonly { readonly style: StyleKey; readonly pictures: readonly [number, number] }[];
  /** Each cell's look, by its number among `looks`; -1 for rock. */
  readonly cellLooks: readonly number[];
  readonly cell: number;
  readonly columns: number;
  readonly rows: number;
  /** Its storeys, STOREY_M apart downward, each at its floor; none answered is read as one. */
  readonly storeys?: number;
  readonly storeyM?: number;
  readonly floors?: readonly number[];
  /** Each flight: the storey at its head, its four cells head first and its landings, as plane indices. */
  readonly stairs?: readonly Stair[];
  readonly cells: readonly number[];
  /** Each open cell's ceiling over its own floor. */
  readonly ceilings: readonly number[];
  /** Each room's rectangle, its ceiling's height and its walk from the way in, its purpose and its name, how its
   *  ceiling is drawn and its look. */
  readonly rooms: readonly {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly depth: number;
    readonly height: number;
    readonly walk: number;
    readonly role: string;
    readonly name: string;
    readonly ceiling: CeilingForm;
    readonly look: number;
    readonly storey?: number;
  }[];
  readonly end: number;
  readonly wayIn: { readonly cell: number; readonly side: number; readonly room: number };
  readonly arrival: { readonly x: number; readonly y: number; readonly z?: number; readonly bearing: number };
  readonly exitDoor: {
    readonly x: number;
    readonly y: number;
    readonly z?: number;
    readonly width: number;
    readonly height: number;
  };
  /** The return portal on the end room's far wall: its foot's middle on the wall, its width and height, and the side
   *  it stands on. */
  readonly portal: {
    readonly x: number;
    readonly y: number;
    readonly z?: number;
    readonly side: number;
    readonly width: number;
    readonly height: number;
  };
  readonly torches: readonly (readonly [number, number, number, number])[];
  readonly torchReach: number;
  readonly fixtures: readonly (readonly [number, number, number, number])[];
  readonly frames: readonly Triple[];
  readonly doorway: { readonly half: number; readonly jambDepth: number; readonly lintel: number };
  readonly pillars: readonly Triple[];
  readonly pillarHalf: number;
  /** The forged props standing in it: each its model, where its origin stands (x, y, z) and its yaw. A piece hung on a
   *  wall has no solid among the boxes. */
  readonly props: readonly (readonly [number, number, number, number, number])[];
  readonly boxes: readonly Box[];
  /** Each gallery's balustrades along its edges over the open air, as boxes; none from a module older than
   *  galleries. */
  readonly balustrades?: readonly Box[];
  /** Its great spaces (crates/dungeon/src/spaces.rs); none from a module older than them. */
  readonly spaces?: readonly SpaceLayout[];
  /** Where a fall of 6 m or more kills: over each great space's block inside its rim, min x, min y, max x and max y;
   *  none from a module older than the spaces. */
  readonly fallZones?: readonly (readonly [number, number, number, number])[];
  /** The set pieces its rooms are remembered by (content/dungeon/landmarks.json): each its module, the north-west
   *  corner of its turned footprint (x, y) and its quarter turns clockwise. */
  readonly landmarks: readonly (readonly [string, number, number, number])[];
  /** The landmarks' lights and then the great spaces' sights': each x, y, z and its kind, the fixtures' kinds and then
   *  6 spirit, 7 daylight, 8 water, 9 rune, 10 a great fire, 11 a shaft of sunlight, 12 falling water, 13 an engine's
   *  seams and 14 a lit window. */
  readonly glows: readonly (readonly [number, number, number, number])[];
  /** What its rooms hold worth stopping at (crates/dungeon/src/dress.rs); none from a module older than them. */
  readonly murals?: readonly MuralLayout[];
  readonly statues?: readonly StatueLayout[];
  readonly relics?: readonly RelicLayout[];
  /** An Elite Dungeon's encounters, as its room lays them; none in any other dungeon. */
  readonly encounters?: EncounterLayout;
  /** What a hit breaks, as its room stands it: each its kind (0 a cracked wall, 1 a wooden prop, 2 a pot or an urn, 3 a
   *  barrel, 4 rubble, 5 to 8 a collapse's), its box, and a prop's number among `props` or a collapse's among
   *  `collapses`, in the order the snapshot's bits name them; none in a passage zone. */
  readonly breakables?: readonly (readonly [number, Box] | readonly [number, Box, number])[];
  /** What comes down when struck (crates/dungeon/src/collapses.rs); none from a module older than collapses. */
  readonly collapses?: readonly CollapseLaid[];
  /** A story mission's run: what its dressing hangs on (`dungeonDig.ts`); none in any other dungeon. */
  readonly mission?: MissionLaid;
  /** The Worm's Throat behind an Elite Dungeon's hollow wall, by that dungeon's place; none in any other dungeon. */
  readonly throat?: { readonly place: string };
}

/** A story mission's run as its room lays it (crates/room-wasm/src/dungeon_door.rs `mission_json`): its id, its
 *  mouth's quest place, each block's storeys, look and square (`blockCells` cells a side) in the way's order, and its
 *  fights in that order, its boss's last: each its quest place and the room it stands in. */
export interface MissionLaid {
  readonly id: string;
  readonly mouth: string;
  readonly blockStoreys: readonly number[];
  readonly blockLooks: readonly number[];
  readonly squares: readonly (readonly [number, number])[];
  readonly blockCells: number;
  readonly fights: readonly {
    readonly place: string;
    readonly room: number;
    readonly roomName: string;
    readonly storey: number;
    readonly block: number;
    readonly boss: boolean;
  }[];
  /** Its pit in the end room, a solid of the rules' (crates/dungeon/src/pit.rs): the cells it covers, its span (west,
   *  north, east and south), the floor it is dug into and its kerb's height (m); none in a module older than it. */
  readonly pit?: {
    readonly cells: readonly number[];
    readonly span: readonly [number, number, number, number];
    readonly floor: number;
    readonly kerb: number;
  } | null;
}

/** A solid: min x, min y, max x, max y, bottom and top. */
export type Box = readonly [number, number, number, number, number, number];

/** A solid standing on its storey's floor: min x, min y, max x, max y and top. */
export type Standing = readonly [number, number, number, number, number];

/** A carved panel on a straight rock wall: its room, its two cells along the wall, the wall's side and its solid. */
export interface MuralLayout {
  readonly room: number;
  readonly cells: readonly [number, number];
  readonly wall: number;
  readonly solid: Standing;
}

/** A statue on its plinth in a room's corner: its room, its plinth's middle on the floor, the way it faces (a unit
 *  step east and south, toward its room's middle) and its solid. */
export interface StatueLayout {
  readonly room: number;
  readonly at: Triple;
  readonly facing: readonly [number, number];
  readonly solid: Standing;
}

/** A relic on its plinth: its room, where it rests on the plinth's top, its own light and the plinth's solid. */
export interface RelicLayout {
  readonly room: number;
  readonly at: Triple;
  readonly glow: Triple;
  readonly solid: Standing;
}

/** A great space: a whole block as deep as the dungeon, its floor room on its bottom storey and open air over it. Its
 *  kind is 0 a Chasm, 1 a Descent or 2 a Shaft; its block is its number in the way's order; its entry and exit are the
 *  landings its doorways open onto (cells of the whole layout); and its ledges are boxes, in the order a body takes
 *  them from the entry. */
export interface SpaceLayout {
  readonly kind: number;
  readonly block: number;
  readonly entry: number;
  readonly exit: number;
  readonly floor: number;
  readonly ledges: readonly Box[];
  /** What stands and shows in it, in the whole layout's metres (crates/dungeon/src/sights.rs); none from a module
   *  older than them. Its solids are among the layout's boxes, after the fixtures' and before the landmarks'. */
  readonly sights?: SpaceSights;
}

/** A collapse: its kind as a breakable (5 a pillar, 6 a chandelier, 7 a leaning wall of masonry, 8 a scaffold), its
 *  room, the box a hit strikes, the side it falls to (none: straight down), the floor it crushes up to its room's
 *  ceiling, and the pillar it is by its number among `pillars`. */
export interface CollapseLaid {
  readonly kind: number;
  readonly room: number;
  readonly box: Box;
  readonly fall: number | null;
  readonly crushed: Box;
  readonly pillar: number | null;
}

/** A side by its number: 0 east, 1 south, 2 west and 3 north. */
export type SideNumber = number;

/** A great space's sights: a Chasm's piers (each its shaft, its flared foot and the ways, x and y, its arches spring
 *  toward), its colossus, a Descent's great braziers (boxes), its style's spectacle and a Chasm's vista on its
 *  floor. */
export interface SpaceSights {
  readonly piers: readonly { readonly shaft: Box; readonly foot: Box; readonly arches: readonly Pair[] }[];
  readonly colossus: ColossusLaid | null;
  readonly braziers: readonly Box[];
  readonly spectacle: SpectacleLaid | null;
  readonly vista: VistaLaid | null;
}

type Pair = readonly [number, number];

/** A colossus: its figure by its style (`king`, `crowned`, `saint`, `gaoler`, `idol`, `engine` or `barrowKing`), its
 *  height (m), whether it stands, and its parts in order: its plinth, then its legs, its body and its head (a toppled
 *  one's feet left on its plinth first), each its box and the share of its height it runs from and to; a part lying
 *  on its side names the side its height runs toward (`up`), and each the side it faces. */
export interface ColossusLaid {
  readonly figure: string;
  readonly height: number;
  readonly standing: boolean;
  readonly parts: readonly {
    readonly box: Box;
    readonly kind: 'plinth' | 'legs' | 'body' | 'head';
    readonly from: number;
    readonly to: number;
    readonly up: SideNumber | null;
    readonly front: SideNumber;
  }[];
}

/** A space's spectacle: a shaft of light (its middle, radius, top and foot), a waterfall down a wall's face (the
 *  wall's side, its sheet's ends on the wall, its top and foot, and its pool: x, y and radius), or giant fires in iron
 *  cressets (each where its fire burns, x, y and z, and its wall's side). */
export type SpectacleLaid =
  | { readonly kind: 'beam'; readonly at: Pair; readonly radius: number; readonly top: number; readonly foot: number }
  | {
      readonly kind: 'falls';
      readonly wall: SideNumber;
      readonly from: Pair;
      readonly to: Pair;
      readonly top: number;
      readonly foot: number;
      readonly pool: readonly [number, number, number];
    }
  | { readonly kind: 'fires'; readonly cressets: readonly (readonly [number, number, number, SideNumber])[] };

/** A Chasm's vista: a lake (its water's height and its shore's width along the walls) or a buried city (each building
 *  its kind, `house`, `tower`, `dome` or `colonnade`, its footprint, min x, min y, max x and max y, and its top). */
export type VistaLaid =
  | { readonly kind: 'lake'; readonly level: number; readonly shore: number }
  | {
      readonly kind: 'city';
      readonly buildings: readonly (readonly [string, readonly [number, number, number, number], number])[];
    };

/** A flight of stairs (`DungeonLayout.stairs`). */
export interface Stair {
  readonly upper: number;
  readonly cells: readonly number[];
  readonly top: number;
  readonly bottom: number;
}

/** One seal of an Elite Dungeon: its kind (network/encounterMessages.ts `SEAL_KIND`), its room, its pieces (x, y, z:
 *  a Litany's runes in the order they light, a Weighing's plates, an Ascent's seal stone, a Holdfast's relic), its
 *  pads (min x, min y, max x, max y, top and, from a module that stands storeys, bottom), the cells its drowned floor
 *  covers, and its doorways' middles on their floor. */
export interface SealLayout {
  readonly kind: number;
  readonly room: number;
  readonly pieces: readonly Triple[];
  readonly pads: readonly (readonly [number, number, number, number, number, number?])[];
  readonly drowned: readonly number[];
  readonly doors: readonly (readonly [number, number, number?])[];
}

/** An Elite Dungeon's encounters as `room_dungeon` answers them: its seals in walk order, the Court's anchors, and
 *  how near a piece's middle a player stands on it, and how far round the warded Boss its slam reaches (m), as the
 *  room judges. */
export interface EncounterLayout {
  readonly seals: readonly SealLayout[];
  readonly anchors: readonly Triple[];
  readonly reach: {
    readonly rune: number;
    readonly plate: number;
    readonly relic: number;
    readonly anchor: number;
    readonly light: number;
    readonly slam: number;
  };
}

export const ROCK = -2;
export const CORRIDOR = -1;
/** A flight's cell, on both its storeys, and open air over the storey under it. */
export const STAIR = -3;
export const VOID = -4;
/** How far each storey stands under the one over it, where a layout names none (m). */
export const STOREY_M = 8;
/** A flight's ceiling over its slope, and the step a body walks up (movement's TUNING.step) (m). */
export const FLIGHT_CEILING_M = 3.2;
const STEP_M = 0.5;
/** Each side's step, x east and y south, by the side's number. */
export const SIDE_STEPS: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
/** How high the rock beside the open cells stands for the camera and the shots: over any ceiling. */
const ROCK_TOP_M = 12;

/** The room module, compiled, or an instance of it a page's main thread made asynchronously. */
type RoomModule = WebAssembly.Module | WebAssembly.Instance;

/** Each room module's door, kept, and the dungeons it has laid: the prompt names a dungeon before the trip lays it,
 *  and a patrol has three, so each is laid once by each module, whose rules may lay it otherwise. */
const doors = new WeakMap<RoomModule, ReturnType<typeof startRoomDoor>>();
const laidBy = new WeakMap<RoomModule, Map<string, DungeonLayout>>();

/** The dungeons a room module has laid, by their ask. */
function laidOf(module: RoomModule): Map<string, DungeonLayout> {
  const laid = laidBy.get(module) ?? new Map<string, DungeonLayout>();
  laidBy.set(module, laid);
  return laid;
}

/** Which dungeon, as the room module's `room_dungeon` and `fighter_dungeon` read it: a patrol's by its number, an
 *  Elite Dungeon by its place, or one laid by a seed and a style (a sea island's); each with its place's name. */
export type DungeonAsk =
  | { readonly patrol: string; readonly name: string; readonly number: number }
  | { readonly place: string; readonly name: string }
  | { readonly seed: number; readonly style: StyleKey; readonly name: string }
  | { readonly mission: string; readonly name: string }
  | { readonly throat: string; readonly name: string };

/** The dungeon an ask names, laid by the room module's own rules; an ask it does not answer throws. */
export function askLayout(module: RoomModule, ask: DungeonAsk): DungeonLayout {
  const key = JSON.stringify(ask);
  const laid = laidOf(module);
  const known = laid.get(key);
  if (known) return known;
  const door = doors.get(module) ?? startRoomDoor(module);
  doors.set(module, door);
  const layout = readDungeon(door.layout(key));
  if (!layout) throw new Error(`no dungeon is laid for ${key}`);
  laid.set(key, layout);
  return layout;
}

/** The names asked of each room module by seed and style, kept. */
const namesOf = new WeakMap<RoomModule, Map<string, string>>();

/** The name the rooms give the dungeon a seed lays in a style (`dungeon::named`), asked of the room module without
 *  laying it; the style's own word where the module does not answer. */
export function dungeonName(module: RoomModule, seed: number, style: StyleKey): string {
  const names = namesOf.get(module) ?? new Map<string, string>();
  namesOf.set(module, names);
  const key = `${seed}:${style}`;
  const known = names.get(key);
  if (known !== undefined) return known;
  const door = doors.get(module) ?? startRoomDoor(module);
  doors.set(module, door);
  const answer = JSON.parse(door.layout(JSON.stringify({ seed, style, name: '', nameOnly: true }))) as {
    name?: unknown;
  } | null;
  const name = typeof answer?.name === 'string' ? answer.name : `The ${style[0]?.toUpperCase() ?? ''}${style.slice(1)}`;
  names.set(key, name);
  return name;
}

/** The dungeon `number` of the patrol `patrol` (its id) named `name`, laid by the room module's own rules; an ask it
 *  does not answer throws. */
export function askDungeon(module: WebAssembly.Module, patrol: string, name: string, number: number): DungeonLayout {
  return askLayout(module, { patrol, name, number });
}

/** A dungeon as the room module answers it, null for none. A module older than the landmarks answers none of them
 *  or their glows, and a page newer than it reads that as none of each. */
export function readDungeon(answer: string): DungeonLayout | null {
  const read = JSON.parse(answer) as
    (Omit<DungeonLayout, 'landmarks' | 'glows'> & Partial<Pick<DungeonLayout, 'landmarks' | 'glows'>>) | null;
  return read && { ...read, landmarks: read.landmarks ?? [], glows: read.glows ?? [] };
}

/** Whether a cell of a storey (the top one unless named) lies on the grid and is open: anything but rock. */
export function openAt(layout: DungeonLayout, column: number, row: number, storey = 0): boolean {
  const inside = column >= 0 && row >= 0 && column < layout.columns && row < layout.rows;
  return inside && (layout.cells[(storey * layout.rows + row) * layout.columns + column] ?? ROCK) !== ROCK;
}

/** The style a cell wears, its look's; null for rock. */
export function styleAt(layout: DungeonLayout, cell: number): StyleKey | null {
  return layout.looks[layout.cellLooks[cell] ?? -1]?.style ?? null;
}

/** The storeys a layout holds: one where it names none. */
export function storeysOf(layout: DungeonLayout): number {
  return layout.storeys ?? 1;
}

/** A cell's plane index, its number on the top storey; and the storey it lies on. */
export function planeOf(layout: DungeonLayout, cell: number): number {
  return cell % (layout.columns * layout.rows);
}

export function storeyOf(layout: DungeonLayout, cell: number): number {
  return Math.floor(cell / (layout.columns * layout.rows));
}

/** A storey's floor (m): 0 the top's, each next STOREY_M under the one over it. */
export function floorOf(layout: DungeonLayout, storey: number): number {
  return layout.floors?.[storey] ?? 0 - (layout.storeyM ?? STOREY_M) * storey;
}

/** The storey whose floor lies nearest a height. */
export function storeyAt(layout: DungeonLayout, z: number): number {
  const below = Math.floor(-z / (layout.storeyM ?? STOREY_M) + 0.5);
  return Math.min(storeysOf(layout) - 1, Math.max(0, below));
}

/** The storey whose floor lies at or under a height and nearest it: where a thing standing or hung there belongs. A
 *  storey's rooms keep 0.4 m of rock under the floor over them, so nothing of one reaches the next one's floor. */
export function storeyUnder(layout: DungeonLayout, z: number): number {
  const over = Math.ceil(-z / (layout.storeyM ?? STOREY_M) - 1e-6);
  return Math.min(storeysOf(layout) - 1, Math.max(0, over));
}

/** A flight's slope at (x, y), as the rules walk it (crates/dungeon storeys.rs `Stair::slope_at`): its upper storey's
 *  floor at the head's edge, falling to the lower one's at the foot's edge, level past either end. */
export function slopeAt(layout: DungeonLayout, stair: Stair, x: number, y: number): number {
  const [columns, cell, head] = [layout.columns, layout.cell, stair.cells[0] ?? 0];
  const [headColumn, headRow] = [head % columns, Math.floor(head / columns)];
  const across = headRow === Math.floor(stair.top / columns);
  const going = across ? headColumn > stair.top % columns : headRow > Math.floor(stair.top / columns);
  const [coordinate, index] = across ? [x, headColumn] : [y, headRow];
  const count = stair.cells.length;
  const [start, end] = going
    ? [index * cell, (index + count) * cell]
    : [(index + 1) * cell, (index + 1 - Math.min(count, index + 1)) * cell];
  const share = Math.min(1, Math.max(0, (coordinate - start) / (end - start)));
  const [upper, lower] = [floorOf(layout, stair.upper), floorOf(layout, stair.upper + 1)];
  return upper + (lower - upper) * share;
}

/** An open span of a column: its floor (a flight's lowest in the column) and its ceiling, absolute, and its flight. */
export interface Span {
  readonly storey: number;
  readonly floor: number;
  readonly ceiling: number;
  readonly stair: Stair | null;
}

/** The open spans of a column, lowest first, as the rules hold them (crates/dungeon storeys.rs `spans`): each
 *  storey's open cell from its floor to its ceiling, a flight's one span over its slope, and a Void lifting the span
 *  under it to its own ceiling, and a Void over a Void on up. Rock and the grid's outside give none. */
export function spansAt(layout: DungeonLayout, column: number, row: number): Span[] {
  const spans: Span[] = [];
  if (column < 0 || row < 0 || column >= layout.columns || row >= layout.rows) return spans;
  const [west, north] = [column * layout.cell, row * layout.cell];
  // The storey the last span's open air reaches up to, while nothing has closed it over.
  let reaches: number | null = null;
  for (let storey = storeysOf(layout) - 1; storey >= 0; storey--) {
    const cell = (storey * layout.rows + row) * layout.columns + column;
    const [kind, floor, ceiling] = [layout.cells[cell] ?? ROCK, floorOf(layout, storey), layout.ceilings[cell] ?? 0];
    if (kind === STAIR) {
      const stair = (layout.stairs ?? []).find(
        (each) => each.upper === storey && each.cells.includes(cell % (layout.columns * layout.rows)),
      );
      if (!stair) {
        reaches = null;
        continue;
      }
      const [one, other] = [
        slopeAt(layout, stair, west, north),
        slopeAt(layout, stair, west + layout.cell, north + layout.cell),
      ];
      spans.push({ storey, floor: Math.min(one, other), ceiling: Math.max(one, other) + FLIGHT_CEILING_M, stair });
      reaches = storey;
    } else if (kind === VOID) {
      // Only over open air reaching the storey just under it: a Void over rock opens nothing.
      const under = spans.at(-1);
      if (under && reaches === storey + 1) {
        spans[spans.length - 1] = { ...under, ceiling: floor + ceiling };
        reaches = storey;
      } else reaches = null;
    } else if (kind === ROCK) reaches = null;
    else {
      spans.push({ storey, floor, ceiling: floor + ceiling, stair: null });
      reaches = storey;
    }
  }
  return spans;
}

/** The ground under feet at `z` at a point: the highest floor or flight's slope at or below a step over them; null
 *  over rock or off the grid. */
export function groundAt(layout: DungeonLayout, x: number, y: number, z: number): number | null {
  const spans = spansAt(layout, Math.floor(x / layout.cell), Math.floor(y / layout.cell));
  const floors = spans.map((span) => (span.stair ? slopeAt(layout, span.stair, x, y) : span.floor));
  const under = floors.filter((floor) => floor <= z + STEP_M);
  return under.length > 0 ? Math.max(...under) : null;
}

/** The ceiling over feet at `z` at a point (m, absolute): the ceiling of the span they stand in, over a flight its
 *  sloped ceiling there, so the camera keeps under it; null over rock or off the grid. */
export function ceilingAt(layout: DungeonLayout, x: number, y: number, z = 0): number | null {
  const spans = spansAt(layout, Math.floor(x / layout.cell), Math.floor(y / layout.cell));
  const span = spans.filter((each) => each.floor <= z + STEP_M).at(-1);
  if (!span) return null;
  return span.stair ? slopeAt(layout, span.stair, x, y) + FLIGHT_CEILING_M : span.ceiling;
}

/** A dungeon's ground and ceiling as the player feels them, the camera's line among them: at a point, from the height
 *  `z` stands at there (the feet's where unsaid), never under the feet's own (`feet`), so a line behind a body on a
 *  flight meets the treads and the sloped ceiling over it, and one under the floor never the storey under. A shot's
 *  `line` is felt from its own height, under the feet too, so one from a gallery falls on the hall's floor; the slabs
 *  between storeys (`seenBlocks`) stop a line under a floor. */
export function feltAt(layout: DungeonLayout, feet: () => number) {
  const from = (z: number | undefined) => Math.max(z ?? feet(), feet());
  return {
    ground: (x: number, y: number, z?: number) => groundAt(layout, x, y, from(z)),
    roof: (x: number, y: number, z?: number) => ceilingAt(layout, x, y, from(z)),
    line: (x: number, y: number, z?: number) => groundAt(layout, x, y, z ?? feet()),
  };
}

/** The doorways' jambs, the pillars and the solids, the galleries' balustrades, the great spaces' ledges, and an Elite
 *  Dungeon's Ascents' pads, as blocks, each standing on its own floor. */
export function courseOf(layout: DungeonLayout): Block[] {
  const pads = (layout.encounters?.seals ?? []).flatMap((seal) => seal.pads);
  const ledges = (layout.spaces ?? []).flatMap((space) => space.ledges);
  const boxes = [...layout.boxes, ...(layout.balustrades ?? []), ...ledges];
  const solids = boxes.map(([minX, minY, maxX, maxY, bottom, top]) => ({ minX, minY, maxX, maxY, top, bottom }));
  return [
    ...solids,
    ...pads.map(([minX, minY, maxX, maxY, top, bottom = 0]) => ({ minX, minY, maxX, maxY, top, bottom })),
  ];
}

/** Each layout's cracked walls as blocks, one object each, kept so a break lays its own flat: each with its number
 *  among the breakables and its top standing. */
type WallBlock = { -readonly [Key in keyof Block]: Block[Key] } & { readonly index: number; readonly stands: number };
const WALL_BLOCKS = new WeakMap<DungeonLayout, WallBlock[]>();

/** The cracked walls as blocks (the layout's breakables of kind 0), each with its number among the breakables, the
 *  same objects every time it is asked. */
function wallBlocksOf(layout: DungeonLayout): WallBlock[] {
  const kept = WALL_BLOCKS.get(layout);
  if (kept) return kept;
  const walls = (layout.breakables ?? []).flatMap(([kind, box], index) => (kind === 0 ? [{ box, index }] : []));
  const made = walls.map(({ box: [minX, minY, maxX, maxY, bottom, top], index }) => ({
    minX,
    minY,
    maxX,
    maxY,
    top,
    bottom,
    index,
    stands: top,
  }));
  WALL_BLOCKS.set(layout, made);
  return made;
}

/** Stands each cracked wall, the hidden vault's and the alcoves', as the snapshot's bits say (a bit each, in the
 *  breakables' order): a broken one laid flat at its foot, so the camera and the shots pass where its stones fell. */
export function standWallBlocks(layout: DungeonLayout, bits: readonly number[]): void {
  for (const block of wallBlocksOf(layout)) {
    const broken = (((bits[block.index >> 3] ?? 0) >> (block.index & 7)) & 1) === 1;
    block.top = broken ? block.bottom : block.stands;
  }
}

/** Each breakable's box as `seenBlocks` holds it, in the order the snapshot's bits name them, for a `BrokenCourse` to
 *  drop once broken: none for a wall, laid flat in place (`standWallBlocks`), nor for a chandelier, which stands in
 *  nobody's way; a pillar's is its own among the layout's boxes. */
export function seenBreakables(layout: DungeonLayout): LaidBox[][] {
  return (layout.breakables ?? []).map(([kind, [minX, minY, maxX, maxY, bottom, top]]) =>
    kind === 0 || kind === CHANDELIER ? [] : [[minX, minY, maxX, maxY, top, bottom] as const],
  );
}

/** A chandelier's kind among the breakables, and the kinds that stand as the room's own solids, not the layout's
 *  boxes: a pot or an urn, a barrel, rubble, a leaning wall and a scaffold. */
const CHANDELIER = 6;
const OWN_SOLIDS: ReadonlySet<number> = new Set([2, 3, 4, 7, 8]);

/** The course, every cell of rock beside an open one on its storey (on the top storey standing over the ceilings,
 *  on any other up to the floor over it), the slabs between storeys, the cracked walls while they stand, and the
 *  pots, urns, barrels, rubble, leaning walls and scaffolds: what the camera keeps short of and the shots stop on. */
export function seenBlocks(layout: DungeonLayout): Block[] {
  const own = (layout.breakables ?? []).filter(([kind]) => OWN_SOLIDS.has(kind));
  const stood = own.map(([, [minX, minY, maxX, maxY, bottom, top]]) => ({ minX, minY, maxX, maxY, top, bottom }));
  const blocks = [...courseOf(layout), ...wallBlocksOf(layout), ...stood];
  for (let storey = 0; storey < storeysOf(layout); storey++) {
    const bottom = floorOf(layout, storey);
    const top = storey === 0 ? ROCK_TOP_M : floorOf(layout, storey - 1);
    for (let row = -1; row <= layout.rows; row++)
      for (let column = -1; column <= layout.columns; column++) {
        if (openAt(layout, column, row, storey)) continue;
        const besideOpen = SIDE_STEPS.some(([east, south]) => openAt(layout, column + east, row + south, storey));
        if (!besideOpen) continue;
        const [minX, minY] = [column * layout.cell, row * layout.cell];
        blocks.push({ minX, minY, maxX: minX + layout.cell, maxY: minY + layout.cell, top, bottom });
      }
  }
  // One storey has no slab. Over a column's top span below the top storey, its rock up to the floor of the next storey
  // over its ceiling is capped, as the rules stop a line there.
  for (let row = 0; row < (storeysOf(layout) > 1 ? layout.rows : 0); row++)
    for (let column = 0; column < layout.columns; column++) {
      const spans = spansAt(layout, column, row);
      const [minX, minY] = [column * layout.cell, row * layout.cell];
      const slab = (bottom: number, top: number) =>
        blocks.push({ minX, minY, maxX: minX + layout.cell, maxY: minY + layout.cell, top, bottom });
      for (let upper = 1; upper < spans.length; upper++) slab(spans[upper - 1]!.ceiling, spans[upper]!.floor);
      const highest = spans.at(-1);
      if (!highest) continue;
      for (let over = highest.storey - 1; over >= 0; over--)
        if (floorOf(layout, over) >= highest.ceiling) {
          slab(highest.ceiling, floorOf(layout, over));
          break;
        }
    }
  return blocks;
}
