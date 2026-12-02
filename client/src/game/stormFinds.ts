// What a storm washes up as the sea shows it: each bundle of wrack the sea laid for the player (crates/room/src/
// sea_storms.rs) riding the drawn swell where it floats, rocking and turning slowly, at the size the sea's ships are
// drawn (`scale`), so it is seen from the helm and gathered by sailing over it. The page decides nothing of where one
// floats.
import type { EventProp } from '../city/eventProps.ts';
import type { SeenFlotsam } from '../network/seaHarbour.ts';
import { swellHeight } from '../water/swell.ts';
import type { FriendlyWater } from './friendlyShips.ts';

/** How it rides: how far it rocks, radians, once in how long, seconds, and how slowly it turns, radians a second. */
const ROCK = { most: 0.22, seconds: 3.6, turn: 0.05 } as const;

/** The props each storm find among `pieces` is drawn with at `now` seconds on the swell of `water` at `time`. */
export function wrackProps(
  pieces: readonly SeenFlotsam[],
  now: number,
  scale: number,
  water: FriendlyWater | null,
  time: number,
): EventProp[] {
  return pieces.flatMap((piece) => {
    if (piece.kind !== 'wrack') return [];
    const [x, y] = piece.at;
    const swell = water?.swell;
    const surface = swell ? swellHeight(swell, x, y, time, water.depthAt(x, y)) : 0;
    const phase = (now / ROCK.seconds + piece.id * 0.37) * 2 * Math.PI;
    const prop: EventProp = {
      module: 'storm-wrack',
      at: [x, y, surface],
      turn: piece.id * 1.7 + now * ROCK.turn,
      scale,
      rise: 1,
      lid: 0,
      glow: 1,
      roll: Math.sin(phase) * ROCK.most,
    };
    return [prop];
  });
}
