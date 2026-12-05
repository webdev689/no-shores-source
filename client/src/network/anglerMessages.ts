// Every line out or just ended, as the room's snapshot sends them whole (crates/room/src/gather/fishing.rs): whose it
// is, its act's numbers (crates/fishing/src/act_numbers.rs), where its angler stood as they cast and the node of water
// it went into; once landed what came up (crates/room/src/gather/catches.rs), and the rod's skin it is cast with. On
// land the lines of the room; at sea the lines off decks, each in its deck's own frame, the angler's number naming the
// ship, and the schools of fish the player's ship is told of. None sent is none out.
import type { Snapshot } from '../../../generated/messages/ts/overlook/wire.ts';

/** What `SeenAngler.caught` says of a weapon brought up (crates/room/src/gather/catches.rs `WEAPON_CAUGHT`). */
export const WEAPON_CAUGHT = 255;

/** A line as the room sends it: its angler, the act's numbers, where they cast from (x, y, z), and the node it was
 *  cast into by its number among the room's, or null for the sea; once landed, what came up (a fish's number in
 *  content/fishing/fish.json, `WEAPON_CAUGHT`, or null for nothing yet), its size in centimetres, whether a trophy and
 *  the biggest of its kind yet; and the rod's skin (content/fishing/angler.json's skins' place plus one, 0 plain). */
export interface SeenAngler {
  readonly player: number;
  readonly act: Float64Array;
  readonly from: readonly [number, number, number];
  readonly node: number | null;
  readonly caught: number | null;
  readonly sizeCm: number;
  readonly trophy: boolean;
  readonly record: boolean;
  readonly skin: number;
}

/** What a snapshot says of the lines, and at sea of the schools: each one's middle (x, y, world metres). */
export interface AnglersPart {
  readonly anglers?: readonly SeenAngler[];
  readonly schools?: readonly (readonly [number, number])[];
}

/** The room's word on the lines, and the number of the player's last input it had taken when it said it. */
export interface LinesHeard {
  readonly anglers: readonly SeenAngler[];
  readonly acknowledged: number;
}

/** The lines and the schools a snapshot sends; none where it sends none. */
export function anglersOf(snapshot: Snapshot): AnglersPart {
  const anglers: SeenAngler[] = [];
  for (let index = 0; index < snapshot.anglersLength(); index++) {
    const angler = snapshot.anglers(index);
    if (!angler) continue;
    const [x = 0, y = 0, z = 0] = angler.fromArray() ?? [];
    const [node, caught] = [angler.node(), angler.caught()];
    anglers.push({
      player: angler.player(),
      act: Float64Array.from(angler.actArray() ?? []),
      from: [x, y, z],
      node: node < 0 ? null : node,
      caught: caught < 0 ? null : caught,
      sizeCm: angler.sizeCm(),
      trophy: angler.trophy(),
      record: angler.record(),
      skin: angler.skin(),
    });
  }
  const middles = snapshot.schoolsArray() ?? [];
  const schools = Array.from({ length: Math.floor(middles.length / 2) }, (unused, index): readonly [number, number] => [
    middles[2 * index] ?? 0,
    middles[2 * index + 1] ?? 0,
  ]);
  return { anglers, schools };
}
