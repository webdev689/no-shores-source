/**
 * What a room host does for the passages: opens a passage zone's room from its name (`passageAsk`), and lays an
 * island's week's web with the room's own module, which a passage zone's room and its island's patrol zone judge each
 * kept character's arrival by (`arrival.ts`). And for a hub town's forest: opens a block's room from its name
 * (`forestAsk`).
 */

import type { PassageWeb, Passages } from './arrival.ts';
import { weekOf } from '../client/src/game/guild/guildLaw.ts';
import { forestAsk, passageAsk } from './roomNames.ts';
import type { RoomDoor } from './roomDoor.ts';

/** An island's passages' web for a week as the room's module lays it; null for an island with none. */
export function webOf(room: Pick<RoomDoor, 'passageWeb'>, island: string, week: number): PassageWeb | null {
  const text = room.passageWeb(island, week);
  return text === '' ? null : (JSON.parse(text) as PassageWeb);
}

/** What a kept character's passage arrivals are judged by: its body, the week it is at `now` (Unix milliseconds), and
 *  the webs the room's module lays. */
export function passagesOf(room: Pick<RoomDoor, 'passageWeb'>, body: string | null, now = Date.now()): Passages {
  return { body, week: weekOf(now), web: (island, week) => webOf(room, island, week) };
}

/** The room's passage webs, each asked through the host's `guarded`, which starts the room's object over if it
 *  traps: a trapped room lays none. */
export function websOn(
  room: Pick<RoomDoor, 'passageWeb'>,
  guarded: <T>(call: () => T, fallback: T) => T,
): Pick<RoomDoor, 'passageWeb'> {
  return { passageWeb: (island, week) => guarded(() => room.passageWeb(island, week), '') };
}

/** Opens the passage zone's room `name` at Unix minute `minute`: '' when it opened, else why it did not. */
export function openPassageRoom(room: Pick<RoomDoor, 'openPassage'>, name: string, minute: number): string {
  const asked = passageAsk(name, minute);
  if ('why' in asked) return asked.why;
  return room.openPassage(asked.ask) ? '' : 'No such passage.';
}

/** Opens the block of a hub town's forest's room `name`, or its dungeon's run's, at Unix minute `minute`: '' when it
 *  opened, else why not. */
export function openForestRoom(room: Pick<RoomDoor, 'openForest'>, name: string, minute: number): string {
  const asked = forestAsk(name, minute);
  if ('why' in asked) return asked.why;
  return room.openForest(asked.ask) ? '' : 'No such forest.';
}
