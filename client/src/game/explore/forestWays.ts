// Explore's forest's ways as the page offers them: at a hub town's ride's end the way into its forest, and in a block
// its way on (shut while the Grey Tithe's waves stand), its way in and its dungeon's door, each within the reach the
// room takes it from (crates/room `forest_room.rs`); where a block stands the player; the room's answer to an ask of
// them, heard on the trip in the gear; and the words its prompts and its veil say.
import type { TrekState } from '../../network/forestMessages.ts';
import type { GearState } from '../../network/gearMessages.ts';
import type { Foot } from '../foot.ts';
import type { ForestDoor, ForestDungeonDoor, ForestTract } from '../../rules/forestRules.ts';
import type { NodeInfo } from '../worldData.ts';
import { inSentence } from '../../inSentence.ts';

/** The player's gear as their room last said it, online or alone: a trip is played alone too. */
export function gearOf(foot: Foot | null): GearState | null {
  return foot ? (foot.held.gear ?? foot.held.alone) : null;
}

/** Said of an ask made while the last still awaits its answer, which it is not sent beside. */
export const AWAITING = 'Still waiting on an answer.';

type Point = readonly [number, number];

/** How near a block's way a player stands to take it, and the ride's end to set out from it, metres, as the room
 *  takes them (`WAY_REACH_M`, `RIDE_REACH_M`); and how far inside its way on one come back from the next block
 *  stands (`INSIDE_WAY_M`). */
export const WAY_REACH_M = 6;
export const RIDE_REACH_M = 15;
export const INSIDE_WAY_M = 8;
/** How long E is held at a block's way in to go home by it, not back, seconds. */
export const HOME_HOLD_S = 1.2;

/** The words a block's room refuses with once its week has turned, and a way of it offers then. */
export const TURNED = 'The forest has changed';
/** The words a barren block's way on offers while the Grey Tithe's waves stand (`forest_waves.rs`). */
export const SHUT = 'The way on stays closed until the last wave is down';
/** How far before a dungeon's door one come out of it stands, metres, as the room stands them (`BEFORE_DOOR_M`). */
export const BEFORE_DOOR_M = 1.5;

/** The ask a block's room is opened by, as room-wasm's `open_forest` and the server's host read it. */
export function blockAsk(hub: string, week: number, depth: number, minute: number): string {
  return JSON.stringify({ hub, week, depth, minute });
}

/** The veil's words going into a block: its name and its depth. */
export const veilWords = (name: string, depth: number): string => `${name} · Depth ${depth}`;

const within = ([x, y]: Point, [atX, atY]: Point, reach: number) => Math.hypot(atX - x, atY - y) <= reach;

/** Whether (x, y) is within reach of the ride's end `ride`. */
export const atRide = (ride: Point, x: number, y: number): boolean => within([x, y], ride, RIDE_REACH_M);

/** The block's way (x, y) stands at: its way on or its way in; none away from both. */
export function wayAt(sites: ForestTract['sites'], x: number, y: number): 'on' | 'in' | null {
  if (within([x, y], sites.wayOn.at, WAY_REACH_M)) return 'on';
  return within([x, y], sites.wayIn.at, WAY_REACH_M) ? 'in' : null;
}

/** Whether (x, y) is within reach of a block's dungeon's door. */
export const atDoor = (door: ForestDungeonDoor, x: number, y: number): boolean => within([x, y], door.at, WAY_REACH_M);

/** Where to an ask of a block's way goes. */
export type Going = 'on' | 'back' | 'home';

/** What a block's way offers: its words (under them, what holding E does instead), where a press goes, and where a
 *  hold goes; a way that goes nowhere offers its words alone. */
export interface WayOffer {
  readonly words: string;
  readonly under?: string;
  readonly press: Going | null;
  readonly hold?: Going;
}

/** The way `way` of the block at `depth`: on, or back to the block before (`back`, its name), home to the hub town
 *  (`home`, its name) held; from the first block only home. Once its week has turned only home is open; while its
 *  waves stand (`shut`) its way on is closed, and back and home are not. */
export function wayOffer(
  way: 'on' | 'in',
  depth: number,
  back: string | null,
  home: string,
  { turned, shut }: { readonly turned: boolean; readonly shut: boolean },
): WayOffer {
  if (way === 'on' && turned) return { words: TURNED, press: null };
  if (way === 'on') return shut ? { words: SHUT, press: null } : { words: 'Go on', press: 'on' };
  if (depth > 1 && back !== null && !turned)
    return {
      words: `Back to ${inSentence(back)}`,
      under: `Hold to go home to ${inSentence(home)}`,
      press: 'back',
      hold: 'home',
    };
  return { words: `Home to ${inSentence(home)}`, press: 'home' };
}

/** Where E held at a way in from a press has gone after `heldS` seconds, `held` whether it is held still: home once
 *  held long enough, back once let go of before; none while it is held still. */
export function heldTo(heldS: number, held: boolean): Going | null {
  if (heldS >= HOME_HOLD_S) return 'home';
  return held ? null : 'back';
}

/** Just inside a way, facing in, metres along its facing, as the room stands one come back by it. */
const inside = (door: ForestDoor): Point => [
  door.at[0] + Math.sin(door.facing) * INSIDE_WAY_M,
  door.at[1] - Math.cos(door.facing) * INSIDE_WAY_M,
];

/** Before a dungeon's door, facing out, as the room stands one come out of it. */
const beforeDoor = (door: ForestDoor): Point => [
  door.at[0] + Math.sin(door.facing) * BEFORE_DOOR_M,
  door.at[1] - Math.cos(door.facing) * BEFORE_DOOR_M,
];

/** A block as the foot stands in it, the room `room` of the hub town `hub`'s forest: at its arrival facing as it
 *  does, come back from the next block just inside its way on facing in, or come out of its dungeon before its door
 *  facing out, as the room stands the player. */
export function blockPlace(
  tract: ForestTract,
  room: string,
  hub: Pick<NodeInfo, 'continent'>,
  came: 'in' | 'back' | 'dungeon',
): { readonly node: NodeInfo; readonly facing: number } {
  const { arrive, facing, wayOn } = tract.sites;
  const door = came === 'dungeon' ? tract.door : null;
  const back = came === 'back' ? wayOn : null;
  const stand = door ? beforeDoor(door) : back ? inside(back) : arrive;
  const node: NodeInfo = {
    ...{ id: room, kind: 'patrol', name: tract.stop.name, continent: hub.continent },
    ...{ ring: tract.ring, spawns: [stand], centre: stand },
  };
  return { node, facing: (door ?? back)?.facing ?? facing };
}

/** How the room stands one joining the block at `depth` on the trip `trek`: back into the block a way that failed
 *  left, the trip is swapped back (`trek_step_back`); then out of its dungeon before its door, come back from the next
 *  block inside its way on, else at its arrival (`forest_arrived`). */
export function cameInto(trek: TrekState | null | undefined, depth: number): 'in' | 'back' | 'dungeon' {
  if (!trek) return 'in';
  if (trek.dungeon && trek.depth === depth) return 'dungeon';
  const [now, from] = trek.from === depth && trek.depth !== depth ? [depth, trek.depth] : [trek.depth, trek.from];
  return now > 0 && from > now ? 'back' : 'in';
}

/** The forest's refusals, as the room numbers its answers (crates/gear `Refusal`, plus one): fallen, and NoTrek to
 *  WavesStanding. */
export const FALLEN = 184;
export const REFUSED = { first: 188, last: 192 } as const;

const where = (trek: TrekState | null | undefined) =>
  trek ? `${trek.hub} ${trek.week} ${trek.depth} ${trek.from} ${trek.dungeon === true}` : 'none';

/** What the room has said of an ask of the forest sent when it had answered `asked.answered` asks, the trip then
 *  `asked.trek`: yes once the trip has moved (set out, on, back, home or into a dungeon), whatever other asks it
 *  answered meanwhile; a refusal of the forest's own; unanswered once `late`; else nothing yet. */
export function trekHeard(
  asked: { readonly answered: number; readonly trek: TrekState | null },
  gear: { readonly answered: number; readonly answer: number; readonly trek?: TrekState | null },
  late: boolean,
): 'yes' | { readonly refused: number } | 'unanswered' | null {
  if (where(gear.trek) !== where(asked.trek)) return 'yes';
  const ours = gear.answer === FALLEN || (gear.answer >= REFUSED.first && gear.answer <= REFUSED.last);
  if (gear.answered !== asked.answered && ours) return { refused: gear.answer };
  return late ? 'unanswered' : null;
}

/** Whether the gear heard on joining the room `name` is the kept character's on a trip in that very block. */
export function trekIn(
  named: { readonly hub: string; readonly week: number; readonly depth: number } | null,
  trek: TrekState | null | undefined,
): boolean {
  return !!named && !!trek && trek.hub === named.hub && trek.week === named.week && trek.depth === named.depth;
}
