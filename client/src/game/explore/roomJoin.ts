// Into a room of a kind joined copy by copy (a block of a hub town's forest, a passage zone): its first public copy
// with room for the player, or a company's own room; a way on that fails taken back to the room left, or home; and the
// foot stood on the room's ground once it is laid.
import type { GearState } from '../../network/gearMessages.ts';
import { RoomConnection, type RoomLink, type Snapshot } from '../../network/roomConnection.ts';
import type { Block } from '../../rules/movementRules.ts';
import type { IsleBlock } from '../../rules/roomAnswers.ts';
import type { Foot } from '../foot.ts';
import type { FootContext } from '../footPlace.ts';
import { NO_WAY_HERE } from '../rooms.ts';

/** The pieces' solids as a course's blocks, from `bottom` up. */
export const solidBlocks = (solids: readonly IsleBlock[], bottom: number): Block[] =>
  solids.map(([minX, minY, maxX, maxY, top]) => ({ minX, minY, maxX, maxY, top, bottom }));

const SETTLE_MS = 10_000;

/** Rooms of a kind joined copy by copy: how many public copies of one there are, the words a full one refuses with,
 *  and whether the gear heard on joining the room `name` is the kept character's, so the room took the player. */
export interface Copies {
  readonly most: number;
  readonly full: string;
  readonly kept: (name: string, gear: GearState) => boolean;
}

/** A room joined, and whether it turned the player away for being full. */
export type Joining = (name: string) => Promise<{ readonly link: RoomLink; readonly full: boolean }>;

/** The first public copy of `base`'s room (of `rooms`' kind) with room for the player (`--2`, `--3` after the first),
 *  or a company's route's own room (`base` holding its `--run-` already), as the server keeps them; a copy that shuts
 *  on the player for another reason fails with its words. */
export async function joinCopies(base: string, join: Joining, rooms: Copies): Promise<RoomLink> {
  const route = base.includes('--run-');
  for (let copy = 1; copy <= (route ? 1 : rooms.most); copy++) {
    // A copy at its most sockets turns the player away before it welcomes them: full, as one at its most accounts.
    const joined = await join(copy > 1 ? `${base}--${copy}` : base).catch((error: unknown) => {
      if (error instanceof Error && error.message.includes(rooms.full)) return null;
      throw error;
    });
    if (!joined) continue;
    const { link, full } = joined;
    if (!full && !link.shut) return link;
    link.close?.();
    if (!full && link.shut) throw new Error(link.shut);
  }
  throw new Error(rooms.full);
}

const noWayHere = (error: unknown) => error instanceof Error && error.message.includes(NO_WAY_HERE);

/** Joins the zone the dive went on to by `onward`; should it fail (full, the week turned, its ground not laid, or the
 *  dive refused as come by no way leading there, the room left having shut before the move was saved), joins the zone
 *  left by `back`, which takes the dive back as it was there (`step_back`), so a way on that fails stands the player
 *  where they were. Should the zone left refuse it as come by no way there, its move saved meanwhile, the zone gone
 *  on to is joined once more. None once the zone gone on to was joined, else the words of why it was not. */
export async function onwardOrBack(
  onward: () => Promise<void>,
  back: (() => Promise<void>) | null,
): Promise<string | null> {
  let failed: unknown;
  try {
    await onward();
    return null;
  } catch (error) {
    if (!back) throw error;
    failed = error;
  }
  try {
    await back();
    return failed instanceof Error && failed.message ? failed.message : NO_WAY_HERE;
  } catch (error) {
    if (!noWayHere(error)) throw failed;
  }
  await onward();
  return null;
}

/** As `onwardOrBack`, but should the way back fail too (the week turned between the yes and the join, say), home by
 *  `home`, the player told why: a trip that cannot be made again is not offered again. */
export async function onwardBackOrHome(
  onward: () => Promise<void>,
  back: () => Promise<void>,
  home: () => Promise<void>,
): Promise<string | null> {
  try {
    return await onwardOrBack(onward, back);
  } catch (error) {
    await home();
    return error instanceof Error && error.message ? error.message : NO_WAY_HERE;
  }
}

/** Joins a server's room of `rooms`' kind by `open` (its gear told to the second argument too) and waits to hear
 *  whether it takes the player: once it keeps their character, or it shuts, or `SETTLE_MS` pass. */
export function joiner(
  open: (name: string, gear: (sent: GearState) => void) => Promise<RoomLink>,
  rooms: Copies,
): Joining {
  return async (name) => {
    // A room holds a player it has not judged yet and sends its snapshots meanwhile, so only the kept character's
    // gear says the room took them.
    let kept = false;
    const link = await open(name, (sent) => void (kept ||= rooms.kept(name, sent)));
    for (let waited = 0; !kept && link.shut === null && waited < SETTLE_MS; waited += 100)
      await new Promise((done) => setTimeout(done, 100));
    return { link, full: link.shut === rooms.full };
  };
}

/** Opens the server's room by its name, its snapshots to `snapshot` and its gear to `gear` and `heard`. */
export const opener =
  (context: FootContext, snapshot: (seen: Snapshot) => void, gear: (sent: GearState) => void) =>
  async (name: string, heard: (sent: GearState) => void) =>
    RoomConnection.open(
      context.rooms?.(name) ?? name,
      snapshot,
      (sent) => (heard(sent), gear(sent)),
      await context.session(),
    );

/** The foot `make` stands on `link`, once `ground` lays its ground; should either fail, the foot made is left whole
 *  (its room, its listeners, its figures), or with none made, the link is closed. */
export async function grounded<Made extends Pick<Foot, 'leave'>>(
  link: Pick<RoomLink, 'close'>,
  make: () => Promise<Made>,
  ground: () => Promise<boolean>,
): Promise<Made> {
  let foot: Made | null = null;
  try {
    foot = await make();
    if (!(await ground())) throw new Error('the passage’s ground did not load');
    return foot;
  } catch (error) {
    if (foot) foot.leave();
    else link.close?.();
    throw error;
  }
}
