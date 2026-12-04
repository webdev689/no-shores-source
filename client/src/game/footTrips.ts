// Going into a dungeon and out again on foot: what E offers at a patrol's or an Elite Dungeon's entrance's door or a
// dungeon's exit door, and the place a dungeon is played as.
import { forestAsk, forestRoom, runAsk } from '../../../server/roomNames.ts';
import { EVENT } from '../combat/cues.ts';
import type { Difficulty } from '../heldmap/heldMap.ts';
import { roomNow } from '../sky/worldClock.ts';
import type { GearAsk } from '../network/gearMessages.ts';
import { RoomThread } from '../network/roomThread.ts';
import type { Reviving, SeenShip } from '../network/messages.ts';
import type { SeenHorse } from '../network/horseMessages.ts';
import type { LinesHeard } from '../network/anglerMessages.ts';
import type { Hollow } from '../network/bossRingMessages.ts';
import type { EncounterSeen } from '../network/encounterMessages.ts';
import type { PassageSeenState } from '../network/passageMessages.ts';
import type { BreachSeen } from '../network/breachMessages.ts';
import { TIERS } from './activityWords.ts';
import { askLayout, type DungeonAsk, type DungeonLayout, STOREY_M, storeyAt } from './dungeonLayout.ts';
import { missionAt } from './missions.ts';
import { THROAT_NAME } from './saltfang.ts';
import { cacheOf } from './dungeonChest.ts';
import { DOOR_REACH_M, doorOf, type Entrance, entranceAt, type EntranceLook, entrancesOf } from './entrances.ts';
import type { PropTable } from '../models/tables.ts';
import type { CombatRules } from '../rules/combatRules.ts';
import type { Block, MovementRules } from '../rules/movementRules.ts';
import { type Speak, type Use, useAt } from './footGear.ts';
import type { GearHere } from './gearScreen.ts';
import type { Heard, Held } from './footPlace.ts';
import type { RoomLink, Snapshot } from '../network/roomConnection.ts';
import type { NodeInfo } from './worldData.ts';

/** A dungeon the player plays in: the place outside it (a patrol, an Elite Dungeon's node, or a sea island's
 *  `seaPlace`), its number among that place's entrances, the ask it is laid by, its room's name, and its layout. */
export interface InDungeon {
  readonly patrol: NodeInfo;
  readonly number: number;
  readonly ask: DungeonAsk;
  readonly room: string;
  readonly layout: DungeonLayout;
  /** A passage zone under ground: its layout's exit is its way in, and no way out. */
  readonly passage?: boolean;
}

/** What going in and out asks of the game: the forged props' table once read, and the ways in and out: a dungeon's,
 *  and a Breach's run's from its gate and back to it. */
export interface Trips {
  props(): PropTable | null;
  enter(number: number, name: string): void;
  leave(): void;
  /** Into the guild dungeon behind an outpost's Delve Gate (`dungeonTrips.ts`), where the page has the way. */
  enterDelve?(
    key: string,
    tier: number,
    gate: { readonly x: number; readonly y: number; readonly facing: number },
  ): void;
  enterBreach?(): void;
  leaveBreach?(): void;
  /** Through the Warrens' hollow wall, given way, into the Worm's Throat behind it (`dungeonTrips.ts`). */
  throat?(): void;
  /** Says a word of the Breach's to the player: a refusal, a moment. */
  tell?(words: string): void;
  /** What E does at a home's door in a social space, and inside a home or a cabin (`decor/dwellingTrips.ts`). */
  homeUse?(node: NodeInfo, x: number, y: number): Use | null;
  dwellingUse?(x: number, y: number, z?: number): Use | null;
  /** Out of the home or the cabin the player stands in, and into the player's own ship's cabin, by their account. */
  leaveDwelling?(): void;
  enterCabin?(account: string): void;
}

/** The name of the room a point stands in, on the storey nearest its height (the top one without one), or null in a
 *  corridor or past the grid: "the Ossuary". */
export function roomNameAt(
  layout: DungeonLayout,
  { x, y, z = 0 }: { readonly x: number; readonly y: number; readonly z?: number },
): string | null {
  const [column, row] = [Math.floor(x / layout.cell), Math.floor(y / layout.cell)];
  if (column < 0 || row < 0 || column >= layout.columns || row >= layout.rows) return null;
  const room = layout.cells[(storeyAt(layout, z) * layout.rows + row) * layout.columns + column] ?? -1;
  return room >= 0 ? (layout.rooms[room]?.name ?? null) : null;
}

/** A dungeon as a place on foot: named for itself, its section the whole of its grid, its one spawn the way in. */
export function dungeonPlace(patrol: NodeInfo, layout: DungeonLayout): NodeInfo {
  const [east, south] = [layout.columns * layout.cell, layout.rows * layout.cell];
  const { x, y } = layout.arrival;
  return {
    id: patrol.id,
    kind: 'dungeon',
    name: layout.name,
    continent: patrol.continent,
    ring: [
      [0, 0],
      [east, 0],
      [east, south],
      [0, south],
    ],
    spawns: [[x, y]],
    centre: [x, y],
  };
}

/** The place outside a sea island's dungeon, as a trip reads a patrol's: no place on land, its continent's climate. */
export function seaPlace(continent: string, layout: Pick<DungeonLayout, 'name'>): NodeInfo {
  return { id: 'sea-dungeon', kind: 'dungeon', name: layout.name, continent, ring: [], spawns: [], centre: [0, 0] };
}

/** Takes a run's word from a snapshot: an Abyss run's revives left, whether it told this player their company fell,
 *  an Elite Dungeon's encounters, the room's darkness and revives under way, and a Breach, in its run or at its
 *  gate. */
export function heardRun(
  held: Pick<Held, 'revives' | 'wiped' | 'encounter' | 'darkness' | 'reviving' | 'breach'>,
  snapshot: Pick<Snapshot, 'revives' | 'events' | 'encounter' | 'darkness' | 'reviving'> & {
    readonly breach?: BreachSeen | null;
  },
  own: number | null,
): void {
  [held.revives, held.darkness, held.reviving] = [snapshot.revives, snapshot.darkness, snapshot.reviving];
  held.encounter = snapshot.encounter;
  held.breach = snapshot.breach ?? null;
  if (snapshot.events.some((event) => event.kind === EVENT.wiped && event.defender === own)) held.wiped = true;
}

/** What the page hears of a node's or a dungeon's room, filling `held`: each snapshot (its cache and its run's word,
 *  `own` the fight's player once it stands), and the room's word on the gear: online the player's own; offline it
 *  tells only of the patrol's entrances and the chests, the figure keeping its dress. */
export function hearRoom(
  held: Held,
  own: () => number | null,
  received: (snapshot: Snapshot) => void,
  { online, asks }: { readonly online: boolean; readonly asks: boolean },
): Heard {
  return {
    snapshot: (snapshot) => {
      received(snapshot);
      held.cache = cacheOf(snapshot.cache);
      held.broken = snapshot.broken ?? [];
      heardRun(held, snapshot, own());
      held.plots = snapshot.outpost;
      [held.ships, held.taken] = [snapshot.ships, new Set(snapshot.taken)];
      held.passage = snapshot.passage ?? null;
      held.horses = snapshot.horses ?? [];
      held.hollow = snapshot.hollow ?? null;
      const acknowledged = snapshot.players.find((seen) => seen.player === own())?.acknowledged ?? 0;
      held.lines = { anglers: snapshot.anglers ?? [], acknowledged };
    },
    gear: (sent) => {
      if (online) held.gear = sent;
      else held.alone = sent;
      held.entrances.heard(sent.dungeons);
    },
    asks,
  };
}

/** Whether the room said this player's company fell, taken once and only on foot (`onFoot`): a trip's veil refuses the
 *  way out, so a fall heard behind it waits for the place. */
export function takeWipe(held: { wiped: boolean }, onFoot: boolean): boolean {
  if (!onFoot) return false;
  const wiped = held.wiped;
  held.wiped = false;
  return wiped;
}

/** A dungeon's room played alone, in the rooms' worker: a patrol's shared dungeon from the patrol's node file at the
 *  voyage's `seas`, a forest block's from its block's ask (`forestAsk`), any other room (a run, a sea island's
 *  dungeon) from its name, which carries its tier, a patrol's run with the patrol's file too, as the servers open them
 *  (`runAsk`). */
export function openAlone(
  module: WebAssembly.Module,
  outsideText: string,
  into: { readonly number: number; readonly room: string },
  heard: Heard,
  seas: Difficulty = 'normal',
): Promise<RoomThread> {
  const minute = Math.floor(roomNow() / 60_000);
  const forest = forestRoom(into.room)?.dungeon ? forestAsk(into.room, minute) : null;
  if (forest) {
    if ('why' in forest) return Promise.reject(new Error(forest.why));
    return RoomThread.openForest(module, forest.ask, heard.snapshot, heard.gear);
  }
  const ask = runAsk(into.room, minute);
  const tier = Math.max(0, TIERS.indexOf(seas));
  return ask === null
    ? RoomThread.openDungeon(module, outsideText, into.number, heard.snapshot, heard.gear, tier)
    : RoomThread.openRun(module, ask, outsideText, heard.snapshot, heard.gear);
}

/** Stands the fight's rules on the dungeon an ask names as its room stands its bodies, on the dungeon's own ground;
 *  the movement rules, which only find the floor, on open ground at 0 m with no course. */
export function standInDungeon(movement: MovementRules, combat: CombatRules, ask: DungeonAsk): void {
  movement.setCourse([]);
  movement.setGround(null);
  if (!combat.setDungeon(ask)) throw new Error('the dungeon’s ground did not load');
}

/** A passage zone under ground as a dungeon's way in takes it: its ask (`passageAsk`'s JSON), the blocks seen of it
 *  (its walls and pieces) and how its room is joined. */
export interface PassageInto {
  readonly ask: string;
  readonly blocks: readonly Block[];
  link(heard: Heard, session: string | null): Promise<RoomLink>;
}

/** Stands the fight's rules on the passage zone an ask names as its room stands bodies (`setPassage`); the movement
 *  rules, which only find the floor, on open ground at 0 m among `blocks`. */
export function standInPassage(movement: MovementRules, combat: CombatRules, passage: PassageInto): void {
  movement.setGround(null);
  movement.setCourse(passage.blocks);
  if (!combat.setPassage(passage.ask)) throw new Error('the passage’s ground did not load');
}

/** A patrol's entrances as its room last gave them, and each one's dungeon's name, asked of the room's module once:
 *  as the entrances are heard, once `namesFrom` says from which module and patrol, so the dungeon a name is forged
 *  from is forged behind the arrival's veil rather than as a player first reaches its door. */
export class Entrances {
  private numbers: readonly number[] = [];
  private names = new Map<number, string>();
  private looks = new Map<number, EntranceLook>();
  private namer: ((number: number) => void) | null = null;
  entrances: readonly Entrance[] = [];

  /** Takes the entrances' numbers from the room's word on the player's gear, naming each. */
  heard(numbers: readonly number[] | undefined): void {
    if (!numbers || numbers === this.numbers || numbers.join() === this.numbers.join()) return;
    this.numbers = numbers;
    this.entrances = entrancesOf(numbers);
    for (const number of this.entrances.keys()) this.namer?.(number);
  }

  /** Names each entrance's dungeon from `module` as it is heard, those heard already at once. */
  namesFrom(module: WebAssembly.Module, patrol: NodeInfo): void {
    this.namer = (number) => void this.nameOf(module, patrol, number);
    for (const number of this.entrances.keys()) this.namer?.(number);
  }

  /** The dungeon's name behind entrance `number`: an Elite Dungeon's node's own, a story mission's, or a patrol's
   *  dungeon's. Its look is kept for the facade: an Elite Dungeon's laid once for all its doors, and a story mission's
   *  with the Grey Tithe's works round it. */
  nameOf(module: WebAssembly.Module, patrol: NodeInfo, number: number): string {
    if (patrol.kind === 'dungeon') {
      const laid = this.looks.values().next().value ?? askLayout(module, { place: patrol.id, name: patrol.name });
      this.looks.set(number, { style: laid.style, pictures: laid.pictures });
      this.names.set(number, patrol.name);
      return patrol.name;
    }
    const known = this.names.get(number);
    if (known) return known;
    const mission = missionAt(patrol.id, number);
    const ask = mission
      ? { mission: mission.id, name: mission.name }
      : { patrol: patrol.id, name: patrol.name, number };
    const { name, style, pictures } = askLayout(module, ask);
    this.names.set(number, name);
    this.looks.set(number, { style, pictures, ...(mission ? { works: true } : {}) });
    return name;
  }

  /** Each entrance where it stands and its dungeon's name once named, as the land's map marks them. */
  get named(): readonly { readonly at: readonly [number, number]; readonly name: string | undefined }[] {
    return this.entrances.map((door, number) => ({ at: [door.x, door.y], name: this.names.get(number) }));
  }

  /** The style and pictures of the dungeon behind entrance `number`, which its facade wears, once it is named. */
  lookOf(number: number): EntranceLook | undefined {
    return this.looks.get(number);
  }

  /** How many entrances' looks are known, so a drawer lays their facades again as more are. */
  get looked(): number {
    return this.looks.size;
  }
}

/** What E offers about going in and out where a player stands at (x, y), feet at `feet` (0 if unsaid): in a dungeon,
 *  "Leave" within reach of its exit door, or of its return portal while that stands open, on its storey, "Enter the
 *  Worm's Throat" within reach of the Warrens' hollow wall once it has given way, and none in a passage zone; on a
 *  patrol or an Elite Dungeon's node, "Enter" and the dungeon's name within reach of an entrance's door. */
export function tripAt(
  x: number,
  y: number,
  here: {
    dungeon: InDungeon | null;
    portalOpen: boolean;
    hollow?: Hollow | null;
    patrol: NodeInfo;
    entrances: Entrances;
    module: WebAssembly.Module;
    feet?: number;
  },
  trips: Trips,
): Use | null {
  const { dungeon } = here;
  if (dungeon?.passage) return null;
  if (dungeon) {
    const { exitDoor, portal } = dungeon.layout;
    const reaches = (door: { x: number; y: number; z?: number }) =>
      Math.hypot(door.x - x, door.y - y) <= DOOR_REACH_M && Math.abs((door.z ?? 0) - (here.feet ?? 0)) < STOREY_M / 2;
    // Each way names where it stands, so a phone's tap on it is a use.
    const out = reaches(exitDoor) ? exitDoor : here.portalOpen && reaches(portal) ? portal : null;
    const [wallX, wallY, wallZ] = here.hollow?.at ?? [0, 0, 0];
    if (here.hollow?.open && trips.throat && reaches({ x: wallX, y: wallY, z: wallZ }))
      return { words: `Enter ${THROAT_NAME}`, run: () => trips.throat?.(), at: [wallX, wallY] };
    return out ? { words: 'Leave', run: () => trips.leave(), at: [out.x, out.y] } : null;
  }
  if (here.patrol.dwelling) return trips.dwellingUse?.(x, y, here.feet ?? 0) ?? null;
  if (here.patrol.homes) return trips.homeUse?.(here.patrol, x, y) ?? null;
  const props = trips.props();
  if ((here.patrol.kind !== 'patrol' && here.patrol.kind !== 'dungeon') || !props) return null;
  const number = entranceAt(here.entrances.entrances, props, x, y);
  if (number === null) return null;
  const name = here.entrances.nameOf(here.module, here.patrol, number);
  const door = doorOf(here.entrances.entrances[number]!, props)?.middle;
  return { words: `Enter ${name}`, run: () => trips.enter(number, name), ...(door && { at: [door[0], door[1]] }) };
}

/** What E does at (x, y) on foot: the place's own use, else a counter's within reach (the board's among them; its
 *  keeper spoken with where `speak` says so) or a node's (the one nearest the `look`), else a way in or out of a
 *  dungeon. */
export function useOnFoot(
  x: number,
  y: number,
  place: Use | null,
  counters: Parameters<typeof useAt>[2],
  gear: Pick<GearHere, 'gear' | 'ask'> | null,
  here: Parameters<typeof tripAt>[2],
  trips: Trips,
  speak?: Speak,
  look: number | null = null,
): Use | null {
  const ask = (asked: GearAsk) => gear?.ask(asked);
  const use = useAt(x, y, counters, gear?.gear ?? null, ask, speak, here.feet ?? null, look);
  return place ?? use ?? tripAt(x, y, here, trips);
}

/** What a room has said of a place before it says anything: no entrances, no cache, no run, no encounters, no plot,
 *  no Breach. */
export const unheard = () => ({
  entrances: new Entrances(),
  cache: null,
  revives: -1,
  wiped: false,
  darkness: false,
  reviving: [] as readonly Reviving[],
  encounter: null as EncounterSeen | null,
  broken: [] as readonly number[],
  plots: 0,
  passage: null as PassageSeenState | null,
  breach: null as BreachSeen | null,
  ships: [] as readonly SeenShip[],
  taken: new Set() as ReadonlySet<number>,
  horses: [] as readonly SeenHorse[],
  hollow: null as Hollow | null,
  lines: { anglers: [], acknowledged: 0 } as LinesHeard,
});
