// What the city crate writes of a social space's keepers and townsfolk: their stations, the ways they walk, the posts
// they keep and its houses' doors, read by a node's plan and by an explore hub's layout alike.

type Point = readonly [number, number];

/** A station in a social space's arcades (the city crate's `Station`): what it is, where its keeper stands, and its
 *  counter, where a player comes to it. */
export interface StationInfo {
  readonly kind: string;
  readonly keeper: Point;
  readonly counter: Point;
}

/** A point of a social space's ways (the city crate's `WayPoint`): where it stands, and what it is, as
 *  "counter:mage" or "view:seaward-2", or "" for a plain turn. */
export interface WayPoint {
  readonly at: Point;
  readonly name: string;
}

/** The ways a social space's townsfolk walk: its points, and the links between them by their place among the points,
 *  each walked either way. */
export interface Ways {
  readonly points: readonly WayPoint[];
  readonly links: readonly (readonly [number, number])[];
}

/** What someone does at a post: a move the forge draws for every townsfolk garment, an instrument's naming it. */
export type Task =
  | 'idle'
  | 'sweep'
  | 'carry'
  | 'smith'
  | 'gesture'
  | 'drink'
  | 'dance'
  | 'juggle'
  | 'charm'
  | 'hold'
  | 'pray'
  | 'play_lute'
  | 'play_flute'
  | 'play_recorder'
  | 'play_tambourine';

/** Who keeps a post: one person always there, one walking the posts of a round in turn, or the walkers by. */
export type Keep = 'kept' | 'visited' | { readonly round: number };

/** A place where someone works, plays or stays (the city crate's `Post`): their task, where they stand and face (the
 *  compass bearing, `bearingTo`), who keeps it, and the way point it is reached from, by its place among the points. */
export interface Post {
  readonly task: Task;
  readonly at: Point;
  readonly facing: number;
  readonly keep: Keep;
  readonly reached_from: number;
}

/** A house's shared door, a home bought behind it, in Overlook or Underbough (the city crate's `hub::homes`): the
 *  house's key, the middle of its door's foot, where one stands before it, and the way they face to it (radians
 *  clockwise from north). */
export interface HomeDoor {
  readonly key: string;
  readonly door: Point;
  readonly stand: Point;
  readonly facing: number;
}
