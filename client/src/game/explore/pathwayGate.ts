// A hub town's Pathway Gate, where the missions begun from its node are begun (crates/room `pathway.rs`): walking out
// through its arch with a mission waiting (the story's current step, or the house's quest's, one of a mission begun
// there) opens the choice, asked as the dock asks its landing: begin the mission, its run gone into as a mission's
// mouth is (`dungeonTrips.enter`), the company's or a new one, or ride on into the forest, the question put away and
// the ride walked on. With no mission waiting the gate opens nothing. While the question stands the game's keys rest
// and the pointer is free, as under an entrance's card; Enter begins and Escape rides on.
import type { GearState } from '../../network/gearMessages.ts';
import type { Node } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';
import { BEFORE_DOOR_M } from '../entrances.ts';
import { askNode } from '../hudPieces.ts';
import { type Mission, missionAt, missionOfGoal, mouthOf } from '../missions.ts';
import { openGoals } from '../quests/questBook.ts';
import type { NodeInfo } from '../worldData.ts';

/** How far either side of the arch's middle a body walking out counts as going through it: past its opening's half
 *  (3.2 m), so one brushing a jamb counts (m). */
const ARCH_HALF_M = 4;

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

/** Whether a body moving from `from` to `to` walked out through the gate's arch, from the town's side to the ride's. */
export function walkedOut(gate: Gate, from: Point, to: Point): boolean {
  const [[was], [now, off]] = [past(gate, from), past(gate, to)];
  return was < 0 && now >= 0 && off <= ARCH_HALF_M;
}

/** The mission waiting at `node`'s gate for a character: its story's current step's, else its house's quest's, where
 *  that step is a mission's begun there; null for none. */
export function missionWaiting(node: string, gear: Pick<GearState, 'story' | 'quest'> | null): Mission | null {
  for (const lane of [gear?.story, gear?.quest]) {
    const found = openGoals(lane).map(({ goal }) => missionOfGoal(goal));
    const begun = found.find((mission) => mission?.node === node);
    if (begun) return begun;
  }
  return null;
}

/** What the gate asks of a mission waiting: its question, the line under it, and its two presses. */
export const gateWords = (mission: Pick<Mission, 'name'>) => ({
  title: `Begin ${mission.name}?`,
  line: 'Or ride on into the forest.',
  no: 'Ride on',
  yes: 'Begin',
});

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
  readonly enter: (number: number, name: string) => void;
  /** Rests the game's keys and frees the pointer while the question stands, as an entrance's card does. */
  readonly rest: (resting: boolean) => void;
}

/** The gate's choice: looked at each frame on foot, answered by its presses or its keys. */
export class PathwayGate {
  /** The question standing: the mission, its mouth's number and the node it is begun from. */
  asking: { readonly mission: Mission; readonly number: number; readonly node: string } | null = null;
  private last: { readonly node: string; readonly at: Point } | null = null;
  private readonly game: GateGame;

  constructor(game: GateGame) {
    this.game = game;
  }

  /** Each frame: a player walked out through their town's gate with a mission waiting is asked; one who has left the
   *  town, gone into a run, or fallen has the question put away. */
  look(): void {
    const foot = this.game.foot();
    const gate = foot && !foot.dungeon && !foot.fallen ? foot.node.pathway : undefined;
    if (!foot || !gate || foot.node.id !== (this.asking?.node ?? foot.node.id)) {
      this.last = null;
      return this.answer(false);
    }
    const feet = this.game.at();
    const from = this.last?.node === foot.node.id ? this.last.at : null;
    this.last = { node: foot.node.id, at: feet };
    // A menu opened and shut over the question gives the keys back to the game; the question takes them again.
    if (this.asking) return this.game.rest(true);
    if (!from || !walkedOut(gate, from, feet)) return;
    const mission = missionWaiting(foot.node.id, foot.gear?.gear ?? null);
    const number = mission && mouthOf(foot.node.id, mission.id);
    if (!mission || number === null) return;
    this.asking = { mission, number, node: foot.node.id };
    this.game.rest(true);
  }

  /** The question answered: `yes` begins its mission, else the player rides on. */
  answer(yes: boolean): void {
    const asked = this.asking;
    if (!asked) return;
    this.asking = null;
    this.game.rest(false);
    if (yes) this.game.enter(asked.number, asked.mission.name);
  }

  /** Hears the keys before the game and the menu while the question stands, as an entrance's card does: Enter begins,
   *  Escape rides on, and no other key acts behind it. */
  listen(target: Pick<EventTarget, 'addEventListener'> = globalThis): void {
    const heard = (event: KeyboardEvent) => {
      if (!this.asking) return;
      event.stopImmediatePropagation();
      const key = event.key.toLowerCase();
      if (event.repeat || (key !== 'enter' && key !== 'escape')) return;
      event.preventDefault();
      this.answer(key === 'enter');
    };
    target.addEventListener('keydown', heard as EventListener, { capture: true });
  }

  /** The question as the dock's is drawn, while one stands; the pad's B rides on as Escape does. */
  readonly layer = (ui: Interface): Node | null => {
    this.look();
    if (!this.asking) return null;
    if (ui.escaped) return (this.answer(false), null);
    return askNode(ui, 'foot:gate', gateWords(this.asking.mission), (yes) => this.answer(yes));
  };
}
