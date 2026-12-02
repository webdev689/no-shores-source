// What a storm washes up as the sea shows it: each bundle of wrack the sea laid for the player (crates/room/src/
// sea_storms.rs) riding the drawn swell where it floats, rocking and turning slowly, at the size the sea's ships are
// drawn (`scale`), and over it the gold mark a fight's flotsam wears, as large on the screen at any distance, so it is
// found from the helm and gathered by sailing over it. The page decides nothing of where one floats.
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

/** Its mark stands this far over it (metres, at the ships' size), at least this large and this share of its distance
 *  from the eye, so some ten pixels across wherever it lies; gold, as a fight's flotsam is marked
 *  (`ships/flotsam.ts`). */
const MARK = { overM: 2.5, leastM: 0.3, share: 0.008, colour: [1, 0.8, 0.25] } as const;

/** The gold diamond over each storm find among `pieces`, facing the eye at `eye`, as vertices measured from the eye
 *  (`MarkDraw`'s seven numbers each: x, y, z, red, green, blue, opacity). */
export function wrackMarks(
  pieces: readonly SeenFlotsam[],
  eye: readonly [number, number, number],
  now: number,
  scale: number,
): number[] {
  const vertices: number[] = [];
  for (const piece of pieces) {
    if (piece.kind !== 'wrack') continue;
    const [east, south] = [piece.at[0] - eye[0], piece.at[1] - eye[1]];
    const up = MARK.overM * scale + Math.sin(now * 3 + piece.id) * 0.1 * scale - eye[2];
    const away = Math.hypot(east, south, up);
    const half = Math.max(MARK.leastM * scale, away * MARK.share);
    const flat = Math.max(1e-6, Math.hypot(east, south));
    // Across the line of sight, level: the diamond faces the eye.
    const [acrossX, acrossY] = [(-south / flat) * half, (east / flat) * half];
    const corner = (x: number, y: number, z: number) => vertices.push(x, y, z, ...MARK.colour, 1);
    const [top, bottom, left, right] = [
      [east, south, up + half * 1.4],
      [east, south, up - half * 1.4],
      [east - acrossX, south - acrossY, up],
      [east + acrossX, south + acrossY, up],
    ] as const;
    for (const [one, other] of [
      [top, left],
      [left, bottom],
      [bottom, right],
      [right, top],
    ] as const) {
      corner(...one);
      corner(...other);
      corner(east, south, up);
    }
  }
  return vertices;
}
