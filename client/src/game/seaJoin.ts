// The sea a voyage sails, opened for the game (`game.ts`), and the sea room it sails in, joined.
import type { GearState } from '../network/gearMessages.ts';
import { RoomConnection } from '../network/roomConnection.ts';
import { RoomThread } from '../network/roomThread.ts';
import type { bootGame } from './gameBoot.ts';
import type { Playing } from './gameFrame.ts';
import type { Isles } from './isles.ts';
import { type OpenWaters, seaWatersOf } from './pageWaters.ts';
import { Sea } from './sea.ts';
import { firstAnchorage } from './seaLaw.ts';
import type { SeaHull } from './seaShips.ts';
import { SeaWord } from './seaWord.ts';
import type { FootContext } from './foot.ts';
import type { Point2 } from '../overworld/ground.ts';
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

/** The sea opened for `playing` off its landmass, its ship `hull` lying at `start` (where none is given, first facing
 *  the city, so the view over it looks at the island), its waters, the sea's islands `isles` and its word kept. */
export async function openSea(
  playing: Playing,
  parts: {
    readonly hull: SeaHull;
    readonly outlines: readonly (readonly Point2[])[];
    readonly context: FootContext;
    readonly waters: Promise<OpenWaters>;
    readonly world: Boot['world'];
    readonly isles: Isles;
  },
  start?: { readonly anchorage: Point2; readonly heading: number },
): Promise<Sea> {
  const { anchorage, heading } = start ?? firstAnchorage(playing.landmass);
  const sea = new Sea(playing.landmass, parts.outlines, parts.hull, anchorage, heading, parts.context);
  playing.sea = sea;
  const { waterAt, ports, facts } = seaWatersOf(await parts.waters, parts.world);
  sea.waterAt = waterAt;
  sea.isles = parts.isles;
  sea.facts = facts;
  playing.seaWord = new SeaWord(ports, facts);
  return sea;
}
