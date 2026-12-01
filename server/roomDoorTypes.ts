// The plain shapes a room's door speaks in: a course's blocks and nodes, and what became of a player's input.

/** A block of a room's course: its footprint (x east, y south, metres), its top and its underside. */
export interface CourseBlock {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly top: number;
  readonly bottom: number;
}

/** A resource node on a course: where it stands, and its island's resource by its place in the gear's list. */
export interface CourseNode {
  readonly x: number;
  readonly y: number;
  readonly resource: number;
}

/** What became of a player's input: the room took it, or why not. At sea, `too soon` is a second course in one tick,
 *  and `refused` a course the sea's law will not sail: across land, at a pace off the steps, or too long. */
export type InputAnswer = 'taken' | 'not an input' | 'out of order' | 'no such player' | 'too soon' | 'refused';

/** By the door's numbers (room-wasm's TAKEN, NOT_AN_INPUT, OUT_OF_ORDER, NO_SUCH_PLAYER, TOO_SOON, REFUSED). */
export const ANSWERS: readonly InputAnswer[] = [
  'taken',
  'not an input',
  'out of order',
  'no such player',
  'too soon',
  'refused',
];
