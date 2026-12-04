// Into a passage zone's room on foot, the server's by its name or, playing alone, the same room in the rooms' worker
// opened from its ask (`open_passage`): under ground the zone's layout is a dungeon's, above ground its hollow is stood
// on as a sea island's beach is; either way the body is predicted on the zone's own ground from the same ask
// (`setPassage`), as its room stands bodies on it.
import { passageAsk } from '../../network/passageRoomDoor.ts';
import type { GearState } from '../../network/gearMessages.ts';
import { RoomConnection, type RoomLink, type Snapshot } from '../../network/roomConnection.ts';
import { RoomThread } from '../../network/roomThread.ts';
import type { Block } from '../../rules/movementRules.ts';
import type { PassagePlan } from '../../rules/passageRules.ts';
import type { IsleBlock } from '../../rules/roomAnswers.ts';
import { seenBlocks } from '../dungeonLayout.ts';
import { Foot } from '../foot.ts';
import { enterDungeon } from '../footEntries.ts';
import { rulesOf } from '../footRoom.ts';
import type { FootContext } from '../footPlace.ts';
import type { NodeInfo } from '../worldData.ts';
import { NO_WAY_HERE, PASSAGE_COPIES, PASSAGE_FULL, passageRoom } from '../rooms.ts';
import { zonePlace } from './passageReach.ts';
import { zoneLayout } from './passageZone.ts';

/** The zone gone into: its plan and (above ground) heights, its island and week, the room joined, the patrol zone it
 *  webs out from, whether by a company's route, and the minute it opens at playing alone. */
export interface ZoneEntry {
  readonly plan: PassagePlan;
  readonly heights: Float64Array | null;
  readonly island: string;
  readonly week: number;
  readonly room: string;
  readonly patrol: NodeInfo;
  readonly company: boolean;
  readonly minute: number;
}

/** The pieces' solids as a course's blocks, from `bottom` up. */
export const solidBlocks = (solids: readonly IsleBlock[], bottom: number): Block[] =>
  solids.map(([minX, minY, maxX, maxY, top]) => ({ minX, minY, maxX, maxY, top, bottom }));

/** A hollow's boxes for the foot (the camera, the crosshair, the shots' marks): its dressing's blocks and its pieces'
 *  solids, as a sea island's are its modules' blocks. Its ground stands under its walls everywhere, so they reach down
 *  past it. None under ground. */
export const hollowBoxes = (plan: PassagePlan): Block[] =>
  plan.ground.kind === 'open' ? solidBlocks([...plan.ground.blocks, ...plan.solids], -100) : [];

const SETTLE_MS = 10_000;

/** Rooms of a kind joined copy by copy: how many public copies of one there are, the words a full one refuses with,
 *  and whether the gear heard on joining the room `name` is the kept character's, so the room took the player. */
export interface Copies {
  readonly most: number;
  readonly full: string;
  readonly kept: (name: string, gear: GearState) => boolean;
}

/** A passage zone's rooms: the kept character's dive is in this very zone. */
const PASSAGES: Copies = {
  most: PASSAGE_COPIES,
  full: PASSAGE_FULL,
  kept: (name, { dive }) => {
    const named = passageRoom(name);
    return !!dive && dive.island === named?.island && dive.week === named.week && dive.zone === named.zone;
  },
};

/** A room joined, and whether it turned the player away for being full. */
export type Joining = (name: string) => Promise<{ readonly link: RoomLink; readonly full: boolean }>;

/** The first public copy of `base`'s room with room for the player (`--2`, `--3` after the first), or a company's
 *  route's own room (`base` holding its `--run-` already), as the server keeps them; a copy that shuts on the player
 *  for another reason fails with its words. */
export async function joinPassage(base: string, join: Joining, rooms: Copies = PASSAGES): Promise<RoomLink> {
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

/** Joins a server's room by `open` (its gear told to the second argument too) and waits to hear whether it takes the
 *  player: once it keeps their character, or it shuts, or `SETTLE_MS` pass. */
export function joiner(
  open: (name: string, gear: (sent: GearState) => void) => Promise<RoomLink>,
  rooms: Copies = PASSAGES,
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

/** Stands the player in the zone `entry` names, joining its room. */
export async function enterZone(context: FootContext, entry: ZoneEntry): Promise<Foot> {
  const { plan, island, week, room, company, minute } = entry;
  const place = zonePlace(plan, entry.patrol, room);
  const ask = passageAsk(island, week, plan.zone.number, company, minute);
  const alone = async (snapshot: (seen: Snapshot) => void, gear?: (sent: GearState) => void) =>
    RoomThread.openPassage(await context.roomModule, ask, snapshot, gear);
  const linked = (snapshot: (seen: Snapshot) => void, gear: (sent: GearState) => void) =>
    context.rooms ? joinPassage(room, joiner(opener(context, snapshot, gear))) : alone(snapshot, gear);
  const layout = zoneLayout(plan);
  if (layout) {
    const [x, y] = plan.sites.arrive;
    const arrived = { ...layout, arrival: { ...layout.arrival, x, y, bearing: plan.sites.facing } };
    const blocks = [...seenBlocks(layout), ...solidBlocks(plan.solids, 0)];
    const into = { number: plan.zone.number, ask: { place: room, name: plan.zone.name }, room };
    return enterDungeon(context, { node: place, text: '' }, into, arrived, 'normal', {
      ask,
      blocks,
      link: (heard) => linked(heard.snapshot, heard.gear),
    });
  }
  if (!entry.heights) throw new Error(`${plan.zone.name} is above ground and has no heights`);
  const gear: { gear: GearState | null } = { gear: null };
  let hear: (snapshot: Snapshot) => void = () => undefined;
  const heard = (snapshot: Snapshot) => hear(snapshot);
  const link = await linked(heard, (sent) => (gear.gear = sent));
  const open = (received: (snapshot: Snapshot) => void) => ((hear = received), link);
  const boxes = hollowBoxes(plan);
  const heights = Array.from(entry.heights);
  return grounded(
    link,
    () => Foot.onDeck(context, place, heights, open, { boxes, facing: plan.sites.facing, gear }),
    // The deck's grid stood the step; the fight predicts on the hollow's own ground and blocks, as its room does.
    async () => (await rulesOf(context)).combat.setPassage(ask),
  );
}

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
