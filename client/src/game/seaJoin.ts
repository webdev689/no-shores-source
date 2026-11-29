// The sea room a voyage sails in, joined for the game (`game.ts`).
import type { GearState } from '../network/gearMessages.ts';
import { RoomConnection } from '../network/roomConnection.ts';
import { RoomThread } from '../network/roomThread.ts';
import type { bootGame } from './gameBoot.ts';
import type { Playing } from './gameFrame.ts';
import { portsOf } from './worldData.ts';

type Boot = Awaited<ReturnType<typeof bootGame>>;

/** The sea room every voyage sails in, joined: online the server's, at Normal whatever tier the voyage set out at
 *  (the seas have no other for now), the tier setting only the places it lands at, and aboard the ship of the company
 *  member `aboard` names where the player travels with them; playing alone, the same room in the rooms' worker. Each
 *  word the server sends on the gear is heard by `hear` too. */
export function seaJoin(
  playing: Playing,
  { rooms, world, session, roomModule }: Pick<Boot, 'rooms' | 'world' | 'session' | 'roomModule'>,
  hear: (gear: GearState) => void,
  aboard: () => string | null,
): () => Promise<void> {
  return async () => {
    const ports = portsOf(world.cities);
    await playing.sea?.enterRoom(
      rooms
        ? async (snapshot, gear) => {
            const shipOf = aboard();
            return RoomConnection.open(
              rooms('sea') + (shipOf === null ? '' : `?aboard=${encodeURIComponent(shipOf)}`),
              snapshot,
              (said) => {
                gear(said);
                hear(said);
              },
              await session(),
            );
          }
        : async (snapshot, gear) =>
            RoomThread.openSea(await roomModule, world.layoutText, snapshot, undefined, ports, 0, gear),
    );
  };
}
