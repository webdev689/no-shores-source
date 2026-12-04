/**
 * Where a kept character may arrive in a hub town's forest, judged by the trip its kept body holds (`gear::trek`),
 * never by its page: into a block of its trip's hub town and week while that week is the clock's, from its hub town's
 * room into the first block, from the block before or after by the way it took, or back into the block it left when
 * that way failed; into the dungeon behind a block's door from that block, the trip gone in by it, and back out into
 * the block; and home to its hub town's room out of the block it went home from. Any other way is refused.
 */

import { forestRoom, nodeRoom } from './roomNames.ts';

/** What a kept character's arrivals are judged by: its body as the keeper holds it (never what a page says), and the
 *  week it is now. */
export interface KeptBody {
  readonly body: string | null;
  readonly week: number;
}

/** A trip as the kept body holds it: its hub town, week, the depth of the block it is in (0 once it goes home), the
 *  depth it came from (0 the hub town) and whether it has gone into the block's dungeon. */
interface Trip {
  readonly hub: string;
  readonly week: number;
  readonly depth: number;
  readonly from: number;
  readonly dungeon: boolean;
}

/** The trip a kept body holds; null for none, or a body that does not read. */
export function tripOf(body: string | null): Trip | null {
  try {
    const trek = (JSON.parse(body ?? 'null') as { trek?: Record<string, unknown> | null } | null)?.trek;
    if (!trek || typeof trek.hub !== 'string' || typeof trek.week !== 'number') return null;
    const [depth, from] = [trek.depth ?? 0, trek.from ?? 0];
    if (typeof depth !== 'number' || typeof from !== 'number') return null;
    return { hub: trek.hub, week: trek.week, depth, from, dungeon: trek.dungeon === true };
  } catch {
    return null;
  }
}

/** Whether `room` is the hub town `hub`'s own room: its node's, not a dungeon's, a run's or a guild's. */
function isHub(room: string | null, hub: string): boolean {
  const node = room?.startsWith('node-') ? nodeRoom(room.slice('node-'.length)) : null;
  return node?.id === hub && node.dungeon === null && node.run === null && node.guild === null && node.seas === 0;
}

/** Whether a kept character with the body `body` may come into the block's room `room` from `from` in the clock's
 *  `week`. */
export function intoForest(room: string, from: string | null, body: string | null, week: number): boolean {
  const [to, was, trip] = [forestRoom(room), forestRoom(from), tripOf(body)];
  if (!to || !trip || trip.hub !== to.hub || trip.week !== to.week || to.week !== week) return false;
  const sameForest = was !== null && was.hub === to.hub && was.week === to.week;
  // Into a block's dungeon from that block, by its door, or out of it into that block.
  const sameBlock = sameForest && was.depth === to.depth && trip.depth === to.depth;
  if (to.dungeon || was?.dungeon) return sameBlock && (!to.dungeon || trip.dungeon);
  // Its own block again, or another copy of it as a full one sends it on, or back into it from a way that failed.
  if (sameForest && was.depth === to.depth) return trip.depth === to.depth || trip.from === to.depth;
  if (trip.depth !== to.depth) return false;
  if (sameForest) return was.depth === trip.from && Math.abs(was.depth - to.depth) === 1;
  return to.depth === 1 && trip.from === 0 && isHub(from, to.hub);
}

/** Whether a kept character with the body `body` comes home to the node's room `room` out of the block's room `from`,
 *  as its trip went home by that block's way in, whatever week it is now. */
export function homeFromForest(room: string, from: string | null, body: string | null): boolean {
  const [was, trip] = [forestRoom(from), tripOf(body)];
  if (!was || !trip || trip.depth !== 0 || trip.hub !== was.hub || trip.week !== was.week) return false;
  return trip.from === was.depth && isHub(room, was.hub);
}
