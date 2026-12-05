// A developer's walk of the story through test copies, launched from the Test Room (bible: "Mission 1 Plays in the Test
// Room Before It Ships Live"): while it runs, each place on the story's way the page goes to is that place's test copy
// at the story's task the walker stands at (server/roomNames.ts, `--story-<task>--test-<instance>`), and leaving a
// place goes on along the story's way rather than out to sea, where a test character never goes.
import type { QuestState } from '../../network/questMessages.ts';
import { MISSIONS, type Mission, missionOfGoal } from '../missions.ts';
import { openGoals, QUESTS } from '../quests/questBook.ts';
import type { NodeInfo } from '../worldData.ts';

/** The walk under way: its test rooms' instance, the story's task the page last heard, and whether it is the
 *  introduction alone, played and then done. */
interface Walk {
  readonly instance: string;
  task: number;
  readonly reelOnly: boolean;
  /** Whether the page has gone into one of the walk's copies yet. */
  entered: boolean;
}
let walk: Walk | null = null;

/** The places on the story's way: Overlook's social space, the town each story mission is begun from (`STORY_PLACES`),
 *  and the node a mission's run is laid on where it is laid on land. */
const PLACES = new Set([
  'overlook-social',
  ...MISSIONS.filter((mission) => !('house' in mission)).flatMap((mission) =>
    mission.land ? [mission.node, mission.land] : [mission.node],
  ),
]);

/** The walk under way, or null. */
export const walking = (): Readonly<Walk> | null => walk;

/** Begins a walk at `task` of the story, its test rooms named by `instance`. */
export function beginWalk(instance: string, task: number, reelOnly = false): void {
  // Begun at the Launch and again as its mark is taken: the one walk, as far as it has gone.
  if (walk?.instance === instance) return;
  walk = { instance, task, reelOnly, entered: false };
}

/** Ends the walk: the page's places are their real rooms again. */
export function endWalk(): void {
  walk = null;
}

/** Where a story lane stands along every story quest's tasks one after another, as a test copy counts its task
 *  (`--story-<task>`); none off the story. */
export function storyIndex(state: QuestState | null | undefined): number | undefined {
  const quest = state ? QUESTS[state.quest - 1] : undefined;
  if (!state || !quest?.story) return undefined;
  const before = QUESTS.slice(0, state.quest - 1).filter((each) => each.story);
  return before.reduce((sum, each) => sum + each.tasks.length, 0) + state.task;
}

/** The story's task the walker's room last told, counted along every story quest's (`storyIndex`), so the next copy
 *  begins there. */
export function heardTask(task: number | null | undefined): void {
  if (walk && task !== null && task !== undefined) walk.task = task;
}

/** A node's room on the walk: its test copy at the task last heard; null off the walk or for a place off the story's
 *  way. */
export function walkRoom(node: string): string | null {
  return walk && PLACES.has(node) ? `node-${node}--story-${walk.task}--test-${walk.instance}` : null;
}

/** Notes that the page goes into one of the walk's copies (`entered`). */
export function enteringCopy(): void {
  if (walk) walk.entered = true;
}

/** A mission's run on the walk, from its room's name before any run (`missionRoom`): its test run at the task last
 *  heard; null off the walk. */
export function walkRun(base: string): string | null {
  return walk ? `${base}--story-${walk.task}--test-${walk.instance}` : null;
}

/** Where leaving `here` goes on the walk: the town the mission the story's next goals lead to is begun from, from
 *  Overlook; Overlook, from a mission's town; null when the story is done there, or off the walk. */
export function walkOn(here: string, goals: readonly { readonly goal: Parameters<typeof missionOfGoal>[0] }[]) {
  if (!walk) return null;
  const mission: Mission | null = goals.map(({ goal }) => missionOfGoal(goal)).find((each) => each !== null) ?? null;
  if (here === 'overlook-social') return mission ? { node: mission.node, landing: mission.landing } : null;
  return PLACES.has(here) ? { node: 'overlook-social', landing: null } : null;
}

/** Leaving a place on the walk: on along the story's way, by `go` to the next place at its landing zone, or the walk
 *  ended where the story is done; false off a walk, so leaving is the player's own. */
export function leaveOnWalk(
  here: NodeInfo | null,
  story: QuestState | null | undefined,
  nodes: readonly NodeInfo[],
  goTo: (node: NodeInfo, zone: number | undefined) => void,
): boolean {
  if (!walk || !here) return false;
  const next = walkOn(here.id, openGoals(story));
  const node = next && nodes.find((each) => each.id === next.node);
  if (!next || !node) return (endWalk(), true);
  const zone = node.landings?.findIndex((landing) => landing.name === next.landing);
  goTo(node, zone !== undefined && zone >= 0 ? zone : undefined);
  return true;
}
