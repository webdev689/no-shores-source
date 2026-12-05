// A node's room for playing alone, opened from the node's file as the bake writes it for the server's.
import { LocalRoom } from '../network/localRoom.ts';
import type { Difficulty } from '../heldmap/heldMap.ts';
import type { RoomLink } from '../network/roomConnection.ts';
import { RoomThread } from '../network/roomThread.ts';
import { TIERS } from './activityWords.ts';
import type { Heard } from './footPlace.ts';
import { atHour, WORLD_CLOCK, worldSeconds } from '../sky/worldClock.ts';
import { roomSeas } from './rooms.ts';
import { type NodeInfo, landedOn } from './worldData.ts';

/** `node`'s room alone from its file's `text`, joined before entrance `entrance`'s door if given, at the difficulty
 *  the voyage's `seas` stand it at (`roomSeas`): in the rooms' worker, its word on the player's gear going to
 *  `heard.gear`. Under `npm run dev`, `&minute=<Unix minute>` stands its clock (and the page's) at that minute, and
 *  `&hour=<0 to 24>` holds its world time (and the page's) still at that hour of the day; a room so asked for runs in
 *  the game's own thread, where a picture script reaches its play. */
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
  const asked = import.meta.env.DEV ? askedMinute(location.search) : null;
  const hour = import.meta.env.DEV ? askedHour(location.search) : null;
  if (asked === null && hour === null) return RoomThread.openNode(module, text, heard.snapshot, heard.asks, local);
  const now = Math.floor(Date.now() / 60_000);
  const heldAt = hour === null ? null : atHour(Date.now(), hour);
  const from = asked ?? (heldAt === null ? now : Math.floor(heldAt / 60_000));
  // The page's own clock, which no room played alone sets, is told the asked minute too, so its sky shows that hour.
  if (asked !== null) WORLD_CLOCK.heard(worldSeconds(asked * 60_000));
  // Held at the hour asked, the room's clock and the page's alike, so pictures taken minutes apart share one light.
  if (heldAt !== null) WORLD_CLOCK.hold(worldSeconds(heldAt));
  const shift = { minuteShift: from - now, held: heldAt };
  return LocalRoom.openNode(module, text, heard.snapshot, heard.asks, { ...local, ...shift });
}

/** The Unix minute the dev address asks a room played alone to stand its clock at (`&minute=`), if any, so a picture
 *  holds the world's hour where it wants it. */
export function askedMinute(search: string): number | null {
  const asked = Number(new URLSearchParams(search).get('minute') ?? Number.NaN);
  return Number.isInteger(asked) && asked > 0 ? asked : null;
}

/** The hour of the world's day, 0 to under 24, the dev address asks the world held still at (`&hour=`), if any: the
 *  room's clock and the page's both stand there, so pictures taken minutes apart share one light. */
export function askedHour(search: string): number | null {
  const asked = new URLSearchParams(search).get('hour');
  const hour = asked === null || asked.trim() === '' ? Number.NaN : Number(asked);
  return hour >= 0 && hour < 24 ? hour : null;
}
