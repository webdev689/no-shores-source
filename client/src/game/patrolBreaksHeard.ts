// What the page has heard of what a hit broke in the patrol it stands in: its room's snapshots' bits
// (crates/room/src/breakables.rs), which the land's drawing of its breakables reads (patrolBreakables.ts).

/** What the page has heard of the patrol it stands in: its id and the bits of its room's last snapshot. */
export const PATROL_BREAKS: { node: string | null; bits: readonly number[] } = { node: null, bits: [] };

/** A room joined: nothing is heard of any patrol until its first snapshot, which is heard whole. */
export function joinedRoom(): void {
  PATROL_BREAKS.node = null;
  PATROL_BREAKS.bits = [];
}

/** Hears a room's snapshot's bits for the place `node` is, a patrol's alone (a dungeon's are its own). */
export function heardBreaks(
  node: { readonly id: string; readonly kind: string } | undefined,
  bits: readonly number[],
): void {
  if (node?.kind !== 'patrol') return;
  PATROL_BREAKS.node = node.id;
  PATROL_BREAKS.bits = bits;
}
