// A hub town's forest as the room's word carries it (crates/protocol forest_wire): the player's asks of it, and in
// their gear their trip and the questline under way there.
import type { Gear } from '../../../generated/messages/ts/overlook/wire/gear.ts';

/** The forest's asks: set out from the hub town's ride's end or its Pathway Gate; go on by a block's way on; go back
 *  by its way in; go home by it; go into its dungeon by its door; read the note beside a block's body, by its place
 *  among the block's dead in `node`; turn back at the Pathway Gate. */
export const FOREST_ASKS = {
  setOut: 106,
  forestOn: 107,
  forestBack: 108,
  forestHome: 109,
  forestDungeon: 111,
  forestRead: 113,
  turnBack: 114,
} as const;

/** A trip into a hub town's forest: its hub town's node id and the week of its forest, the depth of the block it is
 *  in (1 the first past the hub town, 0 once it goes home), the depth of the block it came into that one from, and
 *  whether it has gone into that block's dungeon by its door. */
export interface TrekState {
  readonly hub: string;
  readonly week: number;
  readonly depth: number;
  readonly from: number;
  readonly dungeon?: boolean;
}

/** A questline under way in a hub town's forest: its hub town's node id and the week of its forest, the depth of the
 *  block whose note began it, and its step: the marked body to search, then the cache to open. */
export interface ForestQuestState {
  readonly hub: string;
  readonly week: number;
  readonly from: number;
  readonly step: 'marked' | 'cache';
}

/** The forest's part of a player's gear: none from a room that sends none. */
export interface ForestGearState {
  readonly trek?: TrekState | null;
  readonly forestQuest?: ForestQuestState | null;
}

/** The trip and the questline a gear message carries. */
export function trekOf(gear: Gear): Required<ForestGearState> {
  const trek = gear.trek();
  const quest = gear.forestQuest();
  const [hub, from, dungeon] = [trek?.hub() ?? '', trek?.from() ?? 0, trek?.dungeon() ?? false];
  return {
    trek: trek && { hub, week: trek.week(), depth: trek.depth(), from, dungeon },
    forestQuest: quest && {
      ...{ hub: quest.hub() ?? '', week: quest.week(), from: quest.from() },
      step: quest.step() === 1 ? 'cache' : 'marked',
    },
  };
}
