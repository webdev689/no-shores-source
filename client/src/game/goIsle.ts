// Walking ashore on a sea island, the veil saying why: anchored off it, or washed up on its beach. The sea is left once
// the island's room opens; if it does not, the player stays aboard, told so, and joins the sea room again.
import type { Foot } from './foot.ts';
import type { Happening } from './flow.ts';
import type { Playing } from './gameFrame.ts';
import type { IsleHeld } from './isles.ts';

/** What walking ashore reaches of the game: its travel behind the veil, the island's foot by the sea's word on it,
 *  the veil, its words to the player, whether rooms are online and the sea room joined again, leaving where the player
 *  was, the island stood on once ashore, and the sky's shelter. */
export interface IsleGoing {
  readonly playing: Playing;
  readonly travel: (happening: Happening, work: () => Promise<void>) => void;
  readonly isleFoot: (held: IsleHeld, word: string | null) => Promise<Foot>;
  readonly veil: (text: null) => void;
  readonly tell: (words: string) => void;
  readonly online: boolean;
  readonly enterSea: () => Promise<unknown>;
  readonly leaveHere: () => void;
  readonly ashore: (held: IsleHeld, word: string | null) => void;
  readonly shelterUnder: (foot: Foot) => void;
}

/** Walks ashore on `held`, the veil saying `words`. */
export function goIsleWith(game: IsleGoing): (held: IsleHeld, words: string) => void {
  const { playing } = game;
  return (held, words) =>
    game.travel({ kind: 'isle', node: held.seen.id.toString(), words }, async () => {
      const word = (await playing.sea?.sighted?.isleWord(held.seen.id)) ?? null;
      let foot: Foot;
      try {
        foot = await game.isleFoot(held, word);
      } catch (error) {
        // Still aboard, at sea: the veil lifts on the ship, as no load is under way.
        playing.flow = { mode: 'sea' };
        game.veil(null);
        game.tell(`Could not go ashore: ${error instanceof Error ? error.message : String(error)}.`);
        if (game.online) await game.enterSea().catch(() => undefined); // the island's room may have taken the character
        return;
      }
      game.leaveHere();
      playing.foot?.leave();
      playing.sea?.leaveRoom();
      game.ashore(held, word);
      playing.foot = foot;
      game.shelterUnder(foot);
    });
}
