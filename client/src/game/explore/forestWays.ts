// Explore's forest's ways as the page offers them: at a hub town's ride's end the way into its forest, and in a block
// its way on and its way in, each within the reach the room takes it from (crates/room `forest_room.rs`); where a
// block stands the player; the room's answer to an ask of them, heard on the trip in the gear; and the words its
// prompts and its veil say.
import type { TrekState } from '../../network/forestMessages.ts';
import type { ForestDoor, ForestTract } from '../../rules/forestRules.ts';
import type { NodeInfo } from '../worldData.ts';

type Point = readonly [number, number];

/** How near a block's way a player stands to take it, and the ride's end to set out from it, metres, as the room
 *  takes them (`WAY_REACH_M`, `RIDE_REACH_M`); and how far inside its way on one come back from the next block
 *  stands (`INSIDE_WAY_M`). */
export const WAY_REACH_M = 6;
export const RIDE_REACH_M = 15;
const INSIDE_WAY_M = 8;
/** How long E is held at a block's way in to go home by it, not back, seconds. */
export const HOME_HOLD_S = 1.2;

/** The words a block's room refuses with once its week has turned, and a way of it offers then. */
export const TURNED = 'The forest has changed';

/** The ask a block's room is opened by, as room-wasm's `open_forest` and the server's host read it. */
export function blockAsk(hub: string, week: number, depth: number, minute: number): string {
  return JSON.stringify({ hub, week, depth, route: 'public', minute });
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
 *  (`home`, its name) held; from the first block only home. Once its week has turned only home is open. */
export function wayOffer(
  way: 'on' | 'in',
  depth: number,
  back: string | null,
  home: string,
  turned: boolean,
): WayOffer {
  if (way === 'on') return turned ? { words: TURNED, press: null } : { words: 'Go on', press: 'on' };
  if (depth > 1 && back !== null && !turned)
    return { words: `Back to ${back}`, under: `Hold to go home to ${home}`, press: 'back', hold: 'home' };
  return { words: `Home to ${home}`, press: 'home' };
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

/** A block as the foot stands in it, the room `room` of the hub town `hub`'s forest: at its arrival facing as it
 *  does, or, come back from the next block, just inside its way on facing in, as the room stands the player. */
export function blockPlace(
  tract: ForestTract,
  room: string,
  hub: Pick<NodeInfo, 'continent'>,
  cameBack: boolean,
): { readonly node: NodeInfo; readonly facing: number } {
  const { arrive, facing, wayOn } = tract.sites;
  const stand = cameBack ? inside(wayOn) : arrive;
  const node: NodeInfo = {
    ...{ id: room, kind: 'patrol', name: tract.stop.name, continent: hub.continent },
    ...{ ring: tract.ring, spawns: [stand], centre: stand },
  };
  return { node, facing: cameBack ? wayOn.facing : facing };
}

/** The forest's refusals, as the room numbers its answers (crates/gear `Refusal`, plus one): fallen, and NoTrek to
 *  ForestChanged. */
const FALLEN = 184;
const REFUSED = { first: 188, last: 191 } as const;

const where = (trek: TrekState | null | undefined) =>
  trek ? `${trek.hub} ${trek.week} ${trek.depth} ${trek.from}` : 'none';

/** What the room has said of an ask of the forest sent when it had answered `asked.answered` asks, the trip then
 *  `asked.trek`: yes once the trip has moved (set out, on, back or home), whatever other asks it answered meanwhile;
 *  a refusal of the forest's own; unanswered once `late`; else nothing yet. */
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
