import { type CourseBlock, type CourseNode, type RoomDoor, startRoomDoor } from '../../../server/roomDoor.ts';
import type { ArtState } from './artMessages.ts';
import { readFromRoom } from './messages.ts';
import { type GearMessage, type RoomLink, type Snapshot, keepGear } from './roomConnection.ts';
import { SnapshotKeeper } from './snapshots.ts';
import type { PortInfo } from '../rules/watersRules.ts';

/** A course's stall, where a social space's asks are answered, and its resource nodes. */
export interface Furnishing {
  readonly stall: { readonly x: number; readonly y: number } | null;
  readonly nodes: readonly CourseNode[];
}

/** A dev page's play of its own room (`publicBots.ts` `BotPlay`, behind `&speed=` and `&bots=`), never a built
 *  page's: how many ticks a frame (0 for the page's clock), the players it joins as the room opens, their inputs
 *  before each tick, and its reading of each tick's snapshot, which answers whether the frame's ticks stop there. */
export interface RoomPlay {
  readonly speed: number;
  open(door: RoomDoor, player: number): void;
  inputs(door: RoomDoor): void;
  heard(snapshot: Snapshot): boolean;
}

/** A room in the page itself, for playing alone: the same room crate the servers run, in its own WebAssembly, ticked
 *  by the page's clock, its snapshots handed on as a server's would be. */
export class LocalRoom implements RoomLink {
  private readonly door: RoomDoor;
  private readonly snapshot: (snapshot: Snapshot) => void;
  private readonly gear: (gear: GearMessage) => void;
  /** The snapshots held to make the room's next one whole. */
  private readonly kept = new SnapshotKeeper();
  private carry = 0;
  /** The world's minute the room was last told, which turns the day's wares and brings Shape and takes him away. */
  private minute = -1;
  /** Minutes the room's clock stands ahead of the world's: none but for the dev address that starts a public event at
   *  once (`&public=`) or stands the clock at a minute (`&minute=`). */
  private readonly minuteShift: number;
  /** The moment (ms since 1970) a development page holds the room's world time still at (`&hour=`); null lets it
   *  run. */
  private readonly held: number | null;
  /** Ticks since the room opened, by which a held room's world time is stood back each tick. */
  private ticks = 0;
  readonly player: number;
  readonly dressed = [];
  /** A room in the page is joined once and never lost. */
  readonly joins = 1;
  readonly rejoining = false;
  readonly lost = null;
  /** World time at the room's first tick, seconds, as its welcome says. */
  readonly epoch: number;
  /** The player's trim, and the arms they may take up, from the room's last word on their gear. */
  trim: readonly number[] | null = null;
  arms: readonly number[] | null = null;
  arts: ArtState | null = null;
  artLevels: readonly number[] | null = null;
  private readonly play: RoomPlay | null;

  private constructor(
    door: RoomDoor,
    snapshot: (snapshot: Snapshot) => void,
    gear: (gear: GearMessage) => void,
    player = door.join(),
    {
      minuteShift = 0,
      play = null,
      held = null,
    }: { minuteShift?: number; play?: RoomPlay | null; held?: number | null } = {},
  ) {
    // A room that takes no player (a passage shifted, a locked node's, a full one) opens to none, as a server's
    // closes on them.
    if (player === 0) throw new Error(door.refusal() ?? 'the room is full');
    this.door = door;
    this.snapshot = snapshot;
    this.gear = gear;
    this.minuteShift = minuteShift;
    this.held = held;
    this.keepMinute();
    this.player = player;
    const welcome = readFromRoom(door.joined(this.player));
    this.epoch = welcome?.kind === 'joined' ? welcome.epoch : 0;
    this.play = play;
    play?.open(door, this.player);
  }

  /** Tells the room the world's minute whenever it has turned, as the servers' rooms are told it. */
  private keepMinute(): void {
    const minute =
      this.held === null ? Math.floor(Date.now() / 60_000) + this.minuteShift : Math.floor(this.held / 60_000);
    if (minute === this.minute) return;
    this.minute = minute;
    this.door.minute(minute);
  }

  /** Opens a room on a course from the compiled `room-wasm` module, its player standing at `spawn`, with its stall and
   *  resource nodes laid out; each snapshot goes to `snapshot`, and the player's own gear to `gear`. */
  static open(
    module: WebAssembly.Module | WebAssembly.Instance,
    spawn: { readonly x: number; readonly y: number },
    blocks: readonly CourseBlock[],
    snapshot: (snapshot: Snapshot) => void,
    gear: (gear: GearMessage) => void = () => undefined,
    furnishing: Furnishing = { stall: null, nodes: [] },
  ): LocalRoom {
    const door = startRoomDoor(module);
    if (!door.open(spawn, blocks)) throw new Error('the course is not one a room can stand on');
    door.epoch(Date.now());
    door.furnish(furnishing.stall, furnishing.nodes);
    return new LocalRoom(door, snapshot, gear);
  }

  /** A home's or a cabin's room, opened as `open` on its walled floor and made a dwelling (`Room::make_dwelling`): its
   *  players keep their own characters, and one coming in stands on its floor, under any storey over it. */
  static openDwelling(
    module: WebAssembly.Module | WebAssembly.Instance,
    spawn: { readonly x: number; readonly y: number },
    blocks: readonly CourseBlock[],
    snapshot: (snapshot: Snapshot) => void,
    gear: (gear: GearMessage) => void,
  ): LocalRoom {
    // Made a dwelling before its player joins, as a server's is before anyone comes in, or they stand on its top.
    const door = startRoomDoor(module);
    if (!door.open(spawn, blocks)) throw new Error('the course is not one a room can stand on');
    if (!door.makeDwelling()) throw new Error('the room is not one a dwelling can be');
    door.epoch(Date.now());
    door.furnish(null, []);
    return new LocalRoom(door, snapshot, gear);
  }

  /** Opens a room on a course laid over the open sea, as a wreck's decks are (`LocalRoom.open`, with no stall or
   *  nodes): its foes walk the blocks alone, as the sea under them is no ground. */
  static openOverSea(
    module: WebAssembly.Module | WebAssembly.Instance,
    spawn: { readonly x: number; readonly y: number },
    blocks: readonly CourseBlock[],
    snapshot: (snapshot: Snapshot) => void,
    gear: (gear: GearMessage) => void = () => undefined,
  ): LocalRoom {
    const door = startRoomDoor(module);
    if (!door.open(spawn, blocks, true)) throw new Error('the course is not one a room can stand on');
    return new LocalRoom(door, snapshot, gear);
  }

  /** Opens a node's room from its file's text (as the bake writes it) from the compiled `room-wasm` module, its player
   *  joined at its first spawn, or before entrance `entrance`'s door, or at `at` (a landing zone chosen), as the
   *  servers put a player who asked for one; the player's own gear goes to `gear`. Its
   *  garrison stands at the voyage's `seas` (0 Normal, 1 Elite, 2 Abyss), as the server's room does. With `foeAsks`
   *  the player may ask it for foes, to try a fight on the node's land; with `minuteShift` its clock stands that many
   *  minutes ahead, with `held` (ms since 1970) its world time and minute stand still there, and `play` plays it (a
   *  dev page's alone). */
  static openNode(
    module: WebAssembly.Module,
    nodeText: string,
    snapshot: (snapshot: Snapshot) => void,
    foeAsks = false,
    {
      gear = () => undefined,
      entrance,
      at,
      seas = 0,
      minuteShift = 0,
      play = null,
      held = null,
    }: {
      gear?: (gear: GearMessage) => void;
      entrance?: number;
      at?: readonly [number, number];
      seas?: number;
      minuteShift?: number;
      play?: RoomPlay | null;
      held?: number | null;
    } = {},
  ): LocalRoom {
    const door = startRoomDoor(module);
    if (!door.openNode(nodeText) || !door.difficulty(seas)) throw new Error('the place is not one a room can stand on');
    // Its world time stands at the start of the minute asked, as the page's sky does, so its night is the one drawn.
    const shifted = minuteShift === 0 ? Date.now() : (Math.floor(Date.now() / 60_000) + minuteShift) * 60_000;
    door.epoch(held ?? shifted);
    if (foeAsks) door.takeFoeAsks();
    // An entrance the room does not have is an ordinary join, as the servers take it.
    const player = (entrance === undefined ? 0 : door.joinAt(entrance)) || door.join();
    if (at && entrance === undefined) door.putPlayer(player, at[0], at[1]);
    return new LocalRoom(door, snapshot, gear, player, { minuteShift, play, held });
  }

  /** Opens dungeon `number` of a patrol from the patrol's node file's text, from the compiled `room-wasm` module, its
   *  player joined at its way in, its garrison at the voyage's `seas` as the patrol's; the player's own gear goes to
   *  `gear`. */
  static openDungeon(
    module: WebAssembly.Module,
    patrolText: string,
    number: number,
    snapshot: (snapshot: Snapshot) => void,
    gear: (gear: GearMessage) => void = () => undefined,
    seas = 0,
  ): LocalRoom {
    const door = startRoomDoor(module);
    const opened = door.openDungeon(patrolText, number) && door.difficulty(seas);
    if (!opened) throw new Error('the dungeon is not one a room can stand in');
    return new LocalRoom(door, snapshot, gear);
  }

  /** Opens a dungeon's run from its ask and a patrol's dungeon's from its patrol's node file's text too (as
   *  `RoomDoor.openRun` reads them) from the compiled `room-wasm` module, its player joined at its way in; the player's
   *  own gear goes to `gear`. */
  static openRun(
    module: WebAssembly.Module,
    ask: string,
    patrolText: string,
    snapshot: (snapshot: Snapshot) => void,
    gear: (gear: GearMessage) => void = () => undefined,
  ): LocalRoom {
    const door = startRoomDoor(module);
    if (!door.openRun(ask, patrolText)) throw new Error('the run is not one a room can stand in');
    return new LocalRoom(door, snapshot, gear);
  }

  /** Opens a passage zone's room from its ask (`open_passage`'s JSON: the island, the week of its web, the zone, the
   *  route and the minute) from the compiled `room-wasm` module, its player joined at its arrival; the player's own
   *  gear goes to `gear`. */
  static openPassage(
    module: WebAssembly.Module,
    ask: string,
    snapshot: (snapshot: Snapshot) => void,
    gear: (gear: GearMessage) => void = () => undefined,
  ): LocalRoom {
    const door = startRoomDoor(module);
    if (!door.openPassage(ask)) throw new Error('the passage is not one a room can stand in');
    door.epoch(Date.now());
    return new LocalRoom(door, snapshot, gear);
  }

  /** Opens a block of a hub town's forest's room from its ask (`open_forest`'s JSON: the hub town, the week of its
   *  forest, the depth and the minute) from the compiled `room-wasm` module, its player joined at its arrival; the
   *  player's own gear goes to `gear`. */
  static openForest(
    module: WebAssembly.Module,
    ask: string,
    snapshot: (snapshot: Snapshot) => void,
    gear: (gear: GearMessage) => void = () => undefined,
  ): LocalRoom {
    const door = startRoomDoor(module);
    if (!door.openForest(ask)) throw new Error('the forest is not one a room can stand in');
    door.epoch(Date.now());
    return new LocalRoom(door, snapshot, gear);
  }

  /** Opens a Breach's run from its ask (`open_breach`'s JSON: its gate's zone, its tier and the Unix minute it
   *  opens) from the compiled `room-wasm` module, its player joined at its arrival; a development page's alone. */
  static openBreach(
    module: WebAssembly.Module,
    ask: string,
    snapshot: (snapshot: Snapshot) => void,
    gear: (gear: GearMessage) => void = () => undefined,
  ): LocalRoom {
    const door = startRoomDoor(module);
    if (!door.openBreach(ask)) throw new Error('the Breach is not one a room can stand in');
    door.epoch(Date.now());
    return new LocalRoom(door, snapshot, gear);
  }

  /** Opens the sea round the continents of a layout file's text from the compiled `room-wasm` module, its player
   *  joined, their ship not yet at sea; its hostiles come as `seed` draws them, a new sea each time by default, and the
   *  Grey Tithe patrols the lanes between those of `ports` that are port cities (none with none); its ships come at
   *  the difficulty `seas` raises them to (0 Normal, 1 Elite, 2 Abyss); the player's own gear, as the sea keeps it,
   *  goes to `gear`. */
  static openSea(
    module: WebAssembly.Module,
    layoutText: string,
    snapshot: (snapshot: Snapshot) => void,
    seed = Math.floor(Math.random() * 2 ** 32),
    ports: readonly PortInfo[] = [],
    seas = 0,
    gear: (gear: GearMessage) => void = () => undefined,
  ): LocalRoom {
    const door = startRoomDoor(module);
    const text = ports.length > 0 ? `{"layout":${layoutText},"ports":${JSON.stringify(ports)}}` : layoutText;
    if (!door.openSea(text, seed, Date.now() / 1000) || !door.difficulty(seas))
      throw new Error('the world’s layout is not one the sea can open round');
    door.epoch(Date.now());
    return new LocalRoom(door, snapshot, gear);
  }

  /** Opens a sea island's room from the compiled `room-wasm` module on the sea's word on it (`isleWord`) at the sea's
   *  difficulty (`seas`, 0 Normal to 2 Abyss), its player joined at the first of its beach's spawns; the player's own
   *  gear goes to `gear`. */
  static openIsland(
    module: WebAssembly.Module,
    word: string,
    snapshot: (snapshot: Snapshot) => void,
    seas = 0,
    gear: (gear: GearMessage) => void = () => undefined,
  ): LocalRoom {
    const door = startRoomDoor(module);
    if (!door.openIsland(word) || !door.difficulty(seas)) throw new Error('the island is not one a room can stand on');
    return new LocalRoom(door, snapshot, gear);
  }

  /** The player's character as the room would keep it (JSON), carried alone into the next passage zone's room. */
  keptCharacter(): string | null {
    return this.door.character(this.player);
  }

  /** Gives the player the character `kept` that the room left before was keeping, its ammunition full with `fill`, as
   *  each passage zone arrived in fills it (`fillsAmmo`): whether it took. */
  restore(kept: string, fill = true): boolean {
    return this.door.restoreJoined(this.player, kept, null, null, fill);
  }

  /** The word on its island `id` of the sea this room is, as an island's room opens on it; empty if none stands. */
  isleWord(id: number): string {
    return this.door.seaIsland(id);
  }

  send(bytes: Uint8Array<ArrayBuffer>): void {
    this.door.input(this.player, bytes);
  }

  /** Stands a foe of the roster on the top under (x, y), its post there (`RoomDoor.standFoe`); its number, or 0. */
  standFoe(type: number, rank: number, x: number, y: number, facing: number, level: number): number {
    return this.door.standFoe(type, rank, x, y, facing, level);
  }

  /** Sends every foe away at once, as a scene clears its stage. */
  clearFoes(): void {
    this.door.clearFoes();
  }

  /** Plays the prologue's wreck (`RoomDoor.storyWreck`): no Art, the player waking hurt in the story's steel with no
   *  weapon, and every boarder on one side. */
  storyWreck(): void {
    this.door.storyWreck();
  }

  /** The story's sword and shield or its bow (`kind`, the gear's number) taken from the deck into the player's pack
   *  (`RoomDoor.storyTake`): whether it was given. */
  storyTake(kind: number): boolean {
    return this.door.storyTake(this.player, kind);
  }

  /** The wisp gives the player the Storm (`RoomDoor.storyStorm`): whether it did. */
  storyStorm(): boolean {
    return this.door.storyStorm(this.player);
  }

  /** On the wreck, moves one of the Brig's crew's post to (`x`, `y`), facing `facing` (`RoomDoor.storyPost`): whether
   *  it was. */
  storyPost(crew: number, x: number, y: number, facing: number): boolean {
    return this.door.storyPost(crew, x, y, facing);
  }

  /** On the wreck, sends the foe `foe` at the player (`RoomDoor.storyHunt`): whether it was. */
  storyHunt(foe: number): boolean {
    return this.door.storyHunt(foe, this.player);
  }

  /** Sets the player's own health to `share` of their most (0 fells them), as the room gives back the body a character
   *  left with: a development page's picture hook (`__qaHealth`). Whether it took. */
  healthTo(share: number): boolean {
    const kept = this.keptCharacter();
    const character = kept ? (JSON.parse(kept) as { left?: Record<string, unknown> }) : null;
    if (!character?.left || !Number.isFinite(share)) return false;
    // The body holds at the room's own minute; its health is kept in ten-thousandths (crates/gear/src/left.rs).
    const health = Math.round(Math.min(1, Math.max(0, share)) * 10_000);
    character.left = { ...character.left, minute: this.minute, health };
    return this.restore(JSON.stringify(character), false);
  }

  /** At sea, stands a captain `metres` east of the player's ship to fight it: whether one was; null for a module
   *  without the picture door (`RoomDoor.qaHostile`). */
  qaHostile(metres: number): boolean | null {
    return this.door.qaHostile(metres);
  }

  /** Sets where the next respawn stands the player: a checkpoint. */
  setSpawn(x: number, y: number): void {
    this.door.setSpawn(x, y);
  }

  /** Stands the player at once on the top under (x, y), as when they fall into the sea and are brought back. */
  putPlayer(x: number, y: number): void {
    this.door.putPlayer(this.player, x, y);
  }

  /** Stands a block on the course at once, as a way closing behind the player. */
  standBlock(block: CourseBlock): void {
    this.door.standBlock(block);
  }

  /** Takes a block from the course at once, as a way opening once the foes holding it have fallen. */
  takeBlock(block: CourseBlock): void {
    this.door.takeBlock(block);
  }

  /** Ticks the room as many whole ticks as `seconds` and what was carried make (or its play's `speed`), handing on
   *  each tick's snapshot. */
  pump(seconds: number): void {
    this.keepMinute();
    const speed = this.play?.speed ?? 0;
    // Half a tick over, so rounding never takes one of `speed`'s ticks away.
    this.carry = speed > 0 ? (speed + 0.5) * this.door.tickSeconds : this.carry + seconds;
    while (this.carry >= this.door.tickSeconds) {
      this.carry -= this.door.tickSeconds;
      this.play?.inputs(this.door);
      this.door.tick();
      // A held room's world time is stood back by the tick it ran on, so its night and its light never move.
      this.ticks += 1;
      if (this.held !== null) this.door.epoch(this.held - this.ticks * this.door.tickSeconds * 1000);
      // The player's gear before the snapshot, as the servers send it, so a change is predicted from the snapshot on.
      const gear = readFromRoom(this.door.gear(this.player));
      if (gear?.kind === 'gear') {
        keepGear(this, gear);
        this.gear(gear);
      }
      const message = readFromRoom(this.door.snapshot(this.player));
      const whole = message?.kind === 'snapshot' ? this.kept.whole(message) : null;
      if (!whole) continue;
      this.snapshot(whole);
      if (this.play?.heard(whole)) {
        this.carry = 0;
        break;
      }
    }
  }
}

/** Each player's hull's build as the naval rules hold it, read through a door of its own on the compiled `room-wasm`
 *  module or an instance of it: the same rules the servers' sea rooms run (`RoomDoor.hulls`). */
export function hullBuildsText(module: WebAssembly.Module | WebAssembly.Instance): string {
  return startRoomDoor(module).hulls();
}
