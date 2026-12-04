// A player's Atheric quests as the room's word carries them in their gear (crates/protocol atheric_wire): each held,
// with its step, its count and its pieces found, and each finished.
import type { Gear } from '../../../generated/messages/ts/overlook/wire/gear.ts';

/** An Atheric quest as it stands for a player: its id in content/gear/atheric_bounties.json, the step they are on
 *  (from 0) and their count toward it, whether it is finished, and the ids of the pieces they hold. */
export interface AthericBountyState {
  readonly id: string;
  readonly step: number;
  readonly count: number;
  readonly finished: boolean;
  readonly pieces?: readonly string[];
}

/** The Atheric quests' part of a player's gear: none from a room that sends none. */
export interface AthericGearState {
  readonly athericBounties?: readonly AthericBountyState[];
}

/** The Atheric quests a gear message carries. */
export function athericBountiesOf(gear: Gear): Required<AthericGearState> {
  const athericBounties = Array.from({ length: gear.athericBountiesLength() }, (unused, index) => {
    const bounty = gear.athericBounties(index);
    const [id, step, count] = [bounty?.id() ?? '', bounty?.step() ?? 0, bounty?.count() ?? 0];
    const pieces = Array.from({ length: bounty?.piecesLength() ?? 0 }, (unused, nth) => bounty?.pieces(nth) ?? '');
    return { id, step, count, finished: bounty?.finished() ?? false, pieces };
  });
  return { athericBounties };
}
