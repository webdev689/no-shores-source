// What Use does where the player on foot stands, picked afresh each frame: an urgent use first (a Breach's counting
// Lodestone), then a fallen ally to revive, a public event's chest, a find, and last what the place offers (an
// outpost's or a sea island's uses, a station, a node, a trip) or the player's horse.
import type { Fighting } from '../combat/fighting.ts';
import type { GearAsk, GearDrop, GearState } from '../network/gearMessages.ts';
import type { InputFrame } from '../player/input.ts';
import type { Use } from './footGear.ts';
import type { FootContext, Held, Uses } from './footPlace.ts';
import { reviveHere } from './footRevive.ts';
import { type InDungeon, useOnFoot } from './footTrips.ts';
import { findUse } from './finds.ts';
import type { GearHere } from './gearScreen.ts';
import type { OutpostHere } from './guild/outpostHere.ts';
import { countersOf } from './plazaLife.ts';
import type { PublicView } from './publicView.ts';
import type { NodeInfo } from './worldData.ts';

type Point = readonly [number, number, number];

/** The place a player on foot stands in, which offers its uses. */
export interface UsePlace {
  readonly node: NodeInfo;
  readonly held: Held;
  readonly dungeon: InDungeon | null;
  readonly module: WebAssembly.Module;
  readonly outpost: OutpostHere | null;
  readonly uses: Uses | null;
  readonly publicView: PublicView;
  /** The player's own horse's use, where it stands near. */
  readonly horse: Use | null;
  readonly nameOf: (id: number) => string;
  readonly context: Pick<FootContext, 'trips' | 'speak' | 'walker'>;
}

/** The frame's moment a use is picked in. */
export interface UseNow {
  /** Whether E may do anything: not while a menu or the held map is up, nor while the player lies fallen. */
  readonly able: boolean;
  /** The player's body as the walker stands it, and their feet as drawn. */
  readonly body: { readonly x: number; readonly y: number; readonly z: number };
  readonly feet: Point;
  /** Which way the player faces, radians: an outpost's ghost is placed ahead of them. */
  readonly facing: number;
  readonly controls: InputFrame;
  readonly fight: Fighting;
  readonly clock: number;
  readonly gear: GearHere | null;
  readonly gearHeard: GearState | null;
  readonly chests: readonly GearDrop[];
}

/** The use within reach this frame (null where none, or where E may do nothing), and how far a revive under way is
 *  held (null while none is). */
export function useHere(place: UsePlace, now: UseNow): { readonly using: Use | null; readonly revive: number | null } {
  const { able, body, feet, controls, fight, clock, gear } = now;
  const { held, outpost, uses, publicView } = place;
  const { x, y } = body;
  const here = {
    dungeon: place.dungeon,
    portalOpen: held.cache?.open ?? false,
    hollow: held.hollow,
    patrol: place.node,
    entrances: held.entrances,
    module: place.module,
    feet: body.z,
  };
  const placeUse = outpost
    ? outpost.uses(x, y, (asked) => fight.askGear(asked), now.facing, controls.held('use'))
    : (uses?.(x, y, (asked) => fight.askGear(asked), here.feet) ?? null);
  const counters = countersOf(place.node);
  // A fallen ally beside the player first (as Destiny's revive) but a Breach's counting Lodestone; a chest; a find.
  const urgent = publicView.urgent(feet, (asked) => fight.askGear(asked));
  const [own, may] = [[x, y, body.z] as const, publicView.mayRevive];
  const revive = reviveHere(fight, held, own, able && !urgent, controls, place.nameOf, may);
  const find = findUse(own, now.gearHeard, (asked) => fight.askGear(asked));
  const chest = publicView.use(now.chests, feet, (asked) => fight.askGear(asked), clock);
  const first = urgent ?? revive.use ?? chest ?? find;
  const { trips, speak } = place.context;
  // Played alone the room's word on the gear still offers its nodes, asked of the room in the page.
  const alone = held.alone && { gear: held.alone, ask: (asked: GearAsk) => fight.askGear(asked) };
  const look = place.context.walker.player.yaw;
  const afoot = useOnFoot(x, y, placeUse, counters, gear ?? alone, here, trips, speak, look) ?? place.horse;
  return { using: able ? (first ?? afoot) : null, revive: revive.share };
}
