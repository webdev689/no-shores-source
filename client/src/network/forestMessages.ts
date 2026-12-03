// A hub town's forest as the room's word carries it (crates/protocol forest_wire): the player's asks of it, and in
// their gear their trip.
import type { Gear } from '../../../generated/messages/ts/overlook/wire/gear.ts';

/** The forest's asks: set out from the hub town's ride's end; go on by a block's way on; go back by its way in; go
 *  home by it; go into its dungeon by its door. */
export const FOREST_ASKS = {
  setOut: 106,
  forestOn: 107,
  forestBack: 108,
  forestHome: 109,
  forestDungeon: 111,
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

/** The forest's part of a player's gear: none from a room that sends none. */
export interface ForestGearState {
  readonly trek?: TrekState | null;
}

/** The trip a gear message carries. */
export function trekOf(gear: Gear): Required<ForestGearState> {
  const trek = gear.trek();
  const [hub, from, dungeon] = [trek?.hub() ?? '', trek?.from() ?? 0, trek?.dungeon() ?? false];
  return { trek: trek && { hub, week: trek.week(), depth: trek.depth(), from, dungeon } };
}
