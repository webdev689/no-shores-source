// Each player's horse standing or galloping in a room on land, as the room's snapshot sends them as they change
// (crates/room/src/horses.rs): none while it is ridden, or away; none on a snapshot built on a base is the base's
// (`snapshots.ts`).
import type { Snapshot } from '../../../generated/messages/ts/overlook/wire.ts';

/** A horse as the room sends it: whose it is, its feet (x, y, z), the way it faces (radians clockwise from north),
 *  whether it gallops, and whether it waits at its rider's side to be mounted. */
export interface SeenHorse {
  readonly player: number;
  readonly at: readonly [number, number, number];
  readonly facing: number;
  readonly galloping: boolean;
  readonly called: boolean;
}

/** What a snapshot on land says of the horses: every one standing or galloping. */
export interface HorsesPart {
  readonly horses?: readonly SeenHorse[];
}

/** The horses a snapshot sends; none where it sends none. */
export function horsesOf(snapshot: Snapshot): HorsesPart {
  const horses: SeenHorse[] = [];
  for (let index = 0; index < snapshot.horsesLength(); index++) {
    const horse = snapshot.horses(index);
    if (!horse) continue;
    const feet = [horse.x(), horse.y(), horse.z()] as const;
    horses.push({
      player: horse.player(),
      at: feet,
      facing: horse.facing(),
      galloping: horse.galloping(),
      called: horse.called(),
    });
  }
  return { horses };
}
