// A landmass's node layouts as the layout crate serialises them (the land worker hands them over as JSON), and what
// the game reads off them: each node's section and spawns, and which layouts stand near a point.
import type { CityPlant, Pad, Solid, Square, Way } from '../city/plan.ts';
import type { HomeDoor, Post, StationInfo, Ways } from '../city/townsfolk.ts';
import type { Grain } from '../city/walkGrain.ts';
import { breakablesOf } from './smashing.ts';
import type { LaidBreakable } from '../laidBreakable.ts';

type Point = readonly [number, number];

/** A model a layout stood on the land: origin (east, south, up), yaw in degrees, and the ground it covers. */
export interface Seated {
  readonly model: number;
  readonly at: readonly [number, number, number];
  readonly yaw: number;
  readonly building: boolean;
  readonly footprint: readonly [number, number, number, number];
  /** A building walked into: its doorways stand open onto its rooms. */
  readonly open: boolean;
}

/** A path: its tier, its points and the ground's height at each, and its river crossings. */
export interface LaidPath {
  readonly tier: 'track' | 'footpath';
  readonly points: readonly Point[];
  readonly heights: readonly number[];
  readonly crossings: readonly (readonly [Point, Point])[];
}

/** One area of a layout. */
export interface LayoutArea {
  readonly kind: string;
  readonly name: string;
  readonly at: Point;
  readonly radius: number;
  readonly leads_to?: string;
  /** A gate that crosses to another patrol area of the island (the layout crate's `crossings`). */
  readonly crosses?: boolean;
}

/** A site a layout marks (the layout crate's `Site`): what it is for, where, how much ground it takes, and what it
 *  holds or leads to. */
export interface LaidSite {
  readonly kind:
    'landing' | 'gate' | 'event' | 'beacon' | 'resource' | 'foes' | 'objective' | 'door' | 'chest' | 'folk';
  readonly at: Point;
  readonly radius: number;
  readonly holds?: string;
  /** Where a resource's node stands: before its dressing, toward its path; none off the section's floor. */
  readonly node?: Point;
  /** Which way a chest's place faces, radians clockwise from north. */
  readonly facing?: number;
}

/** A run breaking off a patrol area, as the layout crate writes it: its kind, its mouth, its line and its beats. */
export interface LaidRun {
  readonly name: string;
  readonly kind: string;
  readonly place: string;
  readonly mouth: Point;
  readonly line: readonly Point[];
  readonly beats: readonly { readonly at: Point; readonly radius: number; readonly level: number }[];
  readonly door: Point;
}

/** An explore hub's town (the layout crate's `explore_hub::Hub`): its drawn ring's bounds (read as a city's plaza's
 *  by the townsfolk and the held map) and level, its keepers' stations, its townsfolk's ways and posts, its trees and
 *  bushes, its places by name, the grain of its walks' flagstones (each by its place among the layout's solids), the
 *  trodden earth fraying from its flagstones into the grass, its ride's end into its forest, where a trip sets out and
 *  comes home, and its Pathway Gate. */
export interface LaidHub {
  readonly bounds: readonly [number, number, number, number];
  readonly level: number;
  readonly stations: readonly StationInfo[];
  readonly ways: Ways;
  readonly posts: readonly Post[];
  readonly plants: readonly CityPlant[];
  readonly areas: readonly { readonly name: string; readonly at: Point }[];
  readonly grains: readonly Grain[];
  readonly verges: readonly Way[];
  readonly forest: Point;
  /** Its Pathway Gate, where its missions are begun: the arch's middle and the bearing into the town. */
  readonly pathway: readonly [number, number, number];
  /** Its houses' doors, each a home bought behind it; none where it has no house to buy. */
  readonly homes?: readonly HomeDoor[];
}

/** A node's layout. */
export interface NodeLayout {
  readonly id: string;
  readonly kind: string;
  readonly name: string;
  readonly theme: string;
  readonly ring: readonly Point[];
  readonly spawns: readonly Point[];
  /** Where a body stands at each of its landing zones, its landing's first; none written when it has none. */
  readonly landings?: readonly Point[];
  /** Where its brief asks for patrol tasks, its patrol beacons, a task taken at each; none written when it has none. */
  readonly patrol_beacons?: readonly Point[];
  readonly areas: readonly LayoutArea[];
  readonly paths: readonly LaidPath[];
  readonly sites: readonly LaidSite[];
  readonly buildings: readonly Seated[];
  readonly props: readonly Seated[];
  /** Its villages' streets and lanes, and their squares (a green, a market, a field, a clearing). */
  readonly ways: readonly Way[];
  readonly squares: readonly Square[];
  readonly solids: readonly Solid[];
  /** The rooms of the buildings walked into: linings, floors, ceilings, stairs. */
  readonly rooms: readonly Solid[];
  readonly pads: readonly Pad[];
  /** The linear combat areas breaking off a patrol area; none written when it has none. */
  readonly runs?: readonly LaidRun[];
  /** The kinds of its climate's nature it plants and where each stands, and how much each is grown over its kind
   *  where it is (an explore hub's great trees); none written when it plants none. */
  readonly plantings?: readonly { readonly kind: string; readonly points: readonly Point[]; readonly scale?: number }[];
  /** The stone its cliffs and rubble wear where it is not its climate's; none written when it is. */
  readonly stone?: string;
  /** The land it carves: its claim, and the wings (capsules `[x1, y1, x2, y2, half]`) that carry it past its ring. */
  readonly sculpt?: { readonly claim: readonly Point[]; readonly wings?: readonly (readonly number[])[] };
  /** In a patrol area, what a player's hit breaks; none written when it has none. */
  readonly breakables?: readonly LaidBreakable[];
  /** An explore hub's town, where one stands in it; none written for any other. */
  readonly hub?: LaidHub;
  /** Where a harbour's ships lie, each its middle and the bearing her bow points (radians clockwise from north): the
   *  first at the berth beside its quay, the rest at anchor off it; none written where it has none. */
  readonly moorings?: readonly (readonly [number, number, number])[];
}

/** The track's and the footpath's widths, metres, as the layout crate lays them. */
export const PATH_WIDTH_M = { track: 4.5, footpath: 2.6 } as const;

/** A place a quest names in a node: one of its areas, or one of its runs at its mouth. */
export interface NodePlace {
  readonly name: string;
  readonly at: Point;
  readonly radius: number;
}

/** How far a run's place reaches round its mouth, metres, as the bake has it. */
export const RUN_REACH_M = 25;

/** A layout's places, as its node file names them for the rules: each area within its radius, then each run within
 *  `RUN_REACH_M` of its mouth, but a run whose name an area has already (Moorhold is both), which the area keeps. */
export function placesOf(layout: Pick<NodeLayout, 'areas' | 'runs'>): NodePlace[] {
  const areas = layout.areas.map(({ name, at, radius }) => ({ name, at, radius }));
  const runs = (layout.runs ?? []).filter((run) => !areas.some((area) => area.name === run.name));
  return [...areas, ...runs.map(({ name, mouth }) => ({ name, at: mouth, radius: RUN_REACH_M }))];
}

/** The way straight in at each run's mouth that is a place of its own (`placesOf`), radians clockwise from north: from
 *  its mouth along its line's first leg, as the bake's `headings_of` writes them for its rooms, which read a search's
 *  bearings there from it. */
export function headingsOf(layout: Pick<NodeLayout, 'areas' | 'runs'>): Record<string, number> {
  const runs = (layout.runs ?? []).filter((run) => !layout.areas.some((area) => area.name === run.name));
  return Object.fromEntries(
    runs.map(({ name, mouth, line, door }) => {
      const toward = line[1] ?? door;
      return [name, Math.atan2(toward[0] - mouth[0], mouth[1] - toward[1])];
    }),
  );
}

/** A layout's landing zones, each named for the place nearest it, where a body lands, as the bake's `landings_of`
 *  writes them for its rooms. */
export function landingsOf(layout: Pick<NodeLayout, 'areas' | 'landings'>): NodePlace[] {
  const named = layout.areas.filter((area) => area.name !== '');
  return (layout.landings ?? []).flatMap((stand) => {
    const far = (area: LayoutArea) => Math.hypot(area.at[0] - stand[0], area.at[1] - stand[1]);
    const nearest = named.reduce<LayoutArea | null>(
      (best, area) => (!best || far(area) < far(best) ? area : best),
      null,
    );
    return nearest ? [{ name: nearest.name, at: stand, radius: 0 }] : [];
  });
}

/** A layout's runs' sealed doors, each its run's name and its door's middle, reached from 0 m, as the bake's
 *  `doors_of` writes them: where its room lays the passages' mouths. */
export function doorsOf(layout: Pick<NodeLayout, 'runs'>): NodePlace[] {
  return (layout.runs ?? []).map(({ name, door }) => ({ name, at: door, radius: 0 }));
}

/** A node as the game holds it: its id, its section, its spawns, its section's middle and its places. */
interface Placed {
  readonly id: string;
  readonly ring: readonly Point[];
  readonly spawns: readonly Point[];
  readonly centre: Point;
  readonly resources?: readonly { readonly at: Point; readonly holds?: string }[];
  readonly foes?: readonly Point[];
  readonly folk?: readonly { readonly at: Point; readonly radius: number }[];
  readonly places?: readonly NodePlace[];
  readonly headings?: Readonly<Record<string, number>>;
  readonly doors?: readonly NodePlace[];
  readonly landings?: readonly NodePlace[];
  readonly beacons?: readonly Point[];
  readonly paths?: readonly (readonly Point[])[];
  /** A patrol's chest places (x, y, facing) and its props (model, box across, origin's height), of which a room
   *  playing alone keeps those that hold things. */
  readonly chests?: readonly (readonly [number, number, number])[];
  readonly holderProps?: readonly (readonly [number, number, number, number, number, number])[];
  /** A patrol's breakables, as its room lays them. */
  readonly breakables?: readonly LaidBreakable[];
  /** An explore hub's town as a social space's: its keepers, its townsfolk's ways and posts, its plaza, its houses'
   *  doors, its ride's end into its forest, and its Pathway Gate. */
  readonly stations?: readonly StationInfo[];
  readonly ways?: Ways;
  readonly posts?: readonly Post[];
  readonly visitorSpots?: readonly Point[];
  readonly plazaBounds?: readonly [number, number, number, number];
  readonly forest?: Point;
  readonly pathway?: readonly [number, number, number];
  readonly homes?: readonly HomeDoor[];
}

/** The drawn nodes with each laid node's section, spawns and places in place of the ring it was drawn with, its
 *  resource places, where its room's nodes stand, every foes' site it lays (its territories: its camps', ruins',
 *  keeps', wrecks', arenas', covens' and caves' areas and its runs' beats), where its room stands groups, each in the
 *  layout's order (as the bake writes them), and its folk sites (its hamlets, farms and mills), where its folk walk; an
 *  explore hub's town as a city's social space's (`socialNode`), so its townsfolk walk and its keepers answer. */
export function laidNodes<Node extends Placed>(drawn: readonly Node[], layouts: readonly NodeLayout[]): Node[] {
  const byId = new Map(layouts.map((layout) => [layout.id, layout]));
  return drawn.map((node) => {
    const laid = byId.get(node.id);
    if (!laid || laid.ring.length < 3 || !laid.spawns.length) return node;
    const sum = laid.ring.reduce((total, point) => [total[0] + point[0], total[1] + point[1]] as const, [
      0, 0,
    ] as const);
    // An explore hub's middle is its town's: its section runs on along the ride out of it.
    const frame = laid.hub?.bounds;
    const centre = frame
      ? ([(frame[0] + frame[2]) / 2, (frame[1] + frame[3]) / 2] as const)
      : ([sum[0] / laid.ring.length, sum[1] / laid.ring.length] as const);
    const resources = laid.sites.flatMap(({ kind, node, holds }) =>
      kind === 'resource' && node ? [{ at: node, holds }] : [],
    );
    const foes = laid.sites.flatMap(({ kind, at }) => (kind === 'foes' ? [at] : []));
    const folk = laid.sites.flatMap(({ kind, at, radius }) => (kind === 'folk' ? [{ at, radius }] : []));
    const paths = laid.paths.map((path) => path.points);
    const finds = laid.kind === 'patrol' ? { ...findsOf(laid), breakables: breakablesOf(laid) } : {};
    const [places, doors, landings] = [placesOf(laid), doorsOf(laid), landingsOf(laid)];
    const town = laid.hub
      ? {
          stations: laid.hub.stations,
          ways: laid.hub.ways,
          posts: laid.hub.posts,
          visitorSpots: [],
          plazaBounds: laid.hub.bounds,
          forest: laid.hub.forest,
          pathway: laid.hub.pathway,
          ...(laid.hub.homes ? { homes: laid.hub.homes } : {}),
        }
      : {};
    return {
      ...node,
      ring: laid.ring,
      spawns: laid.spawns,
      centre,
      resources,
      foes,
      folk,
      places,
      headings: headingsOf(laid),
      doors,
      landings,
      beacons: laid.patrol_beacons ?? [],
      paths,
      ...finds,
      ...town,
    };
  });
}

/** A patrol's chest places, each x, y and the way it faces, and its props, each its model, its box across and its
 *  origin's height, as a room playing alone takes them: it keeps those that hold things, as the bake does for the
 *  server (crates/room-wasm finds_door.rs). */
export function findsOf(laid: Pick<NodeLayout, 'sites' | 'props'>): Required<Pick<Placed, 'chests' | 'holderProps'>> {
  const chests = laid.sites.flatMap(({ kind, at, facing }) =>
    kind === 'chest' ? [[at[0], at[1], facing ?? 0] as const] : [],
  );
  const holderProps = laid.props.map(({ model, footprint, at }) => [model, ...footprint, at[2]] as const);
  return { chests, holderProps };
}

/** A layout's bounds: its ring's, west, north, east and south. */
export function layoutBounds(layout: Pick<NodeLayout, 'ring'>): [number, number, number, number] {
  const eastings = layout.ring.map((point) => point[0]);
  const southings = layout.ring.map((point) => point[1]);
  return [Math.min(...eastings), Math.min(...southings), Math.max(...eastings), Math.max(...southings)];
}

/** The layouts whose section comes within `reach` metres of a point (by their bounds), in their order. */
export function layoutsNear<Laid extends Pick<NodeLayout, 'ring'>>(
  layouts: readonly Laid[],
  spot: Point,
  reach: number,
): Laid[] {
  return layouts.filter((layout) => {
    if (layout.ring.length < 3) return false;
    const [west, north, east, south] = layoutBounds(layout);
    const across = Math.max(west - spot[0], 0, spot[0] - east);
    const down = Math.max(north - spot[1], 0, spot[1] - south);
    return Math.hypot(across, down) <= reach;
  });
}

/** How a frame's layouts follow the eye: once it has moved `regather` metres from where they were last gathered, the
 *  layouts within `reach` are gathered again and `moved` told; `changed` is told when the set of them differs from the
 *  set last built, once `ready` (whatever builds them has come). Called once a frame before anything is drawn. */
export function layoutFollower(
  layouts: readonly NodeLayout[],
  reach: number,
  regather: number,
  moved: (near: readonly NodeLayout[], at: Point) => void,
  changed: (near: readonly NodeLayout[]) => void,
): (eye: Point, ready: boolean) => void {
  let [gatheredAt, near, built]: [Point | null, readonly NodeLayout[], string | null] = [null, [], null];
  return (eye, ready) => {
    if (!gatheredAt || Math.hypot(eye[0] - gatheredAt[0], eye[1] - gatheredAt[1]) >= regather) {
      gatheredAt = [eye[0], eye[1]];
      near = layoutsNear(layouts, gatheredAt, reach);
      moved(near, gatheredAt);
    }
    const names = near.map((layout) => layout.id).join(',');
    if (!ready || names === built) return;
    built = names;
    changed(near);
  };
}
