// A worked tree's answer, as the renderer will draw it. Each blow on the wood shudders it, its crown swinging across
// the striker's view and a little away, settling, its root still. The cut stands on the bark where it opened, wider and
// taller as it deepens. Felled, the tree turns about its root away from the striker, slowly and then all at once; where
// it strikes the ground it breaks into logs that hop and lie along its line, its crown into leafy clumps and branches,
// under dust; then its stump stands. Each a function of the time since it began. World metres: x east, y south, z up.
import type { Vec3 } from './contact.ts';
import { DUST, type Piece, landing, thrown } from './flight.ts';
import type { Cut } from './chopAct.ts';

/** The shudder: how far the crown leans at its first swing (a share of the tree's height), how often it swings a
 *  second, how fast it settles (seconds to a third), how long it lasts, and how much of it is away from the striker
 *  against across their view. */
export const SHUDDER = { lean: 0.035, hertz: 2.6, settleS: 0.28, seconds: 0.9, away: 0.5 } as const;

/** The fall: how long it takes to strike the ground, seconds, and the angle it lies at (radians from upright). */
export const FALL = { seconds: 1.5, lie: Math.PI / 2 - 0.04 } as const;

/** The pieces' lives, seconds: how long a log lies before it sinks, the rest lie, and a sinking takes; and how near a
 *  log the feet take it, metres. */
export const DEBRIS = { logLieS: 45, lieS: 9, sinkS: 1.2, takeM: 1.3 } as const;

/** How much wider and taller the cut stands than a chop's bite once the tree is felled. */
export const CUT_GROWS = { wide: 1.4, tall: 1.2 } as const;
/** How far proud of the trunk's side the cut is drawn, metres. */
const CUT_PROUD = 0.03;

type Way = readonly [number, number];

/** The crown's lean `seconds` into a shudder, a share of the tree's height: away first, then back and settling. */
export const shudderAt = (seconds: number): number =>
  seconds >= 0 && seconds < SHUDDER.seconds
    ? SHUDDER.lean * Math.exp(-seconds / SHUDDER.settleS) * Math.sin(2 * Math.PI * SHUDDER.hertz * seconds)
    : 0;

/** The way along the ground a tree at `foot` struck from `eye` leans: across the striker's view, to their right as the
 *  axe's swing carries, and a little away. A sway straight away would barely show from where the axe is held. */
export function shudderWay(foot: Vec3, eye: Vec3): Way {
  const [east, south] = fallWay(foot, eye);
  const [wayEast, waySouth] = [-south + east * SHUDDER.away, east + south * SHUDDER.away];
  const length = Math.hypot(wayEast, waySouth);
  return [wayEast / length, waySouth / length];
}

/** The way along the ground a tree at `foot` falls, struck from `eye`: away from the striker. */
export function fallWay(foot: Vec3, eye: Vec3): Way {
  const [east, south] = [foot[0] - eye[0], foot[1] - eye[1]];
  const length = Math.hypot(east, south);
  return length < 1e-6 ? [0, -1] : [east / length, south / length];
}

/** How far a felled tree has turned from upright `seconds` after it began to fall, radians: slowly, then all at once,
 *  lying once it strikes the ground. */
export const fallAngle = (seconds: number): number =>
  seconds <= 0 ? 0 : seconds >= FALL.seconds ? FALL.lie : FALL.lie * (seconds / FALL.seconds) ** 2;

/** Where the cut stands on the bark of a trunk at `foot`, `radius` across. */
export function cutPoint(foot: Vec3, cut: Cut, radius: number): Vec3 {
  const out = radius + CUT_PROUD;
  return [foot[0] + Math.sin(cut.bearing) * out, foot[1] - Math.cos(cut.bearing) * out, foot[2] + cut.height];
}

/**
 * The pieces a felled tree breaks into where it strikes, thrown from the moment it lands: `foot` its foot, `way` its
 * fall's way along the ground, `height` the tree's, `floor` the ground's height under a point where it is known (else
 * the foot's). Logs along the trunk's line, a hop each; leafy clumps and branches about where the crown struck, thrown
 * up and out; dust along the line; splinters at the stump. Each leaves from over the ground and lies where it comes
 * down.
 */
export function breakApart(
  foot: Vec3,
  way: Way,
  height: number,
  random: () => number,
  floor?: (east: number, south: number) => number,
): Piece[] {
  const tall = Math.max(3, height || 6);
  const across: Way = [-way[1], way[0]];
  const ground = (east: number, south: number): number => floor?.(east, south) ?? foot[2];
  const place = (along: number, side: number, up: number): Vec3 => {
    const [east, south] = [foot[0] + way[0] * along + across[0] * side, foot[1] + way[1] * along + across[1] * side];
    return [east, south, ground(east, south) + up];
  };
  const either = (most: number) => (random() * 2 - 1) * most;
  // Where it comes down on level ground from where it left, then the ground there.
  const lying = (kind: Piece['kind'], from: Vec3, velocity: Vec3, lieS: number) => {
    const { seconds } = landing(from, velocity, ground(from[0], from[1]));
    const down = ground(from[0] + velocity[0] * seconds, from[1] + velocity[1] * seconds);
    return thrown(kind, from, velocity, down, lieS, DEBRIS.sinkS);
  };
  const pieces: Piece[] = [];
  const logs = Math.max(3, Math.min(6, Math.round(tall / 2.2)));
  for (let log = 0; log < logs; log++) {
    const along = 0.9 + ((tall * 0.62 - 0.9) * (log + 0.5)) / logs;
    const from = place(along, either(0.25), 0.35);
    const hop = either(0.8);
    pieces.push(lying('log', from, [across[0] * hop, across[1] * hop, 1 + random() * 1.4], DEBRIS.logLieS));
  }
  const crown = tall * 0.78;
  for (let clump = 0; clump < 9; clump++) {
    const [out, side] = [1 + random() * 2.4, either(2.2)];
    const from = place(crown + either(tall * 0.15), side * 0.4, 0.5 + random() * 0.6);
    const velocity: Vec3 = [
      way[0] * out * 0.5 + across[0] * side,
      way[1] * out * 0.5 + across[1] * side,
      1.8 + random() * 2.4,
    ];
    pieces.push(lying(clump % 3 === 2 ? 'branch' : 'leaves', from, velocity, DEBRIS.lieS));
  }
  for (let puff = 0; puff < 4; puff++)
    pieces.push(lying('dust', place(tall * (0.25 + 0.18 * puff), either(0.6), 0), [0, 0, DUST.rise], 0));
  for (let splinter = 0; splinter < 6; splinter++) {
    const turn = random() * Math.PI * 2;
    const [out, up] = [1 + random() * 1.5, 1.5 + random() * 1.5];
    pieces.push(lying('chip', place(0.1, 0, 0.5), [Math.cos(turn) * out, Math.sin(turn) * out, up], DEBRIS.lieS));
  }
  return pieces;
}

/** Whether feet at `feet` take a log lying at `log`. */
export const logTaken = (log: Vec3, feet: Vec3): boolean =>
  Math.hypot(log[0] - feet[0], log[1] - feet[1]) <= DEBRIS.takeM;
