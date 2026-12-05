/** What a room host does for a hub town's forest: opens a block's room from its name (`forestAsk`). */

import { forestAsk } from './roomNames.ts';
import type { RoomDoor } from './roomDoor.ts';

/** Opens the block of a hub town's forest's room `name`, or its dungeon's run's, at Unix minute `minute`: '' when it
 *  opened, else why not. */
export function openForestRoom(room: Pick<RoomDoor, 'openForest'>, name: string, minute: number): string {
  const asked = forestAsk(name, minute);
  if ('why' in asked) return asked.why;
  return room.openForest(asked.ask) ? '' : 'No such forest.';
}
