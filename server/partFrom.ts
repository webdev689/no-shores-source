import type { Keeper } from './keeping.ts';

/** Lets a player go from a room: their chests are opened for them, what still lies for them goes to their mail, then
 *  their character's last save reads it, and only then does the room let them go. `guarded` runs a call into the room,
 *  catching a fault in it. */
export function partFrom(
  room: { parting(player: number): void; mailLying(player: number): void; leave(player: number): void },
  keeper: Pick<Keeper, 'leave'> | null,
  player: number,
  guarded: (call: () => void) => void,
): void {
  guarded(() => room.parting(player));
  guarded(() => room.mailLying(player));
  void keeper?.leave(player);
  guarded(() => room.leave(player));
}

/** Lets a player go (`part`) once what they still have under way is settled, so their last save holds it: at an
 *  outpost what their errands give back, in a dwelling the answer to their ask. A settling that fails still lets them
 *  go, or their body would stay in the room and their last save never be made. */
export function partWhenSettled(
  hosts: {
    readonly outpost: { settled(player: number): Promise<void> } | null;
    readonly dwelling: { settled(player: number): Promise<void> } | null;
  },
  player: number,
  part: () => void,
): void {
  const settling = hosts.outpost?.settled(player) ?? hosts.dwelling?.settled(player);
  if (settling) void settling.then(part, part);
  else part();
}
