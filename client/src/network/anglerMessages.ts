// Every line out or just ended in a room on land, as the room's snapshot sends them whole (crates/room/src/gather/
// fishing.rs): whose it is, its act's numbers (crates/fishing/src/act_numbers.rs), where its angler stood as they cast
// and the node of water it went into. None sent is none out.
import type { Snapshot } from '../../../generated/messages/ts/overlook/wire.ts';

/** A line as the room sends it: its angler, the act's numbers, where they cast from (x, y, z), and the node it was
 *  cast into by its number among the room's, or null for the sea. */
export interface SeenAngler {
  readonly player: number;
  readonly act: Float64Array;
  readonly from: readonly [number, number, number];
  readonly node: number | null;
}

/** What a snapshot on land says of the lines. */
export interface AnglersPart {
  readonly anglers?: readonly SeenAngler[];
}

/** The room's word on the lines, and the number of the player's last input it had taken when it said it. */
export interface LinesHeard {
  readonly anglers: readonly SeenAngler[];
  readonly acknowledged: number;
}

/** The lines a snapshot sends; none where it sends none. */
export function anglersOf(snapshot: Snapshot): AnglersPart {
  const anglers: SeenAngler[] = [];
  for (let index = 0; index < snapshot.anglersLength(); index++) {
    const angler = snapshot.anglers(index);
    if (!angler) continue;
    const [x = 0, y = 0, z = 0] = angler.fromArray() ?? [];
    const node = angler.node();
    anglers.push({
      player: angler.player(),
      act: Float64Array.from(angler.actArray() ?? []),
      from: [x, y, z],
      node: node < 0 ? null : node,
    });
  }
  return { anglers };
}
