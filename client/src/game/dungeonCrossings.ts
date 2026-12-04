// A Crossing drawn as the room's snapshot says it stands (crates/room/src/dungeon_crossings.rs, the rules'
// crates/dungeon/src/crossing.rs). A drawbridge's sections are timber decks (stone in the sanctum and the barrow) on
// iron chains from posts at their hinges, each upright on the platform it hinges on till its lever is thrown, then
// swinging down about its hinge over CRUMBLE_S, its chains running out; each lever an iron lever on a stone post,
// thrown as it is struck. A flood's great iron wheel turns as its water rises over CROSSING_RISE_S with its floats on
// it, a step under the doorways till the room says the water has risen, then surging level with them. One open when
// first heard is drawn open (dungeonBreakables.ts's `BreaksSeen`). What each lays once worked is in the page's seen
// course.
import type { MeshBuilder } from '../models/model.ts';
import type { LaidBox } from '../rules/brokenCourse.ts';
import { bar, type Coming, ease, plus } from './dungeonCollapses.ts';
import { type Box, type DungeonLayout, SIDE_STEPS } from './dungeonLayout.ts';
import { box, COLOUR, face, IRON, lookOf, ROLE } from './dungeonMesh.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];
type Way = readonly [number, number];

/** What works a Crossing, as the room numbers its breakables. */
export const CROSSING = { lever: 9, wheel: 10, flood: 11 } as const;
/** How long a flood's water takes to rise, seconds, as the room raises it (`CROSSING_RISE_TICKS`). */
export const CROSSING_RISE_S = 12;
/** How far a float stands over the water, m (crates/dungeon `CROSSING_FLOAT_OVER_M`). */
const CROSSING_FLOAT_OVER_M = 0.4;
/** How far under the doorways a flood's floats rise till the room stands them, m: a body's step, so none is seen level
 *  with them, walkable, before it is. */
export const CROSSING_HELD_M = 0.5;
/** A section's deck: how thick it is under its top, and its stringers' half side under it (m). */
const CROSSING_DECK = { thick: 0.3, stringer: 0.14 };
/** The iron posts a section's chains run from: how far back from its hinge onto the platform, how high, their half
 *  side; and a chain's links: each one's length along the chain, and its half side (m). */
const CROSSING_POST = { back: 0.3, high: 4.2, half: 0.09 };
const CROSSING_LINK = { long: 0.32, half: 0.035 };
/** A lever: its stone post's half side and height and its handle's length (m), how far it leans either way of
 *  upright (radians), and how many times faster than its section it is thrown. */
const CROSSING_LEVER = { half: 0.2, post: 0.9, handle: 0.55, lean: 0.7, quicker: 4 };
/** A wheel: its rim's half sides across and along its axle, its spokes', its rim's segments, its spokes, and how many
 *  times it turns as its water rises (m). */
const CROSSING_WHEEL = { rim: 0.07, axle: 0.06, spoke: 0.04, segments: 16, spokes: 6, turns: 3 };

/** How a Crossing opens (crates/room-wasm/src/dungeon_door.rs): its kind (0 a drawbridge, 1 a flood), what opening
 *  it lays (a drawbridge's sections, a flood's floats risen), each section's platform by its number among the space's
 *  ledges and the side its hinge faces (0 east, 1 south, 2 west, 3 north), its levers (a flood's wheel), and the
 *  level of the water under it. */
export interface CrossingLaid {
  readonly kind: number;
  readonly opens: readonly Box[];
  readonly platforms: readonly number[];
  readonly hinges: readonly number[];
  readonly levers: readonly Box[];
  readonly low: number;
}

/** Whether a breakable is a Crossing's: a lever, a wheel or a flood. */
export const worksCrossing = (kind: number) => kind >= CROSSING.lever && kind <= CROSSING.flood;

/** The boxes each breakable lays once worked, by its number, as the room stands them (`crossing_opens`): a lever its
 *  section lowered, its space's n-th lever the n-th, and a flood its floats risen; none for any other. The page's
 *  camera and shots meet them as the room's shots do. */
export function crossingOpensSeen(layout: DungeonLayout): LaidBox[][] {
  const levers = new Map<number, number>();
  return (layout.breakables ?? []).map(([kind, , space]) => {
    const opens = layout.spaces?.[space ?? -1]?.crossing?.opens ?? [];
    const nth = levers.get(space ?? -1) ?? 0;
    if (kind === CROSSING.lever) levers.set(space ?? -1, nth + 1);
    const laid = kind === CROSSING.flood ? opens : kind === CROSSING.lever ? opens.slice(nth, nth + 1) : [];
    return laid.map(([minX, minY, maxX, maxY, bottom, top]) => [minX, minY, maxX, maxY, top, bottom] as const);
  });
}

/** A Crossing's piece as drawn now, into `mesh`, among every breakable `shown` (a flood rises with its wheel), a
 *  section's deck in `wood` in the hewn styles. */
export function crossingMesh(
  mesh: MeshBuilder,
  layout: DungeonLayout,
  each: Coming,
  shown: readonly Coming[],
  wood: Picture,
): void {
  const space = each.prop === undefined ? undefined : layout.spaces?.[each.prop];
  const crossing = space?.crossing;
  if (!space || !crossing) return;
  const look = layout.rooms[space.floor]?.look ?? 0;
  const set = lookOf(layout, space.floor, look).set;
  const stone: Picture = [set, ROLE.trim];
  if (each.kind === CROSSING.lever) {
    const nth = crossing.levers.findIndex((lever) => lever.every((value, axis) => value === each.solid[axis]));
    const [section, hinge] = [crossing.opens[nth], crossing.hinges[nth]];
    if (!section || hinge === undefined) return;
    // The hinge's side faces the platform; the section reaches the other way.
    const way = SIDE_STEPS[(hinge + 2) % 4] ?? [1, 0];
    leverMesh(mesh, stone, each.solid, way, ease((each.fallen ?? 0) * CROSSING_LEVER.quicker));
    const hewn = !['sanctum', 'barrow'].includes(layout.looks[look]?.style ?? '');
    sectionMesh(mesh, hewn ? wood : stone, section, way, ease(each.fallen ?? 0));
    return;
  }
  const wheel = shown.find((other) => other.kind === CROSSING.wheel && other.prop === each.prop);
  const turned = ease(wheel?.fallen ?? 0);
  if (each.kind === CROSSING.wheel) {
    wheelMesh(mesh, stone, each.solid, turned);
    return;
  }
  const water = floodWater(crossing, each, turned);
  const zone = layout.fallZones?.[each.prop ?? -1];
  if (zone && water > crossing.low + 1e-3) {
    const [west, north, east, south] = zone;
    const corners: Point[] = [
      [west, north, water],
      [east, north, water],
      [east, south, water],
      [west, south, water],
    ];
    face(mesh, [COLOUR.water, set], corners, [0, 0, 1], water);
  }
  const top = water + CROSSING_FLOAT_OVER_M;
  for (const [west, north, east, south, bottom, high] of crossing.opens)
    box(mesh, stone, [west, north, top - (high - bottom)], [east, south, top]);
}

/** A flood's water as drawn now (m): risen as far as its wheel, `turned` of the way round, has raised it, and once the
 *  room stands the floats, surging its last step as a breakable crumbles, never jumping it. */
function floodWater(crossing: CrossingLaid, flood: Coming, turned: number): number {
  const full = (crossing.opens[0]?.[5] ?? crossing.low) - CROSSING_FLOAT_OVER_M;
  const rising = crossing.low + (Math.max(crossing.low, full - CROSSING_HELD_M) - crossing.low) * turned;
  return flood.fallen === null ? rising : rising + (full - rising) * ease(flood.fallen);
}

/** Each great space's flood water as drawn now, by the space's number: none where no flood stands. A shaft of light
 *  and a waterfall end on it (dungeonSpectacle.ts). */
export function floodWaters(layout: DungeonLayout, shown: readonly Coming[]): (number | undefined)[] {
  const waters: (number | undefined)[] = [];
  for (const each of shown) {
    const crossing = each.kind === CROSSING.flood ? layout.spaces?.[each.prop ?? -1]?.crossing : undefined;
    if (!crossing || each.prop === undefined) continue;
    const wheel = shown.find((other) => other.kind === CROSSING.wheel && other.prop === each.prop);
    waters[each.prop] = floodWater(crossing, each, ease(wheel?.fallen ?? 0));
  }
  return waters;
}

/** A section reaching `way` from its hinge at its box's edge, `lowered` of the way down from upright: its deck and
 *  stringers, the iron posts behind its hinge and a chain from each to the deck's far end. */
function sectionMesh(mesh: MeshBuilder, picture: Picture, section: Box, way: Way, lowered: number): void {
  const [west, north, east, south, , top] = section;
  const along = way[0] === 0 ? south - north : east - west;
  const half = (way[0] === 0 ? east - west : south - north) / 2;
  const across: Point = [-way[1], way[0], 0];
  const hinge = plus([(west + east) / 2, (north + south) / 2, top], [way[0], way[1], 0], -along / 2);
  const angle = (1 - lowered) * (Math.PI / 2);
  const reach: Point = [way[0] * Math.cos(angle), way[1] * Math.cos(angle), Math.sin(angle)];
  // Its top lies along the hinge's line and its thickness under it, toward the platform while it stands.
  const under: Point = [-way[0] * Math.sin(angle), -way[1] * Math.sin(angle), -Math.cos(angle)];
  const spine = plus(hinge, under, CROSSING_DECK.thick / 2);
  bar(mesh, picture, [spine, plus(spine, reach, along)], [half, CROSSING_DECK.thick / 2], across);
  const { stringer } = CROSSING_DECK;
  for (const side of [-1, 1]) {
    const edge = plus(plus(hinge, across, side * (half - stringer)), under, CROSSING_DECK.thick + stringer);
    bar(mesh, picture, [edge, plus(edge, reach, along)], [stringer, stringer], across);
    const beside = plus(hinge, across, side * (half - CROSSING_POST.half));
    const foot = plus(beside, [way[0], way[1], 0], -CROSSING_POST.back);
    const head = plus(foot, [0, 0, 1], CROSSING_POST.high);
    bar(mesh, IRON, [foot, head], [CROSSING_POST.half, CROSSING_POST.half]);
    chainMesh(mesh, head, plus(beside, reach, along));
  }
}

/** A chain from `from` to `to`, its links counted from `to`, so as it pays out they run past `from`. */
function chainMesh(mesh: MeshBuilder, from: Point, to: Point): void {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const toward: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length, (to[2] - from[2]) / length];
  const { long, half } = CROSSING_LINK;
  for (let along = length % long, nth = 0; along + long * 0.7 <= length; along += long, nth += 1) {
    const start = plus(from, toward, along);
    // Each link turned a quarter from the last, as a chain's links hang.
    const halves: readonly [number, number] = nth % 2 === 0 ? [half, half / 2] : [half / 2, half];
    bar(mesh, IRON, [start, plus(start, toward, long * 0.7)], halves);
  }
}

/** A lever on its stone post in `solid`, leaning back from `way` while it stands and over toward it `thrown`. */
function leverMesh(mesh: MeshBuilder, stone: Picture, solid: Box, way: Way, thrown: number): void {
  const [x, y, bottom] = [(solid[0] + solid[2]) / 2, (solid[1] + solid[3]) / 2, solid[4]];
  const { half, post, handle, lean } = CROSSING_LEVER;
  box(mesh, stone, [x - half, y - half, bottom], [x + half, y + half, bottom + post]);
  const leans = lean * (2 * thrown - 1);
  const pivot: Point = [x, y, bottom + post];
  const grip = plus(pivot, [way[0] * Math.sin(leans), way[1] * Math.sin(leans), Math.cos(leans)], handle);
  bar(mesh, IRON, [pivot, grip], [0.035, 0.035]);
  box(mesh, IRON, plus(grip, [-0.06, -0.06, -0.06]), plus(grip, [0.06, 0.06, 0.06]));
}

/** A great iron wheel standing in `solid` on a stone stand, `turned` of its turns: its rim, its spokes and hub. */
function wheelMesh(mesh: MeshBuilder, stone: Picture, solid: Box, turned: number): void {
  const [west, north, east, south, bottom, top] = solid;
  const wide = east - west >= south - north;
  const [broad, thick] = wide ? [east - west, south - north] : [south - north, east - west];
  // Its face runs along its box's long side, its axle across it.
  const [inFace, axle]: [Point, Point] = wide
    ? [
        [1, 0, 0],
        [0, 1, 0],
      ]
    : [
        [0, 1, 0],
        [1, 0, 0],
      ];
  const radius = (broad - 0.1) / 2;
  const hub: Point = [(west + east) / 2, (north + south) / 2, Math.min(top - radius - 0.05, bottom + radius + 0.15)];
  const stand = plus(plus([0, 0, 0], inFace, 0.2), axle, thick / 2);
  box(mesh, stone, [hub[0] - stand[0], hub[1] - stand[1], bottom], [hub[0] + stand[0], hub[1] + stand[1], hub[2]]);
  const rimAt = (share: number): Point => {
    const angle = (share + turned * CROSSING_WHEEL.turns) * Math.PI * 2;
    return plus(plus(hub, inFace, Math.cos(angle) * radius), [0, 0, 1], Math.sin(angle) * radius);
  };
  const { rim, segments, spoke, spokes } = CROSSING_WHEEL;
  for (let nth = 0; nth < segments; nth += 1)
    bar(mesh, IRON, [rimAt(nth / segments), rimAt((nth + 1) / segments)], [CROSSING_WHEEL.axle, rim], axle);
  for (let nth = 0; nth < spokes; nth += 1) bar(mesh, IRON, [hub, rimAt(nth / spokes)], [spoke, spoke], axle);
  box(mesh, IRON, plus(hub, [-0.15, -0.15, -0.15]), plus(hub, [0.15, 0.15, 0.15]));
}
