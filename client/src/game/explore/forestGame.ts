// Explore's forest as the game plays it: E at a hub town's ride's end sets out into its first block; in a block, E at
// its way on goes on to the next (closed while a barren block's waves stand), at its way in back to the block before,
// or held home to the hub town (from the first block only home), and at its dungeon's door into the dungeon, whose way
// out comes back to the door. The room judges every ask (crates/room `forest_room.rs`), its yes seen once the trip in
// the gear has moved; the next room is then joined behind the veil, which shows the block's name and depth. Should the
// way fail, the room left is joined again and takes the trip back (`onwardOrBack`). A block's dead lie in it, a note
// read beside one, and a questline under way tracked (`forestDead.ts`). Playing alone, the page's address may stand the
// player in any block at once, as if ridden there (`forestLink.ts`).
import { Foot } from '../foot.ts';
import { rulesOf } from '../footRoom.ts';
import type { FootContext, Uses } from '../footPlace.ts';
import type { Flow } from '../flow.ts';
import { weekOf } from '../weekClock.ts';
import type { Alone } from '../scene.ts';
import type { NodeInfo } from '../worldData.ts';
import { FOREST_COPIES, FOREST_FULL, forestDungeonBase, forestRoom, forestRoomName } from '../rooms.ts';
import type { ForestDungeonInto } from '../dungeonTrips.ts';
import type { StyleKey } from '../dungeonLayout.ts';
import { DOOR_WORDS } from '../isleLaw.ts';
import { arrivalFacing } from '../nodes.ts';
import { ASKS, type GearAsk, type GearState } from '../../network/gearMessages.ts';
import type { TrekState } from '../../network/forestMessages.ts';
import type { Snapshot } from '../../network/roomConnection.ts';
import { RoomThread } from '../../network/roomThread.ts';
import type { IsleShown } from '../../islands/islePlan.ts';
import type { ShoreField } from '../../water/shore.ts';
import type { Node } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';
import type { Quest } from '../tasks.ts';
import { answerText } from '../../player/gear.ts';
import { gatesAt } from '../activities.ts';
import { TIERS } from '../activityWords.ts';
import { type ForestDoors, type ForestTract, startForestDoors, tractBlocks } from '../../rules/forestRules.ts';
import { type Copies, grounded, joinCopies, joiner, onwardBackOrHome, opener, solidBlocks } from './roomJoin.ts';
import { type DeadBlock, ForestDeadShown } from './forestDead.ts';
import { tractIsle } from './forestIsle.ts';
import { enterMissionBlock, type MissionInBlock, missionBlock } from './forestMission.ts';
import type { Mission } from '../missions.ts';
import { pondField } from './forestPond.ts';
import {
  atDoor,
  atRide,
  AWAITING,
  blockAsk,
  blockPlace,
  cameInto,
  gearOf,
  type Going,
  heldTo,
  HOME_HOLD_S,
  trekHeard,
  trekIn,
  TURNED,
  veilWords,
  wayAt,
  wayOffer,
} from './forestWays.ts';
import { inSentence } from '../../inSentence.ts';

const NOT_LAID = 'The next block failed to load. The way stays shut.';
const UNANSWERED = 'No answer. Try again.';
/** How long the page waits on the room's answer to an ask of the forest before saying it did not come, seconds. */
const ANSWER_WAIT_S = 10;

/** What the forest asks of the game, and the veil a way is gone behind. */
export interface ForestHost {
  readonly module: Promise<WebAssembly.Module>;
  readonly context: FootContext;
  readonly foot: () => Foot | null;
  readonly flow: () => Flow;
  setFlow(flow: Flow): void;
  readonly land: () => { readonly nodes: readonly NodeInfo[] };
  readonly goInto: (entering: () => Promise<Foot>) => Promise<void>;
  readonly isles: { readonly warm: (isle: IsleShown) => Promise<void> };
  readonly tell: (words: string) => void;
  readonly now: () => number;
  readonly behindVeil: (words: string, work: () => Promise<void>) => void;
  /** The work of going into a block's dungeon by its door (`dungeonTrips.ts`). */
  readonly forestDungeon: (into: ForestDungeonInto) => Promise<void>;
  /** Out of the run stood in by its way out, as a dungeon's exit door goes (`dungeonTrips.ts`): a house's mission's
   *  block, under its gate's arch. */
  readonly leave: () => void;
  /** The depth of the block the page's address asks to stand in, playing alone (`forestLink.ts`); none for none. */
  readonly forestDepth?: number | null;
}

/** A block stood in: its hub town, its week and depth, the room joined, its tract laid and its ground, how the islands'
 *  layer shows it and the water its pond's still water (none without), the name of the block before it (none from the
 *  first), whether the player came into it by its way in, back from the next or out of its dungeon, and whether its
 *  room last said its way on is shut. */
interface InBlock {
  readonly hub: NodeInfo;
  readonly week: number;
  readonly depth: number;
  readonly room: string;
  readonly tract: ForestTract;
  readonly heights: Float64Array;
  readonly isle: IsleShown;
  readonly still: ShoreField | null;
  readonly back: string | null;
  readonly came: 'in' | 'back' | 'dungeon';
  readonly seen: { shut: boolean };
}

/** A block's rooms, joined copy by copy: the kept character's trip is in this very block. */
export const BLOCKS: Copies = {
  most: FOREST_COPIES,
  full: FOREST_FULL,
  kept: (name, { trek }) => trekIn(forestRoom(name), trek),
};

/** Stands the player in `block`, joining its room: the server's by its name, copy by copy, or playing alone the same
 *  room in the rooms' worker opened from its ask at `minute`, the character on the trip `trek` where one is given;
 *  predicted on the tract's own ground, as its room stands bodies on it, its trees and ferns worked as the block's
 *  island shows them. */
async function enterBlock(context: FootContext, block: InBlock, minute: number, trek?: TrekState): Promise<Foot> {
  const ask = blockAsk(block.hub.id, block.week, block.depth, minute);
  const { node, facing } = blockPlace(block.tract, block.room, block.hub, block.came);
  const gear: { gear: GearState | null } = { gear: null };
  let hear: (snapshot: Snapshot) => void = () => undefined;
  const heard = (snapshot: Snapshot) => {
    block.seen.shut = snapshot.forestShut ?? false;
    hear(snapshot);
  };
  const told = (sent: GearState) => void (gear.gear = sent);
  const link = context.rooms
    ? await joinCopies(block.room, joiner(opener(context, heard, told), BLOCKS), BLOCKS)
    : await RoomThread.openForest(await context.roomModule, ask, heard, told, trek);
  const open = (received: (snapshot: Snapshot) => void) => ((hear = received), link);
  // Its ground stands under its modules everywhere, so their blocks reach down past it, as a hollow's do.
  const boxes = solidBlocks(tractBlocks(block.tract), -100);
  return grounded(
    link,
    () => Foot.onDeck(context, node, Array.from(block.heights), open, { boxes, facing, gear, isle: block.isle }),
    async () => (await rulesOf(context)).combat.setForest(ask),
  );
}

/** A block as its dead are shown in it. */
const deadBlock = (block: InBlock): DeadBlock => ({
  ...{ tract: block.tract, depth: block.depth },
  ...{ hub: block.hub.id, week: block.week },
});

export class ForestGame {
  private readonly host: ForestHost;
  private readonly dead: ForestDeadShown;
  private doors: ForestDoors | null = null;
  /** The room module, once compiled: the gates read from it. */
  private compiled: WebAssembly.Module | null = null;
  private block: InBlock | null = null;
  /** A forest mission's block gone into (`forestMission.ts`). */
  private mission: MissionInBlock | null = null;
  /** The names of the blocks laid, by hub town, week and depth, so a way back is named without laying it again. */
  private readonly names = new Map<string, string>();
  /** An ask awaiting the room's answer: the foot it was asked on, the room's count of answers and the trip as it went,
   *  when, and the hub town and the block (none from the hub town) it was asked from; once `late`, the player has been
   *  told no answer came, and another ask may be sent, but a trip the room moves for it after all is still followed. */
  private asked: {
    readonly foot: Foot;
    readonly answered: number;
    readonly trek: TrekState | null;
    readonly since: number;
    readonly hub: NodeInfo;
    readonly from: InBlock | null;
    readonly late?: true;
  } | null = null;
  /** E pressed at a way in with a block behind it: the foot, the block, when, and how its ask is sent. */
  private pressed: {
    readonly foot: Foot;
    readonly block: InBlock;
    readonly at: number;
    readonly ask: (asked: GearAsk) => void;
  } | null = null;
  /** The depth of the block the page's address asks to stand in, until the player is first on foot (`goDeep`). */
  private deep: number | null;

  constructor(host: ForestHost) {
    this.host = host;
    this.deep = host.forestDepth ?? null;
    this.dead = new ForestDeadShown((id) => host.context.forge.forget(id));
    // The doors are the room module's own; with none (a build without the forest) nothing of it is offered.
    void host.module.then((module) => {
      this.compiled = module;
      try {
        this.doors = startForestDoors(module);
      } catch {
        this.doors = null;
      }
    });
  }

  /** The block stood in, while the foot is in its room. */
  private inBlock(): InBlock | null {
    return this.block && this.host.foot()?.node.id === this.block.room ? this.block : null;
  }

  /** The forest mission's block stood in, while the foot is in its run's room. */
  private inMission(): MissionInBlock | null {
    return this.mission && this.host.foot()?.node.id === this.mission.run.room ? this.mission : null;
  }

  /** The block stood in joined again, as a trip out of it that failed takes the player back: its room stands them as
   *  their trip came into it, back from the next block or by its way in; a forest mission's run at its arrival; none
   *  outside a block. */
  readonly rejoin = (): (() => Promise<void>) | null => {
    const mission = this.inMission();
    if (mission) return () => this.standInMission(mission);
    const [block, trek] = [this.inBlock(), gearOf(this.host.foot())?.trek];
    return block && (() => this.standIn({ ...block, came: cameInto(trek, block.depth) }));
  };

  /** Into the run `room` of `mission`, out in the forest, gone into from `zone`'s gate: its block laid and stood in, at
   *  its arrival; a block the room module does not lay fails, so the trip says so. */
  async intoMission(mission: Mission, room: string, zone: NodeInfo): Promise<void> {
    const doors = this.doors ?? startForestDoors(await this.host.module);
    const block = missionBlock(doors, mission, room, zone);
    if (!block) throw new Error(NOT_LAID);
    await this.standInMission(block);
  }

  private async standInMission(block: MissionInBlock): Promise<void> {
    const warmed = this.host.isles.warm(block.isle);
    const minute = Math.floor(this.host.now() / 60_000);
    await this.host.goInto(() => enterMissionBlock(this.host.context, block, minute));
    [this.mission, this.block] = [block, null];
    await warmed;
  }

  /** What E does at the forest's ways where the player stands: a hub town's ride's end, a block's ways, a house's
   *  mission's block's way in, its way out under the gate's arch. */
  readonly uses = (): Uses | null => {
    const foot = this.host.foot();
    const mission = this.inMission();
    if (mission) {
      const out = mission.tract.sites.wayIn.at;
      const leave = { words: 'Leave', run: () => this.host.leave(), at: [out[0], out[1]] as const };
      return (x, y) => (wayAt(mission.tract.sites, x, y) === 'in' ? leave : null);
    }
    if (!foot || !this.doors) return null;
    const block = this.inBlock();
    if (block)
      return (x, y, ask) =>
        this.doorUse(foot, block, [x, y], ask) ??
        this.wayUse(foot, block, [x, y], ask) ??
        this.dead.use(deadBlock(block), x, y, ask);
    const ride = foot.node.forest;
    if (!ride || foot.dungeon) return null;
    const end = [ride[0], ride[1]] as const;
    return (x, y, ask) =>
      atRide(ride, x, y) ? { words: 'Into the forest', run: () => this.setOut(foot, ask), at: end } : null;
  };

  /** The block's dungeon's door where the player stands at it: into the dungeon behind it; once its week has turned,
   *  or at a tier whose seas are shut to the character, nowhere, as its room refuses it then, the gate's reason under
   *  its words. */
  private doorUse(foot: Foot, block: InBlock, [x, y]: readonly [number, number], ask: (asked: GearAsk) => void) {
    const door = block.tract.door;
    if (!door || !atDoor(door, x, y)) return null;
    if (weekOf(this.host.now()) > block.week) return { words: TURNED, run: () => undefined, idle: true, at: door.at };
    const words = DOOR_WORDS[door.style] ?? 'Enter';
    const gear = gearOf(foot);
    const gates = gear && this.compiled && gatesAt(this.compiled, gear.level, gear.prologueDone ?? true);
    const shut = gates ? (gates.seas[TIERS.indexOf(door.tier)] ?? null) : null;
    if (shut) return { words, under: shut, run: () => undefined, idle: true, at: door.at };
    const run = () => this.ask(foot, ASKS.forestDungeon, block.hub, block, ask);
    return { words, run, at: door.at };
  }

  private wayUse(foot: Foot, block: InBlock, [x, y]: readonly [number, number], ask: (asked: GearAsk) => void) {
    const way = wayAt(block.tract.sites, x, y);
    if (!way) return null;
    const door = (way === 'on' ? block.tract.sites.wayOn : block.tract.sites.wayIn).at;
    const stands = { at: [door[0], door[1]] as const };
    const turned = weekOf(this.host.now()) > block.week;
    const shut = block.seen.shut;
    const { words, under, press, hold } = wayOffer(way, block.depth, block.back, block.hub.name, { turned, shut });
    if (!press) return { words, run: () => undefined, idle: true, ...stands };
    if (!hold) return { words, run: () => this.take(foot, block, press, ask), ...stands };
    const run = () => void (this.pressed = { foot, block, at: this.host.now(), ask });
    const since = this.pressed?.foot === foot ? this.pressed.at : null;
    const held = since === null ? {} : { held: Math.min(1, (this.host.now() - since) / 1000 / HOME_HOLD_S) };
    return { words, under: under ?? null, run, ...stands, ...held };
  }

  /** Each frame on foot, before the foot's own: E pressed at a way in goes back once let go of, home once held long,
   *  or nowhere once walked away from it; and the room's answer to an ask awaited. */
  frame(useHeld: boolean): void {
    const foot = this.host.foot();
    const pressed = this.pressed;
    if (pressed) {
      const { x, y } = this.host.context.walker.player.body;
      const there = pressed.foot === foot && wayAt(pressed.block.tract.sites, x, y) === 'in';
      const going = there ? heldTo((this.host.now() - pressed.at) / 1000, useHeld) : null;
      if (!there || going) this.pressed = null;
      if (going) this.take(pressed.foot, pressed.block, going, pressed.ask);
    }
    this.heard(foot);
    this.goDeep(foot);
    const block = this.inBlock();
    if (!foot || !block) return this.dead.leave();
    const { x, y } = this.host.context.walker.player.body;
    const groundAt = (atX: number, atY: number) => this.host.context.movement.standing(atX, atY).z;
    this.dead.frame(foot.folk, deadBlock(block), gearOf(foot)?.forestQuest, [x, y], groundAt);
  }

  /** The note read in the block stood in, in its panel: bound, as the interface's stack calls it bare. */
  readonly layer = (ui: Interface): Node | null => {
    const block = this.inBlock();
    return block && this.dead.layer(ui, deadBlock(block));
  };

  /** The way out of a house's mission's block stood in, its way in; none outside one. */
  wayOut(): readonly [number, number] | null {
    const out = this.inMission()?.tract.sites.wayIn.at;
    return out ? [out[0], out[1]] : null;
  }

  /** The hub town whose forest's block is stood in, by its node's id; none outside one. */
  hubOf(): string | null {
    return this.inBlock()?.hub.id ?? null;
  }

  /** The block's dungeon's door stood near, as the land's map marks it: where it stands and its dungeon's name, the
   *  block's; none outside a block or in one with no dungeon. */
  doorOnMap(): { readonly at: readonly [number, number]; readonly name: string } | null {
    const block = this.inBlock();
    const door = block?.tract.door;
    return block && door ? { at: [door.at[0], door.at[1]], name: block.tract.stop.name } : null;
  }

  /** The line under the place's name in a block, as the fade names the block: its depth (a house's mission's, that it
   *  is a mission) and its hub town's forest; none outside one. */
  placeLine(): string | null {
    const mission = this.inMission();
    if (mission) return `Mission · ${mission.run.zone.name}’s forest`;
    const block = this.inBlock();
    return block && `Depth ${block.depth} · ${block.hub.name}’s forest`;
  }

  /** The questline under way, while in a block of its forest's week. */
  tracker(): Quest | null {
    const block = this.inBlock();
    return block && this.dead.tracker(deadBlock(block), gearOf(this.host.foot())?.forestQuest);
  }

  /** Where the compass points in a block: the questline's marked body or cache, where its step stands there. */
  waypoint(): readonly [number, number] | null {
    const block = this.inBlock();
    return block && this.dead.waypoint(deadBlock(block), gearOf(this.host.foot())?.forestQuest);
  }

  private heard(foot: Foot | null): void {
    if (this.asked && this.asked.foot !== foot) this.asked = null;
    const [asked, gear] = [this.asked, gearOf(foot)];
    if (!asked || !gear) return;
    const late = !asked.late && this.host.now() / 1000 - asked.since > ANSWER_WAIT_S;
    const heard = trekHeard(asked, gear, late);
    if (!heard) return;
    this.asked = heard === 'unanswered' ? { ...asked, late: true } : null;
    const trek = gear.trek;
    // After this frame, so the foot's own frame runs on the place it was asked in before the way leaves it.
    if (heard === 'yes') return void (trek && setTimeout(() => this.follow(trek, asked.hub, asked.from)));
    this.host.tell(heard === 'unanswered' ? UNANSWERED : answerText(heard.refused));
  }

  /** Sends the ask `kind` from `hub`'s town or its block `from`, its yes (the trip moved) followed where the trip went;
   *  while another awaits its answer, not yet late, the player is told so and nothing is sent. */
  private ask(foot: Foot, kind: GearAsk['kind'], hub: NodeInfo, from: InBlock | null, send: (asked: GearAsk) => void) {
    const gear = gearOf(foot);
    if (this.asked && !this.asked.late) return (this.host.tell(AWAITING), false);
    if (!gear) return false;
    this.asked = { foot, answered: gear.answered, trek: gear.trek ?? null, since: this.host.now() / 1000, hub, from };
    send({ kind });
    return true;
  }

  /** Where the room moved the trip from `hub`'s town or its block `from`: into the block's dungeon, home, or into the
   *  block it is in now, whichever ask it answered. */
  private follow(trek: TrekState, hub: NodeInfo, from: InBlock | null): void {
    if (from && trek.dungeon) return this.intoDungeon(from);
    if (from && trek.depth === 0) return this.home(from);
    if (trek.depth > 0) this.into(trek, hub, from);
  }

  private setOut(foot: Foot, send: (asked: GearAsk) => void): boolean {
    const hub = this.host.land().nodes.find((node) => node.id === foot.node.id) ?? foot.node;
    // A way is asked of the room only once the block it goes to is laid, so a yes never leaves the player behind.
    if (!this.laid(hub.id, weekOf(this.host.now()), 1)) return false;
    return this.ask(foot, ASKS.setOut, hub, null, send);
  }

  /** Sets out into the forest from the hub town's Pathway Gate, its question's Explore taken (`pathwayGate.ts`), as
   *  from the ride's end; answers whether it was asked of the room. */
  readonly explore = (send: (asked: GearAsk) => void): boolean => {
    const foot = this.host.foot();
    return !!foot && !!this.doors && !foot.dungeon && this.setOut(foot, send);
  };

  /** Into the block the page's address asks for, the first time the player stands on foot, their gear heard: in a hub
   *  town, as if ridden there from the block before; anywhere else, nowhere. Asked only playing alone, as a server's
   *  room judges an arrival by the trip the character keeps. */
  private goDeep(foot: Foot | null): void {
    const depth = this.deep;
    if (depth === null || !foot || !gearOf(foot) || !this.doors || this.host.flow().mode !== 'foot') return;
    this.deep = null;
    if (!foot.node.forest || foot.dungeon) return console.warn(`${foot.node.id} has no forest to go into`);
    const hub = this.host.land().nodes.find((node) => node.id === foot.node.id) ?? foot.node;
    this.into({ hub: hub.id, week: weekOf(this.host.now()), depth, from: depth - 1 }, hub, null, true);
  }

  /** Takes the block's way `going`, once the block it goes to is laid and the room says yes. */
  private take(foot: Foot, block: InBlock, going: Going, send: (asked: GearAsk) => void): void {
    if (going === 'home') return void this.ask(foot, ASKS.forestHome, block.hub, block, send);
    if (!this.laid(block.hub.id, block.week, going === 'on' ? block.depth + 1 : block.depth - 1)) return;
    const kind = going === 'on' ? ASKS.forestOn : ASKS.forestBack;
    this.ask(foot, kind, block.hub, block, send);
  }

  /** The block's tract at `depth` of `hub`'s forest of `week` laid, its name kept; else the player told so, but where
   *  it is only `named`. */
  private laid(hub: string, week: number, depth: number, named = false): ForestTract | null {
    let tract: ForestTract | null = null;
    try {
      tract = this.doors?.tract(hub, week, depth) ?? null;
    } catch (error) {
      console.warn(`block ${depth} of ${hub}'s forest in week ${week} does not lay:`, error);
    }
    if (tract) this.names.set(`${hub} ${week} ${depth}`, tract.stop.name);
    else if (!named) this.host.tell(NOT_LAID);
    return tract;
  }

  /** Into the block the trip is in now, from the hub town (`left` none) or the block left; with `carried`, the block's
   *  room is given the trip as the character's (`goDeep`). */
  private into(trek: TrekState, hub: NodeInfo, left: InBlock | null, carried = false): void {
    const named = (depth: number) => this.names.get(`${trek.hub} ${trek.week} ${depth}`) ?? null;
    const back =
      trek.depth > 1 ? (named(trek.depth - 1) ?? this.laid(trek.hub, trek.week, trek.depth - 1, true)) : null;
    const tract = this.laid(trek.hub, trek.week, trek.depth);
    let heights: Float64Array | null = null;
    try {
      heights = tract && (this.doors?.heights(trek.hub, trek.week, trek.depth) ?? null);
    } catch (error) {
      console.warn(`block ${trek.depth} of ${trek.hub}'s forest in week ${trek.week} has no ground:`, error);
    }
    if (tract && !heights) this.host.tell(NOT_LAID);
    if (!tract || !heights) return;
    const block: InBlock = {
      ...{ hub, week: trek.week, depth: trek.depth, room: forestRoomName(trek.hub, trek.week, trek.depth) },
      ...{ tract, heights, isle: tractIsle(tract, heights), came: cameInto(trek, trek.depth) },
      still: tract.pond && pondField(tract.pond, heights),
      back: typeof back === 'string' ? back : (back?.stop.name ?? null),
      seen: { shut: tract.barren },
    };
    const words = veilWords(tract.stop.name, trek.depth);
    const wayBack = left ? () => this.standIn({ ...left, came: cameInto(trek, left.depth) }) : () => this.toHub(hub);
    this.pass(words, block.room, hub, () => this.standIn(block, carried ? trek : undefined), wayBack);
  }

  /** Into the dungeon behind the block's door, its run the company's or a new one; out of it by its exit or a fall,
   *  back into the block before the door, where the room stands one whose way in fails too. */
  private intoDungeon(block: InBlock): void {
    const door = block.tract.door;
    if (!door) return;
    const ask = { seed: door.seed, style: door.style as StyleKey, name: block.tract.stop.name };
    const base = forestDungeonBase(block.hub.id, block.week, block.depth);
    const out = () => this.outOfDungeon(block);
    const into = { base, ask, seas: door.tier, continent: block.hub.continent, out };
    this.pass(
      `Into the ${door.style}`,
      base,
      block.hub,
      () => this.host.forestDungeon(into),
      () => this.standIn({ ...block, came: 'dungeon' }),
    );
  }

  /** Out of the block's dungeon into the block, before its door; should that fail, home to the hub town. */
  private outOfDungeon(block: InBlock): void {
    const words = veilWords(block.tract.stop.name, block.depth);
    const out: InBlock = { ...block, came: 'dungeon', seen: { shut: block.seen.shut } };
    this.pass(
      words,
      block.room,
      block.hub,
      () => this.standIn(out),
      () => this.toHub(block.hub),
    );
  }

  private home(left: InBlock): void {
    const hub = left.hub;
    this.pass(
      `Returning to ${inSentence(hub.name)}`,
      hub.id,
      hub,
      () => this.toHub(hub, true),
      () => this.standIn({ ...left, came: 'in' }),
      true,
    );
  }

  /** Goes to the room `room` behind the veil, showing `words`, by `onward`; should that fail, back by `back`, and
   *  should that fail too, home to `hub`'s town, the player told why: at its ride's end where the trip went `home`,
   *  else where the town's room stands one whose trip it ends. */
  private pass(
    words: string,
    room: string,
    hub: NodeInfo,
    onward: () => Promise<void>,
    back: () => Promise<void>,
    home = false,
  ) {
    this.pressed = null;
    this.host.setFlow({ mode: 'loading', words, then: { mode: 'foot', node: room } });
    this.host.behindVeil(words, async () => {
      const why = await onwardBackOrHome(onward, back, () => this.toHub(hub, home));
      if (why !== null) this.host.tell(why);
    });
  }

  private async standIn(block: InBlock, trek?: TrekState): Promise<void> {
    const warmed = this.host.isles.warm(block.isle);
    const minute = Math.floor(this.host.now() / 60_000);
    await this.host.goInto(() => enterBlock(this.host.context, block, minute, trek));
    [this.block, this.mission] = [block, null];
    await warmed;
  }

  /** Into the hub town, as its room stands one: come `home`, at its ride's end facing the town; else, the trip ended
   *  elsewhere, where any arrival stands. */
  private async toHub(hub: NodeInfo, home = false): Promise<void> {
    const town = hub.spawns[0] ?? hub.centre;
    const ride = home ? (hub.forest ?? town) : null;
    const facing = ride ? Math.atan2(town[0] - ride[0], -(town[1] - ride[1])) : arrivalFacing(hub, null, null);
    const node = ride ? { ...hub, spawns: [ride] } : hub;
    await this.host.goInto(() => Foot.enter(this.host.context, node, facing));
    this.block = null;
  }

  /** The block's tract the islands' layer draws while the player stands in it, or in a forest mission's, alone; none
   *  out of one. */
  isles(): readonly IsleShown[] {
    const block = this.inBlock() ?? this.inMission();
    return block ? [block.isle] : [];
  }

  /** The air the block stood in, or a forest mission's, is drawn in: its forest's climate's, where its hub town's
   *  region lies; and its pond's still water. */
  air(): Alone | null {
    const block = this.inBlock() ?? this.inMission();
    return block && { climate: block.tract.climate, at: block.tract.regionAt, still: block.still };
  }
}
