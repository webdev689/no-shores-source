// A test room launched from the Test Room, once the page has arrived past the title: into it as soon as the player
// stands on foot (asked again until they stand in it, as a trip asked while the arrival's veil stands is refused), and
// back to the character screen with the Test Room open once they leave it, by its way out or any other. While in it,
// the tab is marked, so Exit to Menu or a reload opens the Test Room too.
import type { Kept } from '../../network/accounts.ts';
import type { QuestState } from '../../network/questMessages.ts';
import { nodeOfRoom } from '../rooms.ts';
import type { NodeInfo } from '../worldData.ts';
import { markCharacters, takeTestRun } from './characterMark.ts';
import { beginWalk, heardTask, storyIndex, walking } from './storyWalk.ts';

/** How often the page looks, ms. */
const LOOK_EVERY_MS = 1_000;
/** How often a refused way in is asked again, ms, and how many times before the page goes back to the Test Room. */
const ASK_EVERY_MS = 3_000;
const ASKS_MOST = 10;

/** What the page holds of where the player stands: the rooms they play in on foot, none at sea, or null while
 *  under way. */
export type StandingIn = readonly (string | null | undefined)[] | null;

/** Whether a room is a developer's test room. */
export const testRoomName = (room: string | null | undefined): boolean => Boolean(room && nodeOfRoom(room)?.test);

/** Begins the walk a kept test asks for, where it is a copy on the story's way: at the Launch itself, so the arrival
 *  after the title already goes into its copy, and again as its mark is taken (`beginWalk` keeps the one walk). */
export function walkKept(kept: string): void {
  const [room = '', mark] = kept.split('#');
  const story = nodeOfRoom(room)?.story;
  if (story !== undefined) beginWalk(room.slice(-8), story, mark === 'reel');
}

/** Goes into the test room kept for this load (`keepTestRun`), if any, and back to the characters once out of it. */
export function enterTestRun(
  tab: Kept,
  nodes: readonly NodeInfo[],
  standing: () => StandingIn,
  ways: {
    readonly intoRun: (node: NodeInfo, run: string) => void;
    readonly toBreach: (run: string) => void;
    /** Onto a place on the story's way, by its id, which a walk of it joins as its test copy (`storyWalk.ts`). */
    readonly toPlace?: (node: string) => void;
    /** The story lane as the room last told it, whose task a walk's next copy begins at. */
    readonly story?: () => QuestState | null;
  },
  leave: () => void,
  clock: { readonly every: (work: () => void, span: number) => () => void; readonly now: () => number } = {
    every: (work, span) => {
      const id = setInterval(work, span);
      return () => clearInterval(id);
    },
    now: () => performance.now(),
  },
): void {
  /** The test kept: its room, its place as named, and its node where the world's nodes hold it. */
  type Kept = { readonly room: string; readonly named: NonNullable<ReturnType<typeof nodeOfRoom>>; node?: NodeInfo };
  /** The test the tab keeps, taken once: a Launch on the character screen keeps it after the title, so once the page
   *  has started, as a reload keeps it before. A copy on the story's way begins a walk of it, though its place is not
   *  among the world's nodes: Overlook's social space is its landmass's alone (`socialNode`), found as the walk
   *  goes. */
  const take = (): Kept | null => {
    const taken = takeTestRun(tab);
    const [room = null] = taken?.split('#') ?? [];
    const named = room === null ? null : nodeOfRoom(room);
    const node = named ? nodes.find((each) => each.id === named.id) : undefined;
    if (taken === null || room === null || !named?.test || (!node && named.story === undefined)) return null;
    walkKept(taken);
    return { room, named, ...(node ? { node } : {}) };
  };
  let kept = take();
  let [inside, askedAt, asked] = [false, -Infinity, 0];
  const stop = clock.every(() => {
    kept ??= take();
    const rooms = standing();
    // A Launch is kept only from the title's character screen, which is gone before the player first stands anywhere:
    // none kept by then, none comes in this page.
    if (!kept) {
      if (rooms !== null) stop();
      return;
    }
    const { room, named, node } = kept;
    const walk = named.story !== undefined;
    if (rooms === null) return;
    if (walk) heardTask(storyIndex(ways.story?.()));
    // The introduction alone plays wherever the player stands (`KerraCall`), so it is the test as soon as they do.
    const testing = walk
      ? walking() !== null && (walking()?.reelOnly || walking()?.entered || rooms.some(testRoomName))
      : rooms.some(testRoomName);
    if (testing && !inside) {
      inside = true;
      markCharacters(tab, 'test');
    }
    if (inside && !testing) {
      stop();
      leave();
      return;
    }
    if (inside || clock.now() - askedAt < ASK_EVERY_MS) return;
    if (asked++ >= ASKS_MOST) {
      stop();
      leave();
      return;
    }
    askedAt = clock.now();
    if (named.breach !== null) ways.toBreach(room);
    else if (named.run === null) ways.toPlace?.(named.id);
    else if (node) ways.intoRun(node, room);
  }, LOOK_EVERY_MS);
}
