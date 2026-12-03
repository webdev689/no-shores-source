// The ships at sea as drawn: each riding the swell the page draws through its inertia and heeling into its turns, as
// the World Editor's Sloop does, its bow slamming into crests and throwing spray, its sails set while it is under way
// and filled by the weather's wind, each in its own hull and its side's colours; and each one's footprint on the
// water, which the sea leaves out along its own hull line and foams along, its wake and bow wave behind it. A
// player's ship, theirs or another's, is drawn in the hull they sail and the dress they keep, as the room says; and
// each derelict the room tells of lies bare and dark among them, adrift on the swell (`seaDerelicts.ts`).
import type { SeenHostile, SeenShip } from '../network/messages.ts';
import type { SeenDerelict, SeenFriendly } from '../network/seaHarbour.ts';
import { SHIP_SPEED } from '../overworld/voyage.ts';
import type { Swell } from '../rules/landRules.ts';
import { type Deck, HULL_DECKS, SLOOP_DECK } from '../ships/deck.ts';
import { derelictOf, measuredHull } from '../ships/derelictHulls.ts';
import { factionSide, type ShipLook } from '../ships/dress.ts';
import { friendlyLook, paintedOf } from '../ships/fleetDress.ts';
import { hullOfCaptain, hullSails, hullWaterline, SLOOP_HULL } from '../ships/hulls.ts';
import { SailRig, windOff } from '../ships/sails.ts';
import { captainAtSea, plainCrew, type ShipCrew } from '../ships/shipCrew.ts';
import type { Waterline } from '../ships/shipMesh.ts';
import type { DrawnShip } from '../ships/shipModels.ts';
import type { ShipPlace } from '../ships/shipView.ts';
import { poseOnSwell, slams, sprayOf, turnHeel } from '../ships/swellPose.ts';
import { HULL_LINES, type HullLines } from '../ships/hullLines.ts';
import { HULLS, type HullMask } from '../water/hullMask.ts';
import { type ShelteredSwell, swellHeight } from '../water/swell.ts';
import type { MarkDrawer } from '../editor/naval.ts';
import { QA_SHIP } from './qaShip.ts';
import { type DerelictLies, derelictLies } from './seaDerelicts.ts';
import { HELM_TURN } from './seaHelm.ts';

/** The way a ship under way shows the water, m/s: its bow wave foams whole. */
const UNDER_WAY = 4;
/** How fast a ship's swing as drawn follows its heading's, a share a second; and the most it is taken to be, radians a
 *  second, so a voyage turning onto its next leg at once heels it as a hard turn of the helm would. */
const SWING = { rate: 3, most: HELM_TURN } as const;
/** Seconds a ship first seen is taken to have sailed as it is: past setting or furling its sails and trimming them. */
const FIRST_SEEN_S = 5;

/** The player's ship, the Sloop, and what draws a fight's balls, arcs and effects. */
export interface SeaHull {
  readonly waterline: Waterline;
  /** The hull a ship is drawn as: its own once its model has come, the Sloop until then. */
  readonly shown: (hull: number) => number;
  /** Makes every hull's model and its shell tags ready; awaited behind the sea's veil. */
  readonly warm?: () => Promise<unknown>;
  /** Each hull's way on a course against the Sloop's, as the room's rules build its class; the Sloop's until known. */
  readonly way?: (hull: number) => number;
  readonly marks: MarkDrawer;
}

/** The sea the ships ride: its swell (the weather's, with its sea state, once the page has it), and how deep it is at
 *  a point (Infinity off the charts). */
export interface SeaWater {
  readonly swell: (ShelteredSwell & { readonly state?: number }) | Swell | undefined;
  depthAt(x: number, y: number): number;
}

/** How light a derelict's weathered timbers are drawn against a ship's paint. */
const DERELICT_SHADE = 0.6;

/** What the sea room last said that the ships' draw reads: the player's own ship, and the derelicts in sight. */
export interface RoomSaid {
  readonly ownShip: SeenShip | null;
  readonly derelicts: readonly SeenDerelict[];
}

/** A moderate sea's state, for a swell that does not say its own. */
const MODERATE_STATE = 0.35;

/** A ship at sea as drawn: its hull, its place, larger than life but in a fight, its sails' rig, and its side. */
export type SeaShip = DrawnShip;

/** A ship as the sea has it: where it lies, its heading, and whether it is under way. */
export interface Lies {
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly underWay: boolean;
}

/** How far a hull heels into a turn as the Sloop does: a narrower hull more, a broader one less, by beam. */
export function heelShare(hull: number): number {
  return hullWaterline(SLOOP_HULL).beamM / hullWaterline(measuredHull(hull)).beamM;
}

/** A ship at sea and whose it is: its hull, how it is drawn, who sails it and who is seen aboard (none for the
 *  player's own, whose people are its own). */
interface Sailing {
  readonly who: string;
  readonly lies: Lies;
  readonly hull: number;
  readonly look: ShipLook;
  readonly crew?: ShipCrew;
}

/** How a player's ship is drawn, as the room says they keep it: the player's side in their own dress. */
export function playerLook(ship: Pick<SeenShip, 'dress' | 'emblem'> | null): ShipLook {
  return { side: 'player', painted: paintedOf(ship?.dress ?? [], ship?.emblem ?? 0) };
}

/** Every ship at sea but the player's: each other player's in their own hull and dress, then each captain's ship,
 *  then each friendly ship the room keeps off its route, where the room has it. */
function round(
  others: readonly SeenShip[],
  hostiles: readonly SeenHostile[],
  shown: (hull: number) => number,
  friendlies: readonly SeenFriendly[],
  derelicts: readonly DerelictLies[] = [],
): Sailing[] {
  // A derelict is drawn only once its own model has come: never a sound Sloop in its place.
  const wrecks = derelicts.filter((derelict) => shown(derelict.hull) === derelict.hull);
  return [
    ...others.map((ship) => ({
      who: `player-${ship.player}`,
      lies: { ...ship, underWay: ship.pace > 0 },
      hull: shown(ship.hull),
      look: playerLook(ship),
      crew: plainCrew(`player-${ship.player}`),
    })),
    ...hostiles.map((hostile) => ({
      who: `hostile-${hostile.id}`,
      lies: { ...hostile, underWay: true },
      hull: shown(hullOfCaptain(hostile)),
      look: { side: factionSide(hostile.faction) },
      crew: captainAtSea(`hostile-${hostile.id}`, hostile.faction, hostile.rank),
    })),
    ...friendlies.map((friend) => ({
      who: `friendly-${friend.traffic}`,
      lies: { ...friend, underWay: true },
      hull: shown(friend.hull),
      look: { ...friendlyLook(friend.traffic), dark: friend.dark ?? false },
      crew: plainCrew(`friendly-${friend.traffic}`),
    })),
    ...wrecks.map(({ who, lies, hull }) => ({
      who,
      lies,
      hull,
      look: { side: 'player' as const, shade: DERELICT_SHADE, dark: true },
    })),
  ];
}

/** The ships at sea, each one's rig kept from frame to frame so its sails ease from set to furled, and its swing so it
 *  heels into a turn. */
export class SeaShips {
  /** The hull a ship is drawn as: its own once its model has come (`ShipModels.shown`). */
  private readonly shown: (hull: number) => number;
  private readonly rigs = new Map<string, { readonly hull: number; readonly rig: SailRig }>();
  private readonly swings = new Map<string, { heading: number; swing: number }>();
  /** Where each ship was last drawn, by who it is: a deck's lines are laid on it as it rides. */
  private readonly lastPlaces = new Map<string, ShipPlace>();
  /** The sea over each ship's stem as last drawn and the size it was drawn at, how long since its bow last slammed
   *  (seconds; negative before any) and its bow's spray now. */
  private readonly rides = new Map<string, { bowUnder: number; scale: number; sinceSlamS: number; spray: number }>();

  /** Each hull's own line at its waterline, read from its mesh. */
  private readonly lines: Pick<HullLines, 'line'>;
  /** The player's own ship as the room last said, none before it has. */
  private readonly ownSeen: () => SeenShip | null;
  /** The derelicts the room tells of, and the time the ships were last drawn at, which their footprints are laid by. */
  private readonly seenDerelicts: () => readonly SeenDerelict[];
  private drawnAt = 0;

  /** The derelicts as drawn at `time` (the sea's clock, seconds), each drifting round where the room keeps it. */
  private derelicts(time: number): DerelictLies[] {
    this.drawnAt = time;
    return this.seenDerelicts().map((seen) => derelictLies(seen, time));
  }

  constructor(
    shown: (hull: number) => number = (hull) => hull,
    lines: Pick<HullLines, 'line'> = HULL_LINES,
    room: () => RoomSaid | null = () => null,
  ) {
    this.seenDerelicts = () => room()?.derelicts ?? [];
    this.shown = shown;
    this.lines = lines;
    this.ownSeen = () => {
      const own = room()?.ownShip ?? null;
      return own && QA_SHIP.look ? { ...own, ...QA_SHIP.look } : own;
    };
  }

  /** The hull the player's own ship is drawn as: the one they sail, as the room says, the Sloop before it says. */
  ownHull(): number {
    return this.shown(this.ownSeen()?.hull ?? SLOOP_HULL);
  }

  /** The deck of the hull the player sails, which they walk and whose wheel they take, as the room's own is. */
  ownDeck(): Deck {
    return HULL_DECKS[this.ownSeen()?.hull ?? SLOOP_HULL] ?? SLOOP_DECK;
  }

  /** Where the ship `who` is drawn, `scale` times its size, `seconds` on at `time`: on the swell at its hull's
   *  waterline, heeled into its swing at a ship's own way while under way. Asked once a frame for each ship, so its
   *  swing is followed. */
  placeOf(
    who: string,
    lies: Lies,
    scale: number,
    water: SeaWater,
    seconds: number,
    time: number,
    hull = who === 'own' ? this.ownHull() : SLOOP_HULL,
  ): ShipPlace {
    const last = this.swings.get(who);
    const turn =
      last && seconds > 0
        ? Math.atan2(Math.sin(lies.heading - last.heading), Math.cos(lies.heading - last.heading))
        : 0;
    const asked = Math.min(SWING.most, Math.max(-SWING.most, seconds > 0 ? turn / seconds : 0));
    const swing = (last?.swing ?? 0) + (asked - (last?.swing ?? 0)) * (1 - Math.exp(-seconds * SWING.rate));
    this.swings.set(who, { heading: lies.heading, swing });
    const { lengthM, beamM } = hullWaterline(measuredHull(hull));
    const halfLength = (lengthM / 2) * scale;
    const pose = poseOnSwell(water.swell, water.depthAt, lies, halfLength, (beamM / 2) * scale, time);
    const heel = turnHeel(swing, lies.underWay ? SHIP_SPEED : 0) * heelShare(hull);
    if (seconds > 0) this.ride(who, lies, pose, { halfLength, scale }, water, seconds, time);
    const placed = {
      x: lies.x,
      y: lies.y,
      z: pose.heave,
      heading: lies.heading,
      pitch: pose.pitch,
      roll: pose.roll + heel,
      scale,
    };
    this.lastPlaces.set(who, placed);
    return placed;
  }

  /** Where another player's ship was last drawn, or none while it is not. */
  drawnShipOf(player: number): ShipPlace | null {
    return this.lastPlaces.get(`player-${player}`) ?? null;
  }

  /** Follows its bow over the swell: a slam when a crest rises past it, and the spray it throws. */
  private ride(
    who: string,
    lies: Lies,
    pose: { readonly heave: number; readonly pitch: number },
    { halfLength, scale }: { readonly halfLength: number; readonly scale: number },
    water: SeaWater,
    seconds: number,
    time: number,
  ): void {
    const stem: [number, number] = [
      lies.x + Math.sin(lies.heading) * halfLength,
      lies.y - Math.cos(lies.heading) * halfLength,
    ];
    const sea = water.swell ? swellHeight(water.swell, stem[0], stem[1], time, water.depthAt(stem[0], stem[1])) : 0;
    const bowUnder = sea - (pose.heave + Math.sin(pose.pitch) * halfLength);
    // A ship first seen has closed on nothing yet, nor one drawn at another size, its stem moved along its keel as a
    // view eases from the raised one to sea level; a slam's spray fades on all the same.
    const kept = this.rides.get(who);
    const steady = kept !== undefined && Math.abs(kept.scale - scale) <= 1e-3 * scale;
    const last = { sinceSlamS: -1, ...kept, bowUnder: kept && steady ? kept.bowUnder : bowUnder };
    const closing = (bowUnder - last.bowUnder) / seconds;
    const slammed = lies.underWay && slams(bowUnder, closing);
    const sinceSlamS = slammed ? 0 : last.sinceSlamS < 0 ? -1 : last.sinceSlamS + seconds;
    const state = water.swell && 'state' in water.swell ? (water.swell.state ?? MODERATE_STATE) : MODERATE_STATE;
    const spray = sprayOf(lies.underWay ? 1 : 0, state, sinceSlamS);
    this.rides.set(who, { bowUnder, scale, sinceSlamS, spray });
  }

  /** The player's ship as `own` places it, every other player's and every captain's, `seconds` on at `time`, drawn
   *  `scale` times their size, each in its hull and its side's colours. */
  ships(
    seconds: number,
    time: number,
    windBearing: number,
    own: { readonly lies: Lies; readonly place: ShipPlace },
    others: readonly SeenShip[],
    hostiles: readonly SeenHostile[],
    scale: number,
    water: SeaWater,
    friendlies: readonly SeenFriendly[] = [],
  ): SeaShip[] {
    const derelicts = this.derelicts(time);
    const riding = ({ who, lies, hull, look, crew }: Sailing, place: ShipPlace | null): SeaShip => {
      // A derelict carries no canvas and flies no flag.
      if (derelictOf(hull))
        return { hull, place: this.placeOf(who, lies, scale, water, seconds, time, hull), rig: null, look };
      const wind = { offDeg: windOff(lies.heading, windBearing), set: lies.underWay };
      let rigged = this.rigs.get(who);
      if (!rigged || rigged.hull !== hull) {
        rigged = { hull, rig: new SailRig(hullSails(hull)) };
        // A ship coming into view sails under sails already set, or lies with them furled: none sets them as it comes.
        rigged.rig.step(FIRST_SEEN_S, wind, time);
        this.rigs.set(who, rigged);
      }
      rigged.rig.step(seconds, wind, time);
      const placed = place ?? this.placeOf(who, lies, scale, water, seconds, time, hull);
      return { hull, place: placed, rig: rigged.rig, look, ...(crew ? { crew } : {}) };
    };
    const ships = round(others, hostiles, this.shown, friendlies, derelicts);
    const sailing = new Set(['own', ...ships.map((ship) => ship.who)]);
    for (const who of this.rigs.keys()) if (!sailing.has(who)) this.rigs.delete(who);
    for (const who of this.swings.keys()) if (!sailing.has(who)) this.swings.delete(who);
    for (const who of this.rides.keys()) if (!sailing.has(who)) this.rides.delete(who);
    for (const who of this.lastPlaces.keys()) if (!sailing.has(who)) this.lastPlaces.delete(who);
    const player = { who: 'own', lies: own.lies, hull: this.ownHull(), look: playerLook(this.ownSeen()) };
    return [riding(player, own.place), ...ships.map((ship) => riding(ship, null))];
  }

  /** Each ship's footprint on the water, drawn `scale` times its size, in its own hull's line, with its way for its
   *  wake and its bow's spray: the player's first, then every other player's and every hostile's, nearest its first,
   *  as many as the water holds (`HULLS`). */
  hulls(
    own: Lies,
    others: readonly SeenShip[],
    hostiles: readonly SeenHostile[],
    scale: number,
    friendlies: readonly SeenFriendly[] = [],
  ): HullMask[] {
    const footprint = (who: string, lies: Lies, hull: number): HullMask => {
      const { x, y, heading } = lies;
      const { lengthM, beamM } = hullWaterline(measuredHull(hull));
      const [halfLength, halfBeam] = [(lengthM / 2) * scale, (beamM / 2) * scale];
      const spray = this.rides.get(who)?.spray ?? 0;
      const line = this.lines.line(hull);
      const way = lies.underWay ? UNDER_WAY : 0;
      return { id: who, x, y, heading, halfLength, halfBeam, way, line, scale, spray };
    };
    const near = round(others, hostiles, this.shown, friendlies, this.derelicts(this.drawnAt)).map((ship) =>
      footprint(ship.who, ship.lies, ship.hull),
    );
    const away = (mask: HullMask) => Math.hypot(mask.x - own.x, mask.y - own.y);
    const footprints = [footprint('own', own, this.ownHull()), ...near.sort((one, other) => away(one) - away(other))];
    return footprints.slice(0, HULLS);
  }
}
