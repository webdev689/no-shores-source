// The houses' quests as the gear message carries them (crates/protocol quest_wire): where the player stands on them and
// what the task's steps stand in the player's room; and the story walked beside the house's quest, from the pledge.
import type { Gear } from '../../../generated/messages/ts/overlook/wire/gear.ts';

/** Where a player stands on the houses' quests (content/quests/quests.json): the quest walked by its place counted
 *  from 1 (0 for none), its task, that task's goals' counts in its order, each quest done (1) or not by place, each
 *  Art's fragment choices waiting in the Arts' order, and where the task's first unmet goal with a place stands in the
 *  player's room (x, y and its reach), null where none is here. Then the task's steps in the player's room: its
 *  running goal's clock in seconds (null for none), each goal's failures this task, the figure walking for it, and a
 *  house's horde while it lends the Art. */
export interface QuestState {
  readonly quest: number;
  readonly task: number;
  readonly counts: readonly number[];
  readonly done: readonly number[];
  readonly choices: readonly number[];
  readonly at: readonly [number, number, number] | null;
  readonly clock?: number | null;
  readonly fails?: readonly number[];
  readonly figures?: readonly QuestFigure[];
  /** A house's horde in the player's room, its wave's foes left and all of them; while it lends, the worn Art is the
   *  player's unbounded. Null while none lends. */
  readonly horde?: QuestHorde | null;
  /** The keeper who offers the quest walked while it waits to be acquired from them, by the number ask 64 names them
   *  by (0 or left out for none): until it is, nothing of it counts. */
  readonly offered?: number;
  /** Whether the word is on the player's own character: a room holds a starting character until the account's is
   *  given, and the page shows nothing of it. Left out, as a test's own word leaves it, it is. */
  readonly claimed?: boolean;
}

/** A figure a step walks (a tail's quarry): its look (1 and up a speaker's place among
 *  content/story/cast.json's speakers, 101 and up a roster type's number plus 100), where it stands and faces, and its
 *  state (`FIGURE_STATES`). */
export interface QuestFigure {
  readonly look: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly facing: number;
  readonly state: number;
}

/** A figure's states by their number on the wire. */
export const FIGURE_STATES = { waiting: 0, walking: 1, noticed: 2, arrived: 3, ambushed: 4 } as const;

/** A horde's foes: those left and all of them. */
export interface QuestHorde {
  readonly left: number;
  readonly all: number;
}

/** The houses' quests as a message holds them. */
export function questOf(gear: Gear): QuestState {
  const [x, y, reach] = Array.from(gear.questAtArray() ?? []);
  return {
    quest: gear.quest(),
    task: gear.questTask(),
    counts: Array.from(gear.questCountsArray() ?? []),
    done: Array.from(gear.questsDoneArray() ?? []),
    choices: Array.from(gear.fragmentChoicesArray() ?? []),
    at: x === undefined || y === undefined || reach === undefined ? null : [x, y, reach],
    clock: gear.questClock() < 0 ? null : gear.questClock(),
    fails: Array.from(gear.questFailsArray() ?? []),
    figures: figuresOf(gear),
    horde: hordeOf(Array.from(gear.questHordeArray() ?? [])),
    offered: gear.questOffered(),
    claimed: gear.claimed(),
  };
}

/** The story walked beside the house's quest as a message holds it, read as that is (`questOf`): the story quest
 *  by its place counted from 1 (0 for none), its task, its counts, each quest done, and where its next goal with a
 *  place stands in the player's room; while a step of it runs there (its failures sent), its failures and its
 *  figure, which the house's quest's word carries too, to be drawn. */
export function storyOf(gear: Gear): QuestState {
  const [x, y, reach] = Array.from(gear.storyAtArray() ?? []);
  const fails = Array.from(gear.storyFailsArray() ?? []);
  return {
    quest: gear.story(),
    task: gear.storyTask(),
    counts: Array.from(gear.storyCountsArray() ?? []),
    done: Array.from(gear.questsDoneArray() ?? []),
    choices: [],
    at: x === undefined || y === undefined || reach === undefined ? null : [x, y, reach],
    claimed: gear.claimed(),
    fails,
    figures: fails.length > 0 ? figuresOf(gear) : [],
  };
}

/** The step's figures a message holds, whichever lane's step it is. */
function figuresOf(gear: Gear): QuestFigure[] {
  return chunked(Array.from(gear.questFiguresArray() ?? []), 6).map(
    ([look = 0, east = 0, south = 0, up = 0, facing = 0, state = 0]) => ({
      look,
      x: east,
      y: south,
      z: up,
      facing,
      state,
    }),
  );
}

/** A list of numbers in whole runs of `size`, any part run left over dropped. */
function chunked(numbers: readonly number[], size: number): number[][] {
  return Array.from({ length: Math.floor(numbers.length / size) }, (_unused, run) =>
    numbers.slice(run * size, run * size + size),
  );
}

/** A horde as its two numbers hold it; none for none. */
function hordeOf([left, all]: readonly number[]): QuestHorde | null {
  return left === undefined || all === undefined ? null : { left, all };
}
