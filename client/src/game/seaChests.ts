// The chests that float at sea as the sea shows them: each piece of the player's flotsam that is a chest (the sea
// strike's, a won event's, a captain's of the higher ranks) stands on the drawn swell as the land's event chests are
// drawn, shut, with the gold mark a fight's flotsam wears over it, so it is seen and gathered by sailing over it. The
// page decides nothing of where one floats.
import { type EventProp, chestProps } from '../city/eventProps.ts';
import type { SeenFlotsam } from '../network/seaHarbour.ts';
import { swellHeight } from '../water/swell.ts';
import type { FriendlyWater } from './friendlyShips.ts';
import { wrackMarks } from './stormFinds.ts';

/** The props each chest among `pieces` is drawn with, at the size the sea's ships are drawn (`scale`), on the swell
 *  of `water` at `time`. */
export function seaChestProps(
  pieces: readonly SeenFlotsam[],
  scale: number,
  water: FriendlyWater | null,
  time: number,
): EventProp[] {
  return pieces.flatMap((piece) => {
    if (piece.kind !== 'chest') return [];
    const [x, y] = piece.at;
    const swell = water?.swell;
    const surface = swell ? swellHeight(swell, x, y, time, water.depthAt(x, y)) : 0;
    const foot = [x, y, surface] as const;
    // The lid stands at the body's hinge: grown with the body about the chest's foot.
    return chestProps({ id: piece.id, at: [x, y, surface], tier: 1, opened: null }).map((part) => ({
      ...part,
      scale: part.scale * scale,
      at: [0, 1, 2].map((axis) => foot[axis] + (part.at[axis] - foot[axis]) * scale) as [number, number, number],
    }));
  });
}

/** The gold mark over each chest among `pieces`, as storm wrack wears it (`wrackMarks`). */
export function seaChestMarks(
  pieces: readonly SeenFlotsam[],
  eye: readonly [number, number, number],
  now: number,
  scale: number,
): number[] {
  const chests = pieces
    .filter((piece) => piece.kind === 'chest')
    .map((piece) => ({ ...piece, kind: 'wrack' as const }));
  return wrackMarks(chests, eye, now, scale);
}
