// A node's room for playing alone, opened from the node's file as the bake writes it for the server's, told where the
// node fights its public events.
import { LocalRoom } from '../network/localRoom.ts';
import { botPlayOf } from '../network/publicBots.ts';
import type { Difficulty } from '../heldmap/heldMap.ts';
import type { RoomLink } from '../network/roomConnection.ts';
import { RoomThread } from '../network/roomThread.ts';
import { TIERS } from './activityWords.ts';
import type { Heard } from './footPlace.ts';
import { atHour, WORLD_CLOCK, worldSeconds } from '../sky/worldClock.ts';
import { askedHour, askedMinute, askedPublic, minuteShift } from './publicLaw.ts';
import { roomSeas } from './rooms.ts';
import { type NodeInfo, landedOn } from './worldData.ts';

/** `node`'s room alone from its file's `text`, joined before entrance `entrance`'s door if given, at the difficulty
 *  the voyage's `seas` stand it at (`roomSeas`): in the rooms' worker, its word on the player's gear going to
 *  `heard.gear`. Under `npm run dev`, `&public=fissure|raid` sets its
 *  clock so that event starts at once, `&minute=<Unix minute>` stands its clock (and the page's) at that minute,
 *  `&hour=<0 to 24>` holds its world time (and the page's) still at that hour of the day, and
 *  `&speed=`, `&bots=` and `&heroic=0` play it through (`botPlayOf`); a room so asked for runs in the game's own
 *  thread, where a picture script reaches its play. */
export async function openNodeAlone(
  module: WebAssembly.Module,
  node: Pick<NodeInfo, 'id' | 'kind' | 'landings' | 'landedAt'>,
  text: string,
  heard: Heard,
  entrance?: number,
  seas: Difficulty = 'normal',
): Promise<RoomLink> {
  // Stood at the landing zone chosen on the zone's map, as the servers stand a player who asked for one.
  const local = {
    gear: heard.gear,
    entrance,
    at: landedOn(node),
    seas: Math.max(0, TIERS.indexOf(roomSeas(node, seas))),
  };
  const wanted = import.meta.env.DEV ? askedPublic(location.search) : null;
  const play = import.meta.env.DEV ? botPlayOf(location.search) : null;
  const asked = import.meta.env.DEV ? askedMinute(location.search) : null;
  const hour = import.meta.env.DEV ? askedHour(location.search) : null;
  if (!wanted && !play && asked === null && hour === null)
    return RoomThread.openNode(module, text, heard.snapshot, heard.asks, local);
  const now = Math.floor(Date.now() / 60_000);
  const heldAt = hour === null ? null : atHour(Date.now(), hour);
  const from = asked ?? (heldAt === null ? now : Math.floor(heldAt / 60_000));
  // The page's own clock, which no room played alone sets, is told the asked minute too, so its sky shows that hour.
  if (asked !== null) WORLD_CLOCK.heard(worldSeconds(asked * 60_000));
  const shift = from - now + (wanted ? (minuteShift(node.id, wanted, from) ?? 0) : 0);
  // Held at the hour asked (or, with `&public=`, at its event's start that far on), the room's clock and the page's
  // alike, so pictures taken minutes apart share one light.
  const held = heldAt === null ? null : heldAt + (shift - (from - now)) * 60_000;
  if (held !== null) WORLD_CLOCK.hold(worldSeconds(held));
  return LocalRoom.openNode(module, text, heard.snapshot, heard.asks, { ...local, minuteShift: shift, play, held });
}
