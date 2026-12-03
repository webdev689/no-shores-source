// The Grey Tithe's ships at a harbour the player walks, where its layout writes them (`moorings`: the first at the
// berth beside its quay, the rest at anchor off it), each in the Tithe's colours with its crew aboard. Once the story
// is past the duel on the quay, the ship at the berth gets away: her sails set, she sails on along her bearing, turns
// out to sea down the berth's channel and is gone, while those at anchor stay.
import type { QuestState } from '../network/questMessages.ts';
import type { Swell } from '../rules/landRules.ts';
import type { ShipLook } from '../ships/dress.ts';
import { HULL_NAMES, type HullName, hullSails } from '../ships/hulls.ts';
import { SailRig, windOff } from '../ships/sails.ts';
import { captainAtSea } from '../ships/shipCrew.ts';
import type { LyingShip } from './moorings.ts';
import { storyReached } from './quests/questBook.ts';

/** Where a ship lies, metres east and south, and the bearing her bow points (radians clockwise from north). */
type Mooring = readonly [number, number, number];

/** The Tithe's hulls, mooring by mooring: a frigate at the berth, whose basin (about 59 m along the quay by 68 m
 *  out) holds her 38 m by 6 m, then a brig, a schooner and a brig at anchor. */
const HULLS: readonly HullName[] = ['frigate', 'brig', 'schooner', 'brig'];
const TITHE: ShipLook = { side: 'tithe' };
/** The Grey Tithe as a captain's faction numbers it, and the rank its captains here hold: Major. */
const CAPTAIN = { faction: 1, rank: 2 } as const;
/** The story's task once the ship at the berth has got away: setting sail with Kerra, after Calder's duel. */
const AWAY_AT = { quest: 'tollhaven', task: 'set-sail' } as const;
/** How the ship at the berth gets away: seconds her sails take to set where she lies, how fast she gathers way
 *  (m/s each second) to her top speed (m/s), the radius of her turn out to sea (metres), and how far she has sailed
 *  once she is gone (metres). */
export const AWAY = { setS: 4, gather: 1, topMS: 20, turnM: 20, goneM: 1200 } as const;

/** The way ahead along a bearing, and to port of it (x east, y south). */
const ahead = (bearing: number) => [Math.sin(bearing), -Math.cos(bearing)] as const;
const port = (bearing: number) => [-Math.cos(bearing), -Math.sin(bearing)] as const;

/** Where the ship at `berth` is `since` seconds after she began to get away, her heading and her way (m/s): her
 *  sails set where she lies, then gathering way ahead along her bearing as she turns to port, square to the quay and
 *  out to sea (the berth's channel runs that way), and on down it; null once she is gone. */
export function gettingAway(
  [x, y, bearing]: Mooring,
  since: number,
): { readonly x: number; readonly y: number; readonly heading: number; readonly way: number } | null {
  const under = Math.max(0, since - AWAY.setS);
  const topAt = AWAY.topMS / AWAY.gather;
  const run =
    under < topAt ? (AWAY.gather * under * under) / 2 : (AWAY.topMS * topAt) / 2 + AWAY.topMS * (under - topAt);
  if (run >= AWAY.goneM) return null;
  const way = Math.min(AWAY.topMS, AWAY.gather * under);
  const turned = Math.min(Math.PI / 2, run / AWAY.turnM);
  const heading = bearing - turned;
  const [centreX, centreY] = [x + AWAY.turnM * port(bearing)[0], y + AWAY.turnM * port(bearing)[1]];
  const onward = run - turned * AWAY.turnM;
  return {
    x: centreX - AWAY.turnM * port(heading)[0] + onward * ahead(heading)[0],
    y: centreY - AWAY.turnM * port(heading)[1] + onward * ahead(heading)[1],
    heading,
    way,
  };
}

/** The Tithe's ships at the harbour a player walks, kept from frame to frame: how its berth stands, unknown before
 *  the story's word there, its ship lying, getting away since a time on the frames' clock with her own sails, or
 *  gone. */
export class HarbourShips {
  private berth: { node: string; at: 'unknown' | 'lying' | 'gone' | { since: number; rig: SailRig } } | null = null;

  /** The ships at `node` as its layout among `layouts` moors them, with the story as the room last told it (none
   *  before its word), `seconds` on at `clock`, the wind blowing as `water`'s swell runs. */
  lying(
    node: { readonly id: string },
    layouts: readonly { readonly id: string; readonly moorings?: readonly Mooring[] }[],
    story: QuestState | undefined,
    seconds: number,
    clock: number,
    water: { readonly swell: Swell | undefined },
  ): LyingShip[] {
    const [berth, ...anchored] = layouts.find((layout) => layout.id === node.id)?.moorings ?? [];
    if (!berth) return [];
    if (this.berth?.node !== node.id) this.berth = { node: node.id, at: 'unknown' };
    const away = story === undefined ? null : storyReached(story, AWAY_AT.quest, AWAY_AT.task);
    const { at } = this.berth;
    // First heard already past the duel (a return, a reload), she got away before the player came.
    if (away === false) this.berth.at = 'lying';
    else if (away && at === 'unknown') this.berth.at = 'gone';
    else if (away && at === 'lying') this.berth.at = { since: clock, rig: new SailRig(hullSails(hullOf(0))) };
    const ships = anchored.map((mooring, index) => tithe(node.id, index + 1, mooring));
    const now = this.berth.at;
    if (now === 'lying') return [tithe(node.id, 0, berth), ...ships];
    if (typeof now !== 'object') return ships;
    const sailing = gettingAway(berth, clock - now.since);
    if (!sailing) {
      this.berth.at = 'gone';
      return ships;
    }
    const wind = { offDeg: windOff(sailing.heading, water.swell?.bearing ?? 0), set: true, way: sailing.way };
    now.rig.step(seconds, wind, clock);
    const { x, y, heading, way } = sailing;
    return [{ ...tithe(node.id, 0, [x, y, heading]), rig: now.rig, way }, ...ships];
  }
}

const hullOf = (index: number) => HULL_NAMES.indexOf(HULLS[index] ?? 'brig');

/** The Tithe's ship at mooring `index` of the harbour `node`, lying at `mooring`, her captain and crew aboard. */
const tithe = (node: string, index: number, [x, y, heading]: Mooring): LyingShip => ({
  ...{ x, y, heading, hull: hullOf(index), look: TITHE },
  crew: captainAtSea(`${node}-${index}`, CAPTAIN.faction, CAPTAIN.rank),
});
