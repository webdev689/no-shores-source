// A room on a sea island, or its dungeon, asks its sea whether a player is landed there (`worker.ts`).

import type { RoomDoor } from './roomDoor.ts';
import { seaDungeonRoom } from './roomNames.ts';
import { AGAIN } from './roomTimes.ts';

/** What a landing needs of its room's host: its name, who stands ashore, its room, its guard around a call into the
 *  room, and how it lets a player go. */
export interface Landing {
  readonly name: string;
  readonly ashore: Set<number>;
  readonly room: Pick<RoomDoor, 'hold' | 'land'>;
  readonly guard: <T>(call: () => T, fallback: T) => T;
  readonly letGo: (player: number, code: number, reason: string) => void;
}

/** Asks the sea whether a player's account is landed on this room's island: landed, they may scavenge and gather, a
 *  new landing a new visit, and in its dungeon play; not, they are let go. A sea that does not answer lets nobody go
 *  from the island, and lands nobody; its dungeon lets them go to join again, as it plays no one the sea has not
 *  answered for. */
export async function landOn(
  seas: { getByName(name: string): { landed(id: number, seed: string, account: string): Promise<number> } },
  island: { readonly id: number; readonly seed: string; readonly sea: string },
  player: number,
  account: string,
  landing: Landing,
): Promise<void> {
  const landed = await seas
    .getByName(island.sea)
    .landed(island.id, island.seed, account)
    .catch(() => null);
  if (landed !== null && landed > 0) {
    landing.ashore.add(player);
    landing.guard(() => landing.room.hold(player, false), false);
    landing.guard(() => landing.room.land(account, landed), false);
    return;
  }
  const dungeon = seaDungeonRoom(landing.name) !== null;
  const where = landing.name.startsWith('sea-derelict-') ? 'by this derelict' : 'at this island';
  if (landed === 0) landing.letGo(player, 1008, `your ship does not lie ${where}`);
  else if (dungeon) landing.letGo(player, AGAIN, 'the sea did not answer');
}
