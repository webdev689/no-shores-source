import type { Helm, ShipFloats } from './landRules.ts';

/** A gun's load (crates/naval/src/guns.rs Shot). */
export type ShotName = 'round' | 'grape' | 'chain' | 'heated';
/** The loads in the order a gunner steps through them. */
export const SHOT_CYCLE: readonly ShotName[] = ['round', 'grape', 'chain', 'heated'];
/** A ship's batteries in their order on the wire (crates/naval/src/arms.rs Side): both broadsides, its bow guns and
 *  its stern's fire barrels. */
export const SIDE_NAMES = ['port', 'starboard', 'bow', 'stern'] as const;
export type SideName = (typeof SIDE_NAMES)[number];
export type ShipState = 'afloat' | 'struck' | 'sinking' | 'sunk';
export type CaptainMode = 'cruise' | 'engage' | 'flee' | 'struck' | 'sinking';
export type Point = readonly [number, number, number];

/** The player's look: its bearing off its bow (degrees, to starboard), how far out it meets the water (metres), and
 *  its ray: the aim eye (east, south, up) then the way it looks. A ray that meets the captain lays on it. */
export interface FightLook {
  readonly bearing: number;
  readonly range: number;
  readonly ray?: readonly number[];
}

/** What the player orders for a step (crates/naval/src/fight.rs Orders): their helm, the look they lay, a release,
 *  the brace, a load and a tap for a burst of speed; the climb, release, load and tap act on the first tick alone. */
export interface FightOrders {
  readonly helm: Helm;
  readonly aim: FightLook | null;
  readonly fire: boolean;
  readonly brace: boolean;
  readonly load: ShotName | null;
  readonly boost: boolean;
}

/** A ship's burst of speed (crates/naval/src/boost.rs): the share of its burst still to run, and the share of its
 *  recharge done, 1 once it may burst again. */
export type FightBoost = readonly [burst: number, charged: number];

/** A number for each of a ship's batteries, in `SIDE_NAMES`' order. */
export type Batteries = readonly [port: number, starboard: number, bow: number, stern: number];

/** A ship in the fight: its numbers and pose, its hurts, its guns (each battery's seconds left to load and how far it
 *  has loaded, in `SIDE_NAMES`' order, and the fire barrels it has left), its burst, and its hull (0 the Sloop, 1 the
 *  Schooner, 2 the Brig, 3 the Frigate) where the rules name it. */
export interface FightVessel {
  readonly hull_kind?: number;
  readonly ship: readonly number[];
  readonly pose: readonly number[];
  readonly hull: number;
  readonly max_hull: number;
  readonly sail: number;
  readonly max_sail: number;
  readonly crew: number;
  readonly max_crew: number;
  readonly state: ShipState;
  readonly fires: number;
  readonly guns: {
    readonly left: Batteries;
    readonly progress: Batteries;
    readonly load: ShotName;
    readonly braced: boolean;
    readonly barrels: number;
  };
  readonly boost: FightBoost;
}

/** A captain's ship in a fight: its name, its faction (1 the Grey Tithe) and rank (1 Minor to 5 Boss),
 *  its mode, whether it is hostile to the player (not of their side), its sides run out, and, from the land worker's
 *  fight, what its hurts and its going down do to its pose (metres settled, trim and list in radians). */
export interface FightCaptain extends FightVessel {
  /** Its number in the fight, as its events name it (`ship`): the first captain 1, each other its own after. */
  readonly id: number;
  readonly name: string;
  readonly faction: number;
  readonly rank: number;
  readonly mode: CaptainMode;
  readonly hostile: boolean;
  readonly run_out: readonly SideName[];
  readonly founder?: readonly [number, number, number];
  /** While it goes down: how it will lie once sunk (as `founder`), and in how many seconds. */
  readonly sunk_founder?: readonly [number, number, number];
  readonly sinks_in?: number;
}

/** Why the player's guns will not fire, as the rules refuse them. */
export const REFUSALS = ['no-guns', 'silent', 'braced', 'reloading', 'no-barrels'] as const;
export type RefusalName = (typeof REFUSALS)[number];

/** A ball's gun fired, its strike and its fall in the water say its load (`shot`), which each is drawn by; round where
 *  none is said. */
export type FightEvent =
  | {
      readonly kind: 'muzzle';
      readonly ship: number;
      readonly point: Point;
      readonly launch: Point;
      readonly shot?: ShotName;
    }
  | {
      readonly kind: 'hit';
      readonly ship: number;
      readonly by: number;
      readonly zone: 'hull' | 'holed' | 'rig';
      readonly point: Point;
      readonly shot?: ShotName;
    }
  | { readonly kind: 'splash'; readonly point: Point; readonly shot?: ShotName }
  | { readonly kind: 'land'; readonly point: Point }
  | { readonly kind: 'run-out'; readonly side: SideName }
  /** A fire barrel `ship` dropped, where it lands; one bursting on `ship`, dropped by `by`. */
  | { readonly kind: 'barrel'; readonly ship: number; readonly point: Point }
  | { readonly kind: 'blast'; readonly ship: number; readonly by: number; readonly point: Point }
  | { readonly kind: 'state'; readonly ship: number; readonly state: ShipState }
  | {
      readonly kind: 'refused';
      readonly why: RefusalName;
      readonly side?: SideName;
      readonly left?: number;
    }
  | { readonly kind: 'no-sail' }
  | { readonly kind: 'load'; readonly shot: ShotName }
  | { readonly kind: 'ram'; readonly ship: number; readonly by: number; readonly point: Point; readonly dealt: number }
  | { readonly kind: 'gone'; readonly ship: number; readonly sunk: boolean };

/** Where a gun's unscattered ball stops (crates/naval/src/shots.rs Stop): seconds after it leaves its gun, the
 *  point, whether in the water, and where it first meets it, if it does. */
export interface FightEnd {
  readonly time: number;
  readonly point: Point;
  readonly water: boolean;
  readonly strike: Point | null;
}

/** The battery the look lays: each gun's unscattered launch (its mouth, then its velocity) and where it stops (null:
 *  still aloft), the landing zone's radius (metres), and whether any would strike it. The stern's fire barrels fly
 *  nowhere: each launch is its barrel's mouth, then where it lands on the sea, and its end is that landing. */
export interface FightLay {
  readonly side: SideName;
  readonly launches: readonly (readonly number[])[];
  readonly elevation: number;
  readonly reach: number;
  readonly ends: readonly (FightEnd | null)[];
  readonly radius: number;
  readonly on_target: boolean;
}

/** A lay from its numbers, read on with `next`, as the sea room's view and the fleet room's lay door send it once
 *  they have said one is laid: its side, elevation, reach, zone's radius, 1 if on target, how many guns, then each
 *  gun's launch (six numbers) and where it stops (1, the seconds, the point, 1 in the water, then 1 and a strike's
 *  point or 0 and three of anything; or 0 and nine of anything, still aloft). Throws on a side that is none. */
export function layOfNumbers(next: () => number): FightLay {
  const side = SIDE_NAMES[next()];
  if (side === undefined) throw new Error('a lay’s side is none');
  const [elevation, reach, radius, onTarget] = [next(), next(), next(), next() === 1];
  const guns = Array.from({ length: next() }, () => {
    const launch = Array.from({ length: 6 }, next);
    const [stops, time, x, y, z, water, struck, strikeX, strikeY, strikeZ] = Array.from({ length: 10 }, next);
    const strike: Point | null = struck === 1 ? [strikeX ?? 0, strikeY ?? 0, strikeZ ?? 0] : null;
    const end: FightEnd | null =
      stops === 1 ? { time: time ?? 0, point: [x ?? 0, y ?? 0, z ?? 0], water: water === 1, strike } : null;
    return { launch, end };
  });
  const [launches, ends] = [guns.map((gun) => gun.launch), guns.map((gun) => gun.end)];
  return { side, elevation, reach, radius, on_target: onTarget, launches, ends };
}

/** A ball aloft (crates/naval/src/wire.rs `aloft_numbers`): where it is (world metres), its own radius (not its load's
 *  sweep), its load, how long it has flown (seconds) and its launch (m/s), so each load is drawn as it flies. */
export interface Aloft {
  readonly at: Point;
  readonly radius: number;
  readonly shot: ShotName;
  readonly flown: number;
  readonly launch: Point;
}

/** The fight as the rules answer it (crates/land-wasm/src/fight.rs). Ships are numbered 0 the player, 1 the captain;
 *  at sea, any other captains in the fight follow (from 2). */
export interface FightView {
  readonly clock: number;
  readonly player: FightVessel;
  readonly captain: FightCaptain;
  readonly others?: readonly FightCaptain[];
  readonly balls: readonly Aloft[];
  /** Each fire barrel afloat: its number, then where it floats (east, south, up). */
  readonly barrels?: readonly (readonly [number, number, number, number])[];
  readonly lay: FightLay | null;
  readonly events: readonly FightEvent[];
  /** How it ended: the last captain sunk or gone, or (an ambush) every captain beaten, sunk or struck. */
  readonly over: 'sunk' | 'gone' | 'beaten' | null;
  readonly fingerprint: string;
}

/** A captain a fight begins with, where it is given (crates/land-wasm/src/fight.rs `captains_of`): world metres
 *  east and south, its heading (radians clockwise from north), its faction (1 the Grey Tithe) and rank
 *  (1 Minor to 5 Boss), and its way (m/s) if it comes on under sail. */
export interface CaptainAt {
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly faction: number;
  readonly rank: number;
  readonly way?: number;
}

/** What a fight begins with besides the player's ship: `captains`, each set upon it where given; without, one called
 *  onto the ring, a Grey Tithe captain in its rank's hull (a Major's unless `rank` names one); and the player's
 *  `hull` (0 the Sloop, unless given, to 3 the Frigate). */
export interface FightBegun {
  readonly rank?: number;
  readonly captains?: readonly CaptainAt[];
  readonly hull?: number;
}

/** A fight's begin request. */
export function beginRequest(ship: ShipFloats, seed: number, time: number, begun: FightBegun = {}): string {
  const { rank, captains, hull } = begun;
  return JSON.stringify({
    ship: [...ship],
    seed,
    time,
    ...(rank === undefined ? {} : { rank }),
    ...(captains ? { captains } : {}),
    ...(hull === undefined ? {} : { hull }),
  });
}

/** A fight's step request: its orders, the swell's time, its ticks and the world's time for its wind. */
export function stepRequest(
  orders: FightOrders,
  time: number,
  ticks: number,
  world: number,
  wind?: readonly [number, number],
): string {
  return JSON.stringify({ ...orders, time, ticks, world, wind });
}

/** A fight's answer, or the rules' refusal as an error. */
export function readFight(text: string): FightView {
  const answer = JSON.parse(text) as FightView & { readonly error?: string };
  if (answer.error !== undefined) throw new Error(answer.error);
  return answer;
}
