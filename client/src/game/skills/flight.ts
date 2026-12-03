// What a blow or a fall throws, as the renderer will draw it: each piece flies its arc from where it left, comes down
// on the ground, lies a while and sinks away, all as functions of the time since it was thrown, the same at any frame
// rate. A blow throws chips from where it struck, out toward the striker, to fall at the work's foot.
import type { Vec3 } from './contact.ts';

/** The world's pull, metres a second squared, and the longest a piece is in the air. */
export const GRAVITY = 9.81;
const FLY_MOST_S = 1.5;

/** A piece's kind, for its picture: a chip, a log, a clump of leaves, a branch, or a puff of dust. */
export type PieceKind = 'chip' | 'log' | 'leaves' | 'branch' | 'dust';

/** A piece thrown: where from and how fast (metres a second), when it comes down and the height it lies at, then how
 *  long it lies before it sinks and how long the sinking takes, seconds. Dust rises and thins instead. */
export interface Piece {
  readonly kind: PieceKind;
  readonly from: Vec3;
  readonly velocity: Vec3;
  readonly lands: number;
  readonly floor: number;
  readonly lieS: number;
  readonly sinkS: number;
}

/** Dust: how fast it rises at first, metres a second, slowing to nothing as it thins away over its life. */
export const DUST = { rise: 0.45, seconds: 2.2 } as const;

/** The chips a blow throws: how many (a plain blow, a clean one, the one that breaks a rock); where they leave from,
 *  `face` metres toward the striker from the struck point, `spread` either way; how fast, `out` toward the striker and
 *  `up` (least and most), `side` either way across; how long they lie and sink, seconds. */
export const CHIPS = {
  plain: 3,
  clean: 5,
  last: 7,
  face: 0.35,
  spread: 0.12,
  out: [1.1, 2.4],
  up: [1.4, 3],
  side: 1.1,
  lieS: 1.2,
  sinkS: 0.35,
} as const;

/** How many chips a landed blow throws: the one that breaks the work the most, a clean one more. */
export const chipsFor = (last: boolean, clean: boolean): number =>
  last ? CHIPS.last : clean ? CHIPS.clean : CHIPS.plain;

/** When a piece thrown from `from` at `velocity` comes down onto `floor`, seconds, and the height it lies at. */
export function landing(from: Vec3, velocity: Vec3, floor: number): { readonly seconds: number; readonly at: number } {
  const roots = velocity[2] * velocity[2] + 2 * GRAVITY * (from[2] - floor);
  const seconds = roots > 0 ? (velocity[2] + Math.sqrt(roots)) / GRAVITY : 0;
  if (seconds < FLY_MOST_S) return { seconds, at: floor };
  return { seconds: FLY_MOST_S, at: from[2] + velocity[2] * FLY_MOST_S - (GRAVITY * FLY_MOST_S * FLY_MOST_S) / 2 };
}

/** A piece of `kind` thrown from `from` at `velocity` toward `floor`, lying `lieS` and sinking over `sinkS`. */
export function thrown(kind: PieceKind, from: Vec3, velocity: Vec3, floor: number, lieS: number, sinkS: number): Piece {
  const down = landing(from, velocity, floor);
  return { kind, from, velocity, lands: down.seconds, floor: down.at, lieS, sinkS };
}

/** Where `piece` is `seconds` after it was thrown, and how far it has sunk (0 to 1; for dust, how far it has thinned);
 *  null once it is gone. */
export function pieceAt(piece: Piece, seconds: number): { readonly at: Vec3; readonly sunk: number } | null {
  const time = Math.max(0, seconds);
  const [east, south, up] = piece.from;
  if (piece.kind === 'dust') {
    if (time >= DUST.seconds) return null;
    return {
      at: [east, south, up + DUST.rise * (time - (time * time) / (2 * DUST.seconds))],
      sunk: time / DUST.seconds,
    };
  }
  const aloft = Math.min(time, piece.lands);
  const height = time >= piece.lands ? piece.floor : up + piece.velocity[2] * aloft - (GRAVITY * aloft * aloft) / 2;
  const place: Vec3 = [east + piece.velocity[0] * aloft, south + piece.velocity[1] * aloft, height];
  const sinking = time - piece.lands - piece.lieS;
  if (sinking <= 0) return { at: place, sunk: 0 };
  const sunk = sinking / piece.sinkS;
  return sunk >= 1 ? null : { at: place, sunk };
}

/** The `count` chips a blow throws from `struck`, out toward `eye` and up, to fall on `floor`. */
export function shedChips(struck: Vec3, eye: Vec3, count: number, floor: number, random: () => number): Piece[] {
  let [east, south] = [eye[0] - struck[0], eye[1] - struck[1]];
  const length = Math.hypot(east, south);
  [east, south] = length > 1e-6 ? [east / length, south / length] : [0, -1];
  const [sideEast, sideSouth] = [-south, east];
  const between = (range: readonly [number, number]) => range[0] + random() * (range[1] - range[0]);
  return Array.from({ length: count }, () => {
    const [aside, high] = [(2 * random() - 1) * CHIPS.spread, (2 * random() - 1) * CHIPS.spread];
    const [out, sideways, up] = [between(CHIPS.out), (2 * random() - 1) * CHIPS.side, between(CHIPS.up)];
    const from: Vec3 = [
      struck[0] + east * CHIPS.face + sideEast * aside,
      struck[1] + south * CHIPS.face + sideSouth * aside,
      struck[2] + high,
    ];
    const velocity: Vec3 = [east * out + sideEast * sideways, south * out + sideSouth * sideways, up];
    return thrown('chip', from, velocity, floor, CHIPS.lieS, CHIPS.sinkS);
  });
}
