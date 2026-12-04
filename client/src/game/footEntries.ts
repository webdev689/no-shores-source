// The ways onto foot that join a run's own room: a dungeon's, from its node's entrance, and a Breach's, from its gate.
// Each stands the page's movement and fight on the place's own ground as its room stands its bodies, then joins it.
import { loadRunModules, loadSealModule } from '../city/modules.ts';
import type { Difficulty } from '../heldmap/heldMap.ts';
import { breachAsk, runAsk } from '../../../server/roomNames.ts';
import { RoomConnection, type Snapshot } from '../network/roomConnection.ts';
import { doorKeeper } from './widowsWalk.ts';
import { RoomThread } from '../network/roomThread.ts';
import { roomNow } from '../sky/worldClock.ts';
import { blocksGround, runPlace, socketBearing, spaceSocket, standingBlocks } from './breachPlan.ts';
import type { InBreach } from './breachView.ts';
import { type DungeonAsk, type DungeonLayout, seenBlocks } from './dungeonLayout.ts';
import { Foot, type FootContext } from './foot.ts';
import { stand } from './footPlace.ts';
import { nodeText, standOn } from './footGround.ts';
import { openNodeAlone } from './footNode.ts';
import { type AtEntrance, type InLandRun, closedIfThrown, nodeAddress, outpostJoined } from './footPlace.ts';
import { isCitySocial, windowRect } from './nodes.ts';
import { gateArrival } from './breachTrips.ts';
import { rulesOf } from './footRoom.ts';
import { dungeonPlace, openAlone, standInDungeon, standInPassage } from './footTrips.ts';
import { type NodeInfo, landedOn } from './worldData.ts';

/** Takes the player into the dungeon `into` names (its number among the entrances of the place `outside`, whose node
 *  file's text a room alone opens it from, the ask it is laid by and its room's name), at its way in, and joins its
 *  room: online the server's, alone one in the rooms' worker; or into a passage zone under ground, on its own ground
 *  and through its own link (`passage`). */
export async function enterDungeon(
  context: FootContext,
  outside: { readonly node: NodeInfo; readonly text: string },
  into: { readonly number: number; readonly ask: DungeonAsk; readonly room: string },
  layout: DungeonLayout,
  seas: Difficulty = 'normal',
  passage?: Parameters<typeof standInPassage>[2],
): Promise<Foot> {
  const rules = await rulesOf(context);
  const module = await context.roomModule;
  if (passage) standInPassage(context.movement, rules.combat, passage);
  else standInDungeon(context.movement, rules.combat, into.ask);
  stand(context, layout.arrival.x, layout.arrival.y, layout.arrival.bearing, false);
  const address = context.rooms?.(into.room);
  const dungeon = { patrol: outside.node, ...into, layout, passage: !!passage };
  return Foot.start(context, dungeonPlace(outside.node, layout), rules, async (heard, session) => ({
    link: passage
      ? await passage.link(heard, session)
      : address
        ? await RoomConnection.open(address, heard.snapshot, heard.gear, session)
        : await openAlone(module, outside.text, into, heard, seas),
    boxes: passage?.blocks ?? seenBlocks(layout),
    text: outside.text,
    dungeon,
    seas,
  }));
}

/** Takes the player into a Breach's run, at the Descent's arrival, and joins its room: the server's alone, which lets
 *  in only a company whose gate has opened. The page's movement and fight, and the run's own ground, stand on its
 *  blocks over the dark as each snapshot says its seals and its slabs stand. */
export async function enterBreachRun(context: FootContext, into: InBreach): Promise<Foot> {
  const { rooms, movement } = context;
  // Played alone only on a development page, for its pictures (`&run=`): a player's Breach is online.
  if (!rooms && !import.meta.env.DEV) throw new Error('a Breach is played online');
  // Its spaces' meshes come before the veil lifts on it; they are let go once the player is out (`gameFrame.ts`).
  const [rules] = await Promise.all([rulesOf(context), loadRunModules(), loadSealModule()]);
  const { blocks, keep } = standingBlocks(into.plan, (seals, tick) => {
    movement.setCourse(blocks);
    rules.combat.setBreach(seals, tick);
  });
  movement.setCourse(blocks);
  movement.setGround(null);
  // Open ground forgets the run's last seals and slabs, so the rules make its course anew.
  rules.combat.setGround(null);
  rules.combat.setBreach(0, 0);
  const [x, y, z] = spaceSocket(into.plan, 'descent', 'arrival') ?? [0, 0, 0];
  const descent = into.plan.spaces.find((space) => space.key === 'descent');
  stand(context, x, y, socketBearing('breach-descent', 'arrival', descent?.turn ?? 0), false);
  // The movement rules stand a body on open ground at 0 m: the run's arrival stands high over the dark.
  const { walker } = context;
  const body = { ...walker.player.body, z };
  walker.player = { ...walker.player, body, previous: body };
  return Foot.start(context, runPlace(into), rules, async (heard, session) => {
    const hear = (snapshot: Snapshot) => {
      heard.snapshot(snapshot);
      keep(snapshot.breach?.seals ?? 0, Number(snapshot.tick));
    };
    const ask = rooms ? null : breachAsk(into.run, Math.floor(roomNow() / 60_000));
    const link = rooms
      ? await RoomConnection.open(rooms(into.run), hear, heard.gear, session)
      : await RoomThread.openBreach(await context.roomModule, ask ?? '', hear, heard.gear);
    return { link, boxes: blocks, text: '', dungeon: null, seas: 'normal', run: into, groundAt: blocksGround(blocks) };
  });
}

/** Takes the player into a story mission's run laid on land (`InLandRun`): onto its node's ground at its first spawn,
 *  facing its first place, in the run's room: online the server's by its name, alone one opened from the node's file
 *  in the rooms' worker, as the server opens it (`runAsk`). */
export async function enterLandRun(context: FootContext, into: InLandRun): Promise<Foot> {
  const { land } = into;
  const rules = await rulesOf(context);
  const module = await context.roomModule;
  const rect = windowRect(land.ring);
  const { boxes, ground } = await standOn(context, rules.combat, rect, land.breakables);
  const [x, y] = land.spawns[0] ?? land.centre;
  const [toX, toY] = land.places?.[0]?.at ?? [x, y - 1];
  stand(context, x, y, Math.atan2(toX - x, -(toY - y)), false);
  return Foot.start(context, land, rules, async (heard, session) => {
    const text = nodeText(land, rect, ground, boxes);
    const link = context.rooms
      ? await RoomConnection.open(context.rooms(into.room), heard.snapshot, heard.gear, session)
      : await RoomThread.openRun(
          module,
          runAsk(into.room, Math.floor(roomNow() / 60_000)) ?? '',
          text,
          heard.snapshot,
          heard.gear,
        );
    return { link, boxes, text, dungeon: null, seas: 'normal', landRun: into };
  });
}

/** Lands the player in a node at its first spawn, facing `facing`, or before the door of the entrance `arriving`
 *  names, keeping how they hold the camera, and joins its room: online the server's at the voyage's `seas`, signed
 *  in with the session's token; alone one in the rooms' worker that may stand the foes asked for. At an outpost
 *  site the room is the outpost's of `guild`, a companion's (null the wild site), else the player's own guild's. */
export async function enterNode(
  context: FootContext,
  node: NodeInfo,
  facing: number,
  seas: Difficulty = 'normal',
  asked?: AtEntrance | 'relog',
  guild?: string | null,
): Promise<Foot> {
  const rules = await rulesOf(context);
  const module = await context.roomModule;
  let rect = windowRect(node.ring);
  let { boxes, ground } = await standOn(context, rules.combat, rect, node.breakables);
  const arriving = asked === 'relog' ? undefined : asked;
  // Launched for a Breach's run, the player stands at its gate, where the zone's room stands them.
  const placed = arriving?.breach === undefined ? arriving : await gateArrival(context.land, node, arriving.breach);
  const [x, y] = placed ? [placed.x, placed.y] : (landedOn(node) ?? node.spawns[0] ?? node.centre);
  stand(context, x, y, placed?.facing ?? facing, isCitySocial(node));
  const outpost = await outpostJoined(node, guild);
  const address = nodeAddress(context, node, seas, asked, outpost?.guild ?? null);
  return Foot.start(context, node, rules, async (said, session) => {
    // Widow's Walk's door at Grey Point Light opens and shuts in the prediction as the room's snapshots say.
    let door: ReturnType<typeof doorKeeper> | null = null;
    const heard = {
      ...said,
      snapshot: (snapshot: Snapshot) => {
        said.snapshot(snapshot);
        door?.keep(snapshot.public?.marks ?? []);
      },
    };
    const connection = address ? await RoomConnection.open(address, heard.snapshot, heard.gear, session) : null;
    // The room names the rect its window was cut to; a room baked from older edits is stood on as it stands.
    const bounds = connection?.node?.bounds;
    const work = async () => {
      if (bounds && bounds.some((value, index) => Math.abs(value - (rect[index] ?? 0)) > 0.5)) {
        rect = [bounds[0] ?? 0, bounds[1] ?? 0, bounds[2] ?? 0, bounds[3] ?? 0];
        ({ boxes, ground } = await standOn(context, rules.combat, rect, node.breakables));
      }
      const text = nodeText(node, rect, ground, boxes, await context.land.grounds(node.id));
      // The door changes these blocks in place; the zone's course (`SpireCourse`) lays them again, with any
      // Fissure's spires, the frame after: one place builds the course.
      door = doorKeeper(boxes);
      const link = connection ?? (await openNodeAlone(module, node, text, heard, arriving?.number, seas));
      return { link, boxes: door.blocks, text, dungeon: null, seas, outpost, launchedFor: arriving?.breach };
    };
    return connection ? closedIfThrown(connection, work) : work();
  });
}
