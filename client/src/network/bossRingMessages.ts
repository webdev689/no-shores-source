// A boss's ring as the room's snapshot sends it, while it stands round its fight; and the Saltworm Warrens' hollow
// wall (crates/room/src/saltfang.rs), each a few numbers on the snapshot.
import type { Snapshot } from '../../../generated/messages/ts/overlook/wire.ts';

/** A boss's ring as the snapshot sends it, its middle's x and y and its radius; none for any other count. */
export function ringOf(numbers: Float64Array | null): readonly [number, number, number] | null {
  const [x, y, radius] = numbers ?? [];
  return numbers?.length === 3 && x !== undefined && y !== undefined && radius !== undefined ? [x, y, radius] : null;
}

/** The Warrens' hollow wall as the snapshot sends it: its foot (x, y, z), the way it faces into its room (radians
 *  clockwise from north), and whether it has given way. */
export interface Hollow {
  readonly at: readonly [number, number, number];
  readonly facing: number;
  readonly open: boolean;
}

/** What a snapshot on land says of a boss's ring and the hollow wall: null while there is none. */
export interface RingPart {
  /** A boss's ring standing round its fight: its middle's x, y and radius; null while down and elsewhere. */
  readonly bossRing?: readonly [number, number, number] | null;
  readonly hollow?: Hollow | null;
}

/** The hollow wall a snapshot's five numbers say; none for any other count. */
export function hollowOf(numbers: Float64Array | null): Hollow | null {
  const [x = 0, y = 0, z = 0, facing = 0, open = 0] = numbers ?? [];
  return numbers?.length === 5 ? { at: [x, y, z], facing, open: open === 1 } : null;
}

/** The boss's ring and the hollow wall a snapshot sends. */
export function ringPartOf(snapshot: Snapshot): RingPart {
  return { bossRing: ringOf(snapshot.bossRingArray()), hollow: hollowOf(snapshot.hollowArray()) };
}
