// Where the compass points for the quest walked, wherever the player stands, step by step: in the zone a goal is in,
// at the goal (the room's own mark where it gives one); in a patrol whose gate leads to that zone, at the gate; on any
// other land, across the water at the zone's landing, with a word to return to the ship; at sea, at that landing. A
// goal with no single place points at the nearest place it can be done, one done in a hub town's forest at its Pathway
// Gate, and one done anywhere at nothing, its step saying so. The rules judge every goal; this only points.
import { PHONE } from '../../player/phone.ts';
import type { QuestState } from '../../network/questMessages.ts';
import type { LayoutArea } from '../../layout/layouts.ts';
import resources from '../../../../content/gear/resources.json' with { type: 'json' };
import type { NodeInfo } from '../worldData.ts';
import { type Goal, SMITH_OF, openGoals } from './questBook.ts';
import { doneAnywhere } from './lessons.ts';
import { askedKey } from '../controls.ts';
import { missionOfGoal, mouthOf } from '../missions.ts';
import { isExploreHub } from '../nodes.ts';
import { beyond } from '../explore/pathwayGate.ts';
import { inSentence } from '../../inSentence.ts';

type Point = readonly [number, number];

/** A foe the player sees: its roster name, its rank (1 a Minor to 5 a Boss) and where it stands. */
export interface SeenFoe {
  readonly name: string;
  readonly rank: number;
  readonly at: Point;
}

/** Where the player stands as the waypoint reads it: on land, the room's node, their feet, the room's own mark for
 *  the goal it marks, the foes they see, whether they are inside a dungeon (its own ground, in its own frame, its
 *  node's places and landing not where they stand) and, on a sea's island, the wrecks they have searched by their
 *  place in its `wrecks`; at sea, the ship, the isles in sight by kind, the hostile ships by faction, and the sea's own
 *  mark for the goal it marks, if it marks one. */
export type Standing =
  | {
      readonly on: 'land';
      readonly node: NodeInfo;
      readonly at: Point;
      readonly marked: Point | null;
      readonly foes: readonly SeenFoe[];
      readonly inside?: boolean;
      readonly spent?: readonly number[];
      /** A patrol zone's entrances as its room stands them, its dungeons'. */
      readonly entrances?: readonly Point[];
    }
  | {
      readonly on: 'sea';
      readonly at: Point;
      readonly isles: readonly { readonly kind: string; readonly at: Point }[];
      readonly hostiles: readonly { readonly faction: number; readonly at: Point }[];
      readonly marked?: Point | null;
      /** The nearest open sea while the ship lies in home waters, where nothing a goal at sea seeks ever sails; asked
       *  only while none is in sight. */
      readonly open?: () => Point | null;
    };

/** The world the waypoint reads: every zone, and the laid zones' gates (a layout's areas leading on). */
export interface Chart {
  readonly nodes: readonly NodeInfo[];
  readonly layouts: readonly { readonly id: string; readonly areas: readonly LayoutArea[] }[];
}

/** Where the compass points, if anywhere, and each goal's word under its step in the tracker, by its place in the
 *  task: the leg for the goal pointed at, and "Anywhere" for a goal done anywhere. */
export interface Guide {
  readonly at: Point | null;
  readonly notes: readonly (string | null)[];
  /** The goal pointed at, by its place in the task; null for none. */
  readonly goal?: Goal | null;
}

/** The goals done anywhere, which nothing points at: a dungeon is begun from the region panel. */
const ANYWHERE: ReadonlySet<string> = new Set(['cast', 'wear', 'dungeon']);
/** Whether a goal is done anywhere: one of those, or a kill of any foes at no place, of no types and on no island. */
const anywhere = (goal: Goal): boolean =>
  ANYWHERE.has(goal.kind) ||
  (goal.kind === 'kill' && goal.node === undefined && goal.types === undefined && goal.island === undefined);
/** The goals done in a hub town's forest, past its Pathway Gate: the dead searched and the horde. */
const IN_FOREST: ReadonlySet<string> = new Set(['dead_searched', 'waves']);
/** The goals done at sea, or on an island the sea holds: pointed at the nearest in sight; a sailing lesson's at the
 *  sea's own mark. */
const AT_SEA: ReadonlySet<string> = new Set(['sea', 'land', 'scavenge', 'sail']);
/** The houses' chapels, any of which a pledge is made at. */
const HOUSES = ['stormcallers', 'lamplighters', 'veiled'] as const;
/** A goal's rank by name, as the foes' ranks number them. */
const RANKS = ['Minor', 'Major', 'Elite', 'Miniboss', 'Boss'] as const;
/** A goal's side by name, as the foes' factions number it. */
const SIDES: Readonly<Record<string, number>> = { tithe: 1 };
/** The goal's island word by the kinds of isle a sea holds. */
const ISLANDS: Readonly<Record<string, readonly string[]>> = { cove: ['cove'], isle: ['ruin', 'quarry'] };

/** The words for each leg. */
export const LEGS = {
  /** Named by the leave's key as bound now, or the pad's button, in words: the note is drawn as words, not keycaps. On
   *  a phone, by the top's Ship button that is held for it. */
  get ship(): string {
    if (PHONE.on) return 'Hold Ship to return to your ship';
    return `Hold ${askedKey('leave').replace(/ hold$/, '')} to return to your ship`;
  },
  sail: (name: string) => `Sail to ${inSentence(name)}`,
  gate: (name: string) => `Through the gate to ${inSentence(name)}`,
  forest: (town: string) => `The forest past ${inSentence(town)}`,
  anywhere: 'Anywhere',
  here: 'Anywhere here',
  search: 'None in sight: sail the open sea',
  open: 'Sail out past home waters',
} as const;

const apart = (from: Point, to: Point): number => Math.hypot(to[0] - from[0], to[1] - from[1]);
const nearest = <T>(from: Point, all: readonly T[], spot: (each: T) => Point): T | null =>
  all.reduce<T | null>(
    (best, each) => (best === null || apart(from, spot(each)) < apart(from, spot(best)) ? each : best),
    null,
  );

/** Where a zone is landed at: its first spawn, or its middle; for a goal at a story mission's mouth, the landing zone
 *  its file names as nearest the mouth. */
function landingOf(node: NodeInfo, goal?: Goal): Point {
  const mission = goal && missionOfGoal(goal);
  const nearest = mission?.node === node.id ? node.landings?.find((zone) => zone.name === mission.landing) : undefined;
  return nearest?.at ?? node.spawns[0] ?? node.centre;
}

/** A goal in a story mission's run as it reads from outside the run: the way to its mouth; on the node a run laid on
 *  land stands on, at that node's place of its name. */
function fromOutside(goal: Goal, standing: Standing): Goal {
  const mission = !(standing.on === 'land' && standing.inside) && missionOfGoal(goal);
  if (!mission) return goal;
  const onIt = standing.on === 'land' && mission.land !== undefined && standing.node.id === mission.land;
  return onIt && goal.node !== mission.node
    ? { ...goal, node: mission.land }
    : { ...goal, node: mission.node, place: mission.mouth };
}

/** Whether a goal is done at a keeper's counter: a talk, a pledge, a buy, riding up to one, or a gift used at one. */
const atCounter = (goal: Goal): boolean =>
  goal.kind === 'talk' ||
  goal.kind === 'pledge' ||
  goal.kind === 'buy' ||
  ((goal.kind === 'ride' || goal.kind === 'use') && goal.to !== undefined);

/** The counters a talk, a pledge, a buy, a ride up to one or a gift used at one is done at, by their stations'
 *  kinds; the stranger, at none: she is heard anywhere in a social space. */
function countersOf(goal: Goal): readonly string[] {
  if (goal.kind === 'pledge') return HOUSES;
  if (goal.kind === 'buy') return [SMITH_OF[goal.slot ?? ''] ?? ''];
  return goal.to === 'stranger' ? [] : [goal.to ?? ''];
}

/** The zone a goal is done in: its node, a social space with its counter, the zone with materials to gather the
 *  player stands in or else the nearest patrol with them; the sea for a goal done there or on its islands; none where
 *  no zone holds it. A zone locked to the player is never one. */
function zoneOf(goal: Goal, standing: Standing, chart: Chart): NodeInfo | 'sea' | null {
  const from = standing.at;
  if (goal.island !== undefined || AT_SEA.has(goal.kind)) return 'sea';
  if (goal.node !== undefined) return chart.nodes.find((node) => node.id === goal.node) ?? null;
  const open = chart.nodes.filter((node) => !node.locked);
  if (IN_FOREST.has(goal.kind))
    return nearest(
      from,
      open.filter((node) => node.pathway !== undefined),
      landingOf,
    );
  if (atCounter(goal)) {
    const counters = countersOf(goal);
    const socials = open.filter((node) => node.kind === 'social');
    const keeping = socials.filter((node) => (node.stations ?? []).some((station) => counters.includes(station.kind)));
    // The stranger is heard in a city's social space alone, and one whose stations are not yet known still holds its
    // keepers; an explore hub keeps only its own.
    const cities = socials.filter((node) => !isExploreHub(node));
    return nearest(from, keeping.length > 0 ? keeping : cities, landingOf);
  }
  if (goal.kind === 'gather') {
    if (standing.on === 'land' && (standing.node.resources ?? []).length > 0 && ofAsked(goal, standing.node))
      return standing.node;
    // Every patrol zone lays resource places along its paths, and the world's nodes carry none of them.
    const patrols = open.filter((node) => node.kind === 'patrol' && ofAsked(goal, node));
    return nearest(from, patrols, landingOf);
  }
  return null;
}

/** Each resource's island by its id: an island's materials are all its own resource. */
const ISLAND_OF = new Map(resources.resources.map((each) => [each.id, each.continent]));
/** Whether a zone's materials are of the resource a gather goal names, where it names one. */
const ofAsked = (goal: Goal, zone: NodeInfo): boolean =>
  goal.resource === undefined || ISLAND_OF.get(goal.resource) === zone.continent;

/** The patrol whose gate leads to `zone`, if a laid one does. */
function gatedFrom(zone: string, chart: Chart): { readonly node: string; readonly gate: Point } | null {
  for (const layout of chart.layouts) {
    const gate = layout.areas.find((area) => area.leads_to === zone);
    if (gate) return { node: layout.id, gate: gate.at };
  }
  return null;
}

/** A goal's point in the zone it is done in, the player standing there: the room's mark, a place, a counter, a foe of
 *  its types, the nearest materials; none where it has none to show. */
function within(goal: Goal, zone: NodeInfo, standing: Extract<Standing, { on: 'land' }>): Point | null {
  const named = goal.place ?? goal.from;
  // A goal at a place is the one the room marks: its figure walking.
  if (named !== undefined && standing.marked) return standing.marked;
  const place = named === undefined ? undefined : zone.places?.find((each) => each.name === named);
  if (place) return place.at;
  // A mission's mouth is one of the zone's entrances, after its dungeons', or a hub town's Pathway Gate.
  const mission = missionOfGoal(goal);
  const mouth = mission ? mouthOf(zone.id, mission.id) : null;
  if (mouth !== null && standing.entrances?.[mouth]) return standing.entrances[mouth];
  if (mouth !== null && zone.pathway) return [zone.pathway[0], zone.pathway[1]];
  if (atCounter(goal)) {
    const counters = countersOf(goal);
    const stations = (zone.stations ?? []).filter((station) => counters.includes(station.kind));
    return nearest(standing.at, stations, (station) => station.counter)?.counter ?? null;
  }
  if (goal.kind === 'kill' && goal.types) return foeOf(goal, standing);
  if (goal.kind === 'gather') return nearest(standing.at, zone.resources ?? [], (each) => each.at)?.at ?? null;
  return null;
}

/** The foes of a kill goal's types and rank in sight, the nearest; none for another goal or none in sight. */
function foeOf(goal: Goal, standing: Extract<Standing, { on: 'land' }>): Point | null {
  if (goal.kind !== 'kill' || !goal.types) return null;
  const least = goal.rank === undefined ? 0 : RANKS.indexOf(goal.rank as (typeof RANKS)[number]) + 1;
  const foes = standing.foes.filter((foe) => goal.types?.includes(foe.name) && foe.rank >= least);
  return nearest(standing.at, foes, (foe) => foe.at)?.at ?? null;
}

/** A goal done at sea or on its islands, the player on one of its islands: there, if the island is of the goal's
 *  kind (its leader, its wrecks not yet searched); else back to the ship. */
function onIsle(goal: Goal, standing: Extract<Standing, { on: 'land' }>, kind: string): Leg {
  const fits = goal.island === undefined || (ISLANDS[goal.island] ?? []).includes(kind);
  if (goal.kind === 'scavenge') {
    const wrecks = (standing.node.wrecks ?? []).filter((_wreck, index) => !(standing.spent ?? []).includes(index));
    const wreck = nearest(standing.at, wrecks, (each) => each);
    return wreck ? { at: wreck, note: null, here: true } : { at: null, note: LEGS.ship };
  }
  if (goal.kind === 'kill' && fits) return { at: foeOf(goal, standing), note: null, here: true };
  return { at: null, note: LEGS.ship };
}

/** A goal done at sea or on its islands, at sea: the nearest isle of its kind, the nearest of its side's ships. */
function atSea(goal: Goal, standing: Extract<Standing, { on: 'sea' }>): Point | null {
  if (goal.kind === 'sail') return standing.marked ?? null;
  if (goal.kind === 'sea') {
    const side = SIDES[goal.side ?? ''];
    const ships = standing.hostiles.filter((ship) => side === undefined || ship.faction === side);
    return nearest(standing.at, ships, (ship) => ship.at)?.at ?? null;
  }
  const kinds = goal.island === undefined ? null : (ISLANDS[goal.island] ?? []);
  const isles = standing.isles.filter((isle) => kinds === null || kinds.includes(isle.kind));
  return nearest(standing.at, isles, (isle) => isle.at)?.at ?? null;
}

/** A goal's leg from where the player stands: where the compass points and the step's word, and whether the goal
 *  holds the compass though it points nowhere yet (it is done where the player stands); null where it has no leg to
 *  show (a goal of a zone the world lacks). */
interface Leg {
  readonly at: Point | null;
  readonly note: string | null;
  readonly here?: boolean;
}

function legOf(asked: Goal, standing: Standing, chart: Chart): Leg | null {
  const goal = fromOutside(asked, standing);
  const zone = zoneOf(goal, standing, chart);
  // Inside a dungeon its ground is in its own frame: only what stands in it is pointed at (a foe of the goal's types,
  // the room's own mark), the rest waiting until the player is out. A story mission's run is no zone of the chart: its
  // goals are there inside its patrol zone's mouth.
  if (standing.on === 'land' && standing.inside) {
    const there = zone === 'sea' || zone?.id === standing.node.id || missionOfGoal(goal)?.node === standing.node.id;
    return { at: there ? (foeOf(goal, standing) ?? standing.marked) : null, note: null, here: true };
  }
  if (zone === 'sea') {
    if (standing.on === 'land') {
      // On an island the sea holds, what its kind holds is here; from a zone, back to the ship.
      const kind = standing.node.isle;
      return kind === undefined ? { at: null, note: LEGS.ship } : onIsle(goal, standing, kind);
    }
    const found = atSea(goal, standing);
    // A sailing act is done where the ship is: nothing is searched for.
    if (found || goal.kind === 'sail') return { at: found, note: null, here: goal.kind === 'sail' };
    const open = standing.open?.() ?? null;
    return open ? { at: open, note: LEGS.open } : { at: null, note: LEGS.search };
  }
  if (zone === null) return null;
  if (standing.on === 'land' && standing.node.id === zone.id && IN_FOREST.has(goal.kind) && zone.pathway) {
    // In the town, its gate; out past it in the forest, where the goal is done, nothing.
    const out = beyond(zone.pathway, standing.at);
    return { at: out ? null : [zone.pathway[0], zone.pathway[1]], note: LEGS.forest(zone.name), here: true };
  }
  if (standing.on === 'land' && standing.node.id === zone.id) {
    const here = zone.kind === 'social' && countersOf(goal).length === 0 && goal.kind === 'talk';
    return here ? { at: null, note: LEGS.here } : { at: within(goal, zone, standing), note: null, here: true };
  }
  // A dungeon or a boss's zone is reached through its patrol's gate; any other zone is landed at.
  const gated = zone.kind === 'patrol' || zone.kind === 'social' ? null : gatedFrom(zone.id, chart);
  const landed = gated ? (chart.nodes.find((node) => node.id === gated.node) ?? zone) : zone;
  if (standing.on === 'sea') return { at: landingOf(landed, goal), note: LEGS.sail(landed.name) };
  if (gated && standing.node.id === gated.node) return { at: gated.gate, note: LEGS.gate(zone.name) };
  // In an instance reached through a gate, back through it to the zone that leads on.
  const back = chart.layouts
    .find((layout) => layout.id === standing.node.id)
    ?.areas.find((area) => area.leads_to === landed.id);
  if (back) return { at: back.at, note: LEGS.gate(landed.name) };
  return { at: landingOf(landed, goal), note: LEGS.ship };
}

/** Where the compass points for the task walked, `state` the room's word on it, from where the player stands, over
 *  `chart`: the first goal not yet met with somewhere to point; each step's word beside it. */
export function guideOf(state: QuestState | null | undefined, standing: Standing, chart: Chart): Guide {
  const open = openGoals(state);
  const notes: (string | null)[] = [];
  let point: Point | null = null;
  let led: Goal | null = null;
  for (const { goal, index } of open) {
    if (anywhere(goal) || doneAnywhere(goal, standing.on === 'sea')) {
      notes[index] = LEGS.anywhere;
      continue;
    }
    if (led !== null) continue;
    const leg = legOf(goal, standing, chart);
    if (!leg) continue;
    notes[index] = leg.note;
    if (leg.at || leg.note || leg.here) [point, led] = [leg.at, goal];
  }
  // A goal met has no word: no hole is left where it stands.
  return { at: point, notes: Array.from(notes, (note) => note ?? null), goal: led };
}
