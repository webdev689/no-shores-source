// What Kerra's call says, read from the quests' file: the story's words with the stranger (`talk` goals to her), each
// said face to face as she comes to the player in Overlook (`kerraCall.ts`), never by the quests' watch in the dialogue
// box (`quests.ts`), which leaves out every scene named here.
import type { GearState } from '../../network/gearMessages.ts';
import { type Goal, QUESTS, type QuestLine, walked } from '../quests/questBook.ts';

/** The counter a story's word with her names: the stranger keeps none, and is heard anywhere in a social space. */
export const CALLER = 'stranger';

/** The scenes the call says itself: each story quest's begin, which is its first word with her, and the scene of each
 *  of its words with her. */
export function calledScenes(quests: readonly QuestLine[] = QUESTS): ReadonlySet<string> {
  const story = quests.filter((quest) => quest.story === true);
  const goals = story.flatMap((quest) => quest.tasks.flatMap((task) => task.goals));
  const words = goals.flatMap((goal) => (goal.kind === 'talk' && goal.to === CALLER && goal.scene ? [goal.scene] : []));
  return new Set([...story.map((quest) => quest.begin), ...words]);
}

/** What the call comes to say now: the scene of the story's unmet word with her, keyed by its quest and task so it is
 *  said once for each; none where the story walked asks none (or before the room's word is the player's own). */
export function callDue(
  gear: GearState | null,
  quests: readonly QuestLine[] = QUESTS,
): { readonly key: string; readonly scene: string; readonly quest: string } | null {
  const now = walked(gear?.story, quests);
  const open = (goal: Goal, index: number) =>
    goal.kind === 'talk' && goal.to === CALLER && (now?.counts[index] ?? 0) < (goal.count ?? 1);
  const goal = now?.task.goals.find(open);
  if (!now?.quest.story || !goal?.scene) return null;
  return { key: `${now.quest.id} ${now.task.id}`, scene: goal.scene, quest: now.quest.id };
}
