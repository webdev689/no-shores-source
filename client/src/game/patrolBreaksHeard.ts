// What the page has heard of what a hit broke in the patrol it stands in: its room's snapshots' bits
// (crates/room/src/breakables.rs), which the land's drawing of its breakables reads (patrolBreakables.ts).

/** What the page has heard of the patrol it stands in: its id, the bits of its room's last snapshot, and how many
 *  rooms have been joined, so a room joined again is heard afresh. */
export const PATROL_BREAKS: { node: string | null; bits: readonly number[]; joined: number } = {
  node: null,
  bits: [],
  joined: 0,
};

/** Hears a room's snapshot's bits for the place `node` is, a patrol's alone (a dungeon's are its own). */
export function heardBreaks(
  node: { readonly id: string; readonly kind: string } | undefined,
  bits: readonly number[],
): void {
  if (node?.kind !== 'patrol') return;
  PATROL_BREAKS.node = node.id;
  PATROL_BREAKS.bits = bits;
}
