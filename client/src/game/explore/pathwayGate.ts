// A hub town's Pathway Gate, where the missions begun from its node are begun (crates/room `pathway.rs`): walking out
// through its arch with a mission waiting (the story's current step, or the house's quest's, one of a mission begun
// there) opens the choice, asked as the dock asks its landing: begin the mission, its run gone into as a mission's
// mouth is (`dungeonTrips.enter`), the company's or a new one, or ride on into the forest, the question put away and
// the ride walked on. With no mission waiting, or foes hunting the player, the gate opens nothing. While the question
// stands the game's keys rest and the pointer is free, as under an entrance's card; Enter begins and Escape rides on.
import type { GearState } from '../../network/gearMessages.ts';
import type { Node } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';
import { BEFORE_DOOR_M } from '../entrances.ts';
import { menuOpen, setGearScreenOpen } from '../gearScreen.ts';
import { askNode } from '../hudPieces.ts';
import { type Mission, missionAt, missionOfGoal, mouthOf } from '../missions.ts';
import { openGoals } from '../quests/questBook.ts';
import type { NodeInfo } from '../worldData.ts';
import { inSentence } from '../../inSentence.ts';

/** How far either side of the arch's middle a body walking out counts as going through it: past its opening's half
 *  (3.2 m), so one brushing a jamb counts (m). */
const ARCH_HALF_M = 4;
/** How far from the arch's middle a mission's mouth reaches, as the room lays it (`MOUTH_REACH_M`, crates/room
 *  `entrances.rs`): one standing out past the line this near, a mission come waiting, is asked there (m). */
const MOUTH_REACH_M = 20;

type Point = readonly [number, number];
type Gate = NonNullable<NodeInfo['pathway']>;

/** Where one out of the run behind mouth `number` of a node's gate stands, as its room stands them
 *  (`Room::join_at`): under the arch on the town's side, facing in; null for a node with no gate, or a number that is
 *  no mission's mouth there. */
export function underGate(
  node: Pick<NodeInfo, 'id' | 'pathway'>,
  number: number,
): { x: number; y: number; facing: number } | null {
  if (!node.pathway || !missionAt(node.id, number)) return null;
  const [x, y, facing] = node.pathway;
  return { x: x + Math.sin(facing) * BEFORE_DOOR_M, y: y - Math.cos(facing) * BEFORE_DOOR_M, facing };
}

/** How far a point stands out past the gate's line toward the ride (less than nothing on the town's side), and how far
 *  off the arch's middle along the line. */
function past([gateX, gateY, facing]: Gate, [x, y]: Point): readonly [number, number] {
  const [inX, inY, east, south] = [Math.sin(facing), -Math.cos(facing), x - gateX, y - gateY];
  return [-(east * inX + south * inY), Math.abs(east * inY - south * inX)];
}

/** Whether a point stands past the gate's line, on the ride's side: out in the forest. */
export const beyond = (gate: Gate, point: Point): boolean => past(gate, point)[0] >= 0;

/** Whether a point stands past the gate's line within its mouths' reach of the arch's middle. */
const atMouth = (gate: Gate, [x, y]: Point): boolean =>
  beyond(gate, [x, y]) && Math.hypot(x - gate[0], y - gate[1]) <= MOUTH_REACH_M;

/** Whether a body moving from `from` to `to` walked out through the gate's arch, from the town's side to the ride's. */
export function walkedOut(gate: Gate, from: Point, to: Point): boolean {
  const [[was], [now, off]] = [past(gate, from), past(gate, to)];
  return was < 0 && now >= 0 && off <= ARCH_HALF_M;
}

/** The missions waiting at `node`'s gate for a character: its story's current step's, then its house's quest's, where
 *  that step is a mission's begun there. A step of foes stood at the mission's mouth (a `kill` with a `spawn`, its
 *  guards) waits for none: it is fought at the gate before the mission is begun. */
export function missionsWaiting(node: string, gear: Pick<GearState, 'story' | 'quest'> | null): Mission[] {
  const waiting: Mission[] = [];
  for (const lane of [gear?.story, gear?.quest]) {
    const open = openGoals(lane).filter(({ goal }) => !(goal.kind === 'kill' && goal.spawn?.length));
    const begun = open.map(({ goal }) => missionOfGoal(goal)).find((mission) => mission?.node === node);
    if (begun && !waiting.includes(begun)) waiting.push(begun);
  }
  return waiting;
}

/** Whether a foe of the fight hunts the player: one not on the players' side, standing, alert and set on them. */
export function hunted(fight: {
  readonly player: number;
  readonly foes: ReadonlyMap<number, { readonly alert: number; readonly view: HuntsView }>;
}): boolean {
  for (const { alert, view } of fight.foes.values())
    if (view.side !== 'players' && view.health > 0 && alert === ALERT && view.target === fight.player) return true;
  return false;
}
type HuntsView = { readonly side: string; readonly health: number; readonly target: number | null };
/** A foe's alert while it has a target, as the room numbers it. */
const ALERT = 2;

/** What the gate asks of the missions waiting: its question, the line under it, and its presses; with two, the
 *  story's begun by Enter and the house's by a press of its own. */
export const gateWords = (missions: readonly Pick<Mission, 'name'>[]) => {
  const [first, second] = missions;
  if (!second)
    return {
      title: `Begin ${inSentence(first?.name ?? '')}?`,
      line: 'Or ride on into the forest.',
      no: 'Ride on',
      yes: 'Begin',
    };
  return {
    ...{ title: 'Begin a mission?', line: 'Or ride on into the forest.', no: 'Ride on' },
    ...{ yes: `Begin ${inSentence(first?.name ?? '')}`, also: `Begin ${inSentence(second.name)}` },
  };
};

/** What the gate reads of the game: the player on foot (none at sea), where they stand, and the way into a run by a
 *  mouth's number, as E at a mouth goes. */
export interface GateGame {
  readonly foot: () => {
    readonly node: NodeInfo;
    readonly dungeon: object | null;
    readonly fallen: boolean;
    readonly gear: { readonly gear: GearState | null } | null;
  } | null;
  readonly at: () => Point;
  /** Whether foes hunt the player. */
  readonly hunted: () => boolean;
  /** Whether a menu stands over the question: while it does, the keys and Escape are the menu's. */
  readonly covered: () => boolean;
  readonly enter: (number: number, name: string) => void;
  /** Rests the game's keys and frees the pointer while the question stands, as an entrance's card does. */
  readonly rest: (resting: boolean) => void;
}

/** The gate's choice: looked at each frame on foot, answered by its presses or its keys. */
export class PathwayGate {
  /** The question standing: the missions waiting, each with its mouth's number, and the node they are begun from. */
  asking: {
    readonly missions: readonly { readonly mission: Mission; readonly number: number }[];
    readonly node: string;
  } | null = null;
  private last: { readonly node: string; readonly at: Point } | null = null;
  /** The missions last seen waiting, by their ids (none before the room's word on the gear), unless the player stood
   *  hunted at the mouths: a mission come waiting since is asked of one standing there. */
  private seen: string | null = null;
  /** Whether a menu stood over the question as it was last drawn: the Escape that shuts it is the menu's alone. */
  private wasCovered = false;
  private readonly game: GateGame;

  constructor(game: GateGame) {
    this.game = game;
  }

  /** Each frame: a player walked out through their town's gate with a mission waiting is asked, as is one standing
   *  out at its mouths as a mission comes waiting (the guards fought there fallen); one who has left the town, gone
   *  into a run, or fallen has the question put away. */
  look(): void {
    const foot = this.game.foot();
    const gate = foot && !foot.dungeon && !foot.fallen ? foot.node.pathway : undefined;
    if (!foot || !gate || foot.node.id !== (this.asking?.node ?? foot.node.id)) {
      this.last = null;
      return this.answer(null);
    }
    const feet = this.game.at();
    const from = this.last?.node === foot.node.id ? this.last.at : null;
    this.last = { node: foot.node.id, at: feet };
    // A menu opened and shut over the question gives the keys back to the game; the question takes them again.
    if (this.asking) return void (this.game.covered() || this.game.rest(true));
    const missions = missionsWaiting(foot.node.id, foot.gear?.gear ?? null).flatMap((mission) => {
      const number = mouthOf(foot.node.id, mission.id);
      return number === null ? [] : [{ mission, number }];
    });
    const [ids, hunted, there] = [
      missions.map(({ mission }) => mission.id).join(' '),
      this.game.hunted(),
      atMouth(gate, feet),
    ];
    // Before the room's word on the gear nothing is known waiting; what it first says waiting has not come.
    const known = (foot.gear?.gear ?? null) !== null;
    const come = from !== null && known && this.seen !== null && there && ids !== this.seen;
    if (!known) this.seen = null;
    else if (from === null || this.seen === null || !(hunted && there)) this.seen = ids;
    if (!from || hunted || missions.length === 0 || !(walkedOut(gate, from, feet) || come)) return;
    this.asking = { missions, node: foot.node.id };
    this.game.rest(true);
  }

  /** The question answered: `which` begins the mission waiting at that place (the first, the story's, for Enter), and
   *  none rides on. A menu over the question keeps the keys it holds. */
  answer(which: number | null): void {
    const asked = this.asking;
    if (!asked) return;
    this.asking = null;
    if (!this.game.covered()) this.game.rest(false);
    const begun = which === null ? undefined : asked.missions[which];
    if (begun) this.game.enter(begun.number, begun.mission.name);
  }

  /** Hears the keys before the game while the question stands on top, as an entrance's card does: Enter begins the
   *  first mission waiting, Escape rides on, and no other key acts behind it. */
  listen(target: Pick<EventTarget, 'addEventListener'> = globalThis): void {
    const heard = (event: KeyboardEvent) => {
      if (!this.asking || this.game.covered()) return;
      event.stopImmediatePropagation();
      const key = event.key.toLowerCase();
      if (event.repeat || (key !== 'enter' && key !== 'escape')) return;
      event.preventDefault();
      this.answer(key === 'enter' ? 0 : null);
    };
    target.addEventListener('keydown', heard as EventListener, { capture: true });
  }

  /** The question as the dock's is drawn, while one stands and no menu stands over it; the pad's B rides on as Escape
   *  does. */
  readonly layer = (ui: Interface): Node | null => {
    this.look();
    const lifted = this.wasCovered;
    this.wasCovered = this.game.covered();
    if (!this.asking || this.wasCovered) return null;
    if (ui.escaped && !lifted) return (this.answer(null), null);
    const words = gateWords(this.asking.missions.map(({ mission }) => mission));
    return askNode(
      ui,
      'foot:gate',
      words,
      (yes) => this.answer(yes ? 0 : null),
      () => this.answer(1),
    );
  };
}

/** The game's gate, its keys heard: the player on foot `foot`, standing at `feet`, a run gone into by `enter`; the
 *  game's keys resting and the pointer freed under the question as under the gear screen, the menu covering it. */
export function gameGate(
  foot: () => (NonNullable<ReturnType<GateGame['foot']>> & { readonly fight: Parameters<typeof hunted>[0] }) | null,
  feet: GateGame['at'],
  enter: GateGame['enter'],
): PathwayGate {
  const rest = (resting: boolean) => (setGearScreenOpen(resting), resting && document.exitPointerLock());
  const hunting = () => {
    const here = foot();
    return here ? hunted(here.fight) : false;
  };
  const gate = new PathwayGate({ foot, at: feet, enter, rest, hunted: hunting, covered: menuOpen });
  gate.listen();
  return gate;
}
