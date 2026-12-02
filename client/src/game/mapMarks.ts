// What moves on the held map: on land, from the room the player stands in (its every snapshot holds all its players),
// every other player where they stand, in their nameplate's colours, and the zone's public event while it runs; at
// sea, every other player's ship on the sea's chart, which its room sends about once a second, and with it every
// hostile ship and standing island in the water the player's ship lies in.
import type { MapMarks } from '../heldmap/landSheet.ts';
import type { PublicEvent } from '../network/publicMessages.ts';
import type { IsleMark } from '../heldmap/heldMapScene.ts';
import type { SeenCharted, SeenIsle, SeenMark } from '../network/seaHarbour.ts';
import type { GearChart } from '../network/mailMessages.ts';
import type { OtherPlayers } from '../player/others.ts';
import { stormsNear } from '../sky/farStorms.ts';
import { SKY_NOW } from '../sky/skyDriver.ts';
import { ofCompany } from './companyHud.ts';
import { mapEventOf } from './publicLaw.ts';
import { seaEventMapOf, strikeMapOf } from './seaEventsLaw.ts';
import type { SeaRoom } from './seaRoom.ts';

/** The other players in the room and the zone's public event running, as the land's map marks them; `company` says
 *  whether a player's name is in the viewer's company. */
export function mapMarksOf(
  event: PublicEvent | null,
  others: Pick<OtherPlayers, 'placed' | 'plateOf'>,
  company = ofCompany(),
): MapMarks {
  const running = mapEventOf(event);
  return {
    others: [...others.placed].map(([number, placed]) => ({
      at: [placed.x, placed.y] as const,
      company: company(others.plateOf(number)?.name ?? ''),
    })),
    events: running ? [running] : [],
  };
}

/** How near the sea strike's place or a running event's middle a hostile ship is left to that mark, metres: its
 *  pennant or ring stands for its ships, which would cover it. */
const TOLD_MARK_M = 2_000;

/** Whether a hostile ship at `point` is one the strike's or the event's own mark stands for. */
function inToldMark(point: readonly [number, number], told: Pick<SeaRoom, 'strike' | 'event'> | null): boolean {
  const places = [strikeMapOf(told?.strike ?? null)?.at, seaEventMapOf(told?.event ?? null)?.at];
  return places.some((place) => place && Math.hypot(place[0] - point[0], place[1] - point[1]) <= TOLD_MARK_M);
}

/** Every other player's ship on the sea's `charted`, each hostile ship among its `marks`, and the storms within 30 km,
 *  as the sea's map marks them; the player is `own`, their ship at `from`, whose lookout sees other players' ships as
 *  far as the sky lets it (`sight`): by night only those within sight of their lanterns. */
export function chartMarksOf(
  charted: readonly SeenCharted[],
  own: number,
  marks: readonly SeenMark[] = [],
  company = ofCompany(),
  from: readonly [number, number] = [0, 0],
  sight: (rangeM: number, lit: boolean) => number = SKY_NOW.current.sight,
  storms = stormsNear(SKY_NOW.current.storms, from),
  told: Pick<SeaRoom, 'strike' | 'event'> | null = null,
): MapMarks {
  const seenTo = sight(Infinity, true);
  const others = charted.filter(
    (ship) => ship.player !== own && Math.hypot(ship.at[0] - from[0], ship.at[1] - from[1]) <= seenTo,
  );
  return {
    others: others.map((ship) => ({ at: ship.at, company: company(ship.name) })),
    events: [],
    hostiles: marks.filter((mark) => mark.kind === 'hostile' && !inToldMark(mark.at, told)),
    storms,
  };
}

/** The islands the sea's map marks: those the player has `found`, wherever they lie, and each standing in their ship's
 *  water among the chart's `marks`, each once, each named by its kind; each derelict they have found while it stands;
 *  an X where each chart they hold marks, once the sea has set it, from the moment it is held; and the sea's strike
 *  and its event running, each with its words. */
export function isleMarksOf(
  found: readonly SeenIsle[],
  marks: readonly SeenMark[] = [],
  charts: readonly GearChart[] = [],
  sea?: (Pick<SeaRoom, 'strike' | 'event'> & Partial<Pick<SeaRoom, 'derelicts'>>) | null,
): IsleMark[] {
  const marked = new Set<string>();
  const isles = [...found, ...marks].flatMap(({ at, kind }) => {
    const key = `${at[0]},${at[1]}`;
    if (kind === 'hostile' || marked.has(key)) return [];
    marked.add(key);
    return [{ at, kind, isle: kind !== 'cove' }];
  });
  const charted = charts.flatMap(({ at }) => (at ? [{ at, kind: 'chart', isle: false }] : []));
  const [strike, event] = [strikeMapOf(sea?.strike ?? null), seaEventMapOf(sea?.event ?? null)];
  const told = [
    ...(strike ? [{ ...strike, kind: 'strike', isle: false }] : []),
    ...(event ? [{ ...event, kind: 'event', isle: false }] : []),
  ];
  const derelicts = (sea?.derelicts ?? []).flatMap(({ at, found }) =>
    found ? [{ at, kind: 'derelict', isle: false }] : [],
  );
  return [...isles, ...derelicts, ...charted, ...told];
}
