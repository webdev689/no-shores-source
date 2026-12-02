// Each player's line at the water in a room on land, as the room's snapshot sends them whole (crates/room/src/
// angling.rs): its act's numbers, where its angler stood as they cast, and once landed what came up.
import type { Snapshot } from '../../../generated/messages/ts/overlook/wire.ts';

/** What `SeenAngler.caught` says of a weapon brought up (crates/room/src/angling.rs `WEAPON_CAUGHT`). */
export const WEAPON_CAUGHT = 255;

/** A line as the room sends it: whose, its act's numbers (fishing crate's order), its angler's feet as they cast, and
 *  once landed the fish's number (`WEAPON_CAUGHT` a weapon, -1 nothing), its size in cm, and whether it was a trophy
 *  and the biggest of its kind yet. */
export interface SeenAngler {
  readonly player: number;
  readonly act: Float64Array;
  readonly from: readonly [number, number, number];
  readonly caught: number;
  readonly sizeCm: number;
  readonly trophy: boolean;
  readonly record: boolean;
  /** The rod's skin it is cast with (0 the plain rod), which its rod and float are drawn in. */
  readonly skin: number;
}

/** What a snapshot on land says of the lines: every one out or just ended. */
export interface AnglersPart {
  readonly anglers?: readonly SeenAngler[];
}

/** The lines a snapshot sends; none where it sends none. */
export function anglersOf(snapshot: Snapshot): AnglersPart {
  const anglers: SeenAngler[] = [];
  for (let index = 0; index < snapshot.anglersLength(); index++) {
    const angler = snapshot.anglers(index);
    if (!angler) continue;
    const from = angler.fromArray() ?? new Float64Array(3);
    anglers.push({
      player: angler.player(),
      act: angler.actArray()?.slice() ?? new Float64Array(0),
      from: [from[0] ?? 0, from[1] ?? 0, from[2] ?? 0],
      caught: angler.caught(),
      sizeCm: angler.sizeCm(),
      trophy: angler.trophy(),
      record: angler.record(),
      skin: angler.skin(),
    });
  }
  return { anglers };
}
