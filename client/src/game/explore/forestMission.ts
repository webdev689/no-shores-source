// A house's mission out in its town's forest (crates/room `forest_mission.rs`): its one block, laid from its kind and
// seed as its run's room lays it and drawn as a block of the forest is, its places the run's quest places, kept as a
// mission's run laid on land keeps its node's (`InLandRun`), so its boss's and its posts' moments and the compass read
// them as they read a harbour's. Its run's room is joined by its name online, or alone opened in the rooms' worker from
// its ask (`runAsk`), as the server opens it.
import { runAsk } from '../../../../server/roomNames.ts';
import type { GearState } from '../../network/gearMessages.ts';
import type { Snapshot } from '../../network/roomConnection.ts';
import { RoomThread } from '../../network/roomThread.ts';
import type { IsleShown } from '../../islands/islePlan.ts';
import { type ForestDoors, type ForestTract, tractBlocks } from '../../rules/forestRules.ts';
import type { ShoreField } from '../../water/shore.ts';
import { Foot } from '../foot.ts';
import type { FootContext, InLandRun } from '../footPlace.ts';
import { rulesOf } from '../footRoom.ts';
import type { Mission } from '../missions.ts';
import type { NodeInfo } from '../worldData.ts';
import { tractIsle } from './forestIsle.ts';
import { pondField } from './forestPond.ts';
import { blockPlace } from './forestWays.ts';
import { grounded, opener, solidBlocks } from './roomJoin.ts';

/** A forest mission's block stood in: its run, the node it is stood on holding its places; its tract and its ground;
 *  how the islands' layer shows it, and its pond's still water (none without). */
export interface MissionInBlock {
  readonly run: InLandRun;
  readonly tract: ForestTract;
  readonly heights: Float64Array;
  readonly isle: IsleShown;
  readonly still: ShoreField | null;
}

/** The block of `mission`, its run's room `room`, gone into from `zone`'s gate; null for a mission not out in the
 *  forest, or whose block the room module does not lay. */
export function missionBlock(
  doors: ForestDoors,
  mission: Mission,
  room: string,
  zone: NodeInfo,
): MissionInBlock | null {
  const laid = doors.mission(mission.id);
  const heights = laid && doors.missionHeights(mission.id);
  if (!laid || !heights) return null;
  const { node } = blockPlace(laid.tract, room, zone, 'in');
  const land: NodeInfo = { ...node, name: mission.name, places: laid.places };
  const { tract } = laid;
  const still = tract.pond && pondField(tract.pond, heights);
  return { run: { mission: mission.id, land, room, zone }, tract, heights, isle: tractIsle(tract, heights), still };
}

/** Stands the player at the arrival of a forest mission's block, facing along its trail, joining its run's room,
 *  opened alone at `minute`; predicted on the block's own ground, as its room stands bodies on it. */
export async function enterMissionBlock(context: FootContext, block: MissionInBlock, minute: number): Promise<Foot> {
  const { run, tract } = block;
  const gear: { gear: GearState | null } = { gear: null };
  let hear: (snapshot: Snapshot) => void = () => undefined;
  const heard = (snapshot: Snapshot) => hear(snapshot);
  const told = (sent: GearState) => void (gear.gear = sent);
  const link = context.rooms
    ? await opener(context, heard, told)(run.room, () => undefined)
    : await RoomThread.openRun(await context.roomModule, runAsk(run.room, minute) ?? '', '', heard, told);
  const open = (received: (snapshot: Snapshot) => void) => ((hear = received), link);
  // Its ground stands under its modules everywhere, so their blocks reach down past it, as a block's do.
  const boxes = solidBlocks(tractBlocks(tract), -100);
  const place = { boxes, facing: tract.sites.facing, gear, isle: block.isle, landRun: run };
  return grounded(
    link,
    () => Foot.onDeck(context, run.land, Array.from(block.heights), open, place),
    async () => (await rulesOf(context)).combat.setForest(JSON.stringify({ mission: run.mission })),
  );
}
