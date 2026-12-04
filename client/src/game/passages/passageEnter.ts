// Into a passage zone's room on foot, the server's by its name or, playing alone, the same room in the rooms' worker
// opened from its ask (`open_passage`): under ground the zone's layout is a dungeon's, above ground its hollow is stood
// on as a sea island's beach is; either way the body is predicted on the zone's own ground from the same ask
// (`setPassage`), as its room stands bodies on it.
import { passageAsk } from '../../network/passageRoomDoor.ts';
import type { GearState } from '../../network/gearMessages.ts';
import type { Snapshot } from '../../network/roomConnection.ts';
import { RoomThread } from '../../network/roomThread.ts';
import type { Block } from '../../rules/movementRules.ts';
import type { PassagePlan } from '../../rules/passageRules.ts';
import { seenBlocks } from '../dungeonLayout.ts';
import { Foot } from '../foot.ts';
import { enterDungeon } from '../footEntries.ts';
import { rulesOf } from '../footRoom.ts';
import type { FootContext } from '../footPlace.ts';
import type { NodeInfo } from '../worldData.ts';
import { PASSAGE_COPIES, PASSAGE_FULL, passageRoom } from '../rooms.ts';
import { zonePlace } from './passageReach.ts';
import { zoneLayout } from './passageZone.ts';
import { type Copies, grounded, joinCopies, joiner, opener, solidBlocks } from '../explore/roomJoin.ts';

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

/** A hollow's boxes for the foot (the camera, the crosshair, the shots' marks): its dressing's blocks and its pieces'
 *  solids, as a sea island's are its modules' blocks. Its ground stands under its walls everywhere, so they reach down
 *  past it. None under ground. */
export const hollowBoxes = (plan: PassagePlan): Block[] =>
  plan.ground.kind === 'open' ? solidBlocks([...plan.ground.blocks, ...plan.solids], -100) : [];

/** A passage zone's rooms: the kept character's dive is in this very zone. */
const PASSAGES: Copies = {
  most: PASSAGE_COPIES,
  full: PASSAGE_FULL,
  kept: (name, { dive }) => {
    const named = passageRoom(name);
    return !!dive && dive.island === named?.island && dive.week === named.week && dive.zone === named.zone;
  },
};

/** Stands the player in the zone `entry` names, joining its room. */
export async function enterZone(context: FootContext, entry: ZoneEntry): Promise<Foot> {
  const { plan, island, week, room, company, minute } = entry;
  const place = zonePlace(plan, entry.patrol, room);
  const ask = passageAsk(island, week, plan.zone.number, company, minute);
  const alone = async (snapshot: (seen: Snapshot) => void, gear?: (sent: GearState) => void) =>
    RoomThread.openPassage(await context.roomModule, ask, snapshot, gear);
  const linked = (snapshot: (seen: Snapshot) => void, gear: (sent: GearState) => void) =>
    context.rooms
      ? joinCopies(room, joiner(opener(context, snapshot, gear), PASSAGES), PASSAGES)
      : alone(snapshot, gear);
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
