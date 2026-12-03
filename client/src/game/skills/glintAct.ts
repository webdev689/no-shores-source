// Quarrying's act, the pickaxe at a vein, after DFO's strike: one of five points on the vein glints for a while, then
// another does, and another after every strike. A strike (attack) aimed at the glint counts double; the vein breaks at
// five. One strike a swing. Clean when every strike was on the glint.
import { type Beat, Swing } from './swing.ts';

/** Where the crosshair stands off a node's middle, degrees: to the right, and up. */
export interface Aim {
  readonly yaw: number;
  readonly pitch: number;
}

export const GLINT = {
  /** The strikes' worth a vein takes. */
  need: 5,
  /** The five points on a vein's face, degrees off its middle ([right, up]), DFO's. */
  points: [
    [0, 0],
    [-5, 2.5],
    [5, 2.5],
    [-4, -2.5],
    [4, -2.5],
  ] as readonly (readonly [number, number])[],
  /** How long a point glints, seconds, at level 0 and at 100. */
  glintLeast: 1.2,
  glintMost: 2,
  /** How near the glinting point a strike is aimed to count double, degrees. */
  onDeg: 2.5,
} as const;

/** How long a point glints at a skill's `level` (0 to 100): 1.2 s at 0, growing to 2 s at 100. */
export const glintFor = (level: number): number =>
  GLINT.glintLeast + ((GLINT.glintMost - GLINT.glintLeast) * Math.max(0, Math.min(100, level))) / 100;

/** How far `aim` stands from a point on the face, degrees. */
export const aimOff = (aim: Aim, [yaw, pitch]: readonly [number, number]): number =>
  Math.hypot(aim.yaw - yaw, aim.pitch - pitch);

export class GlintAct {
  readonly glintS: number;
  readonly swing = new Swing();
  /** The strikes' worth so far, the strikes, and those on the glint. */
  points = 0;
  strikes = 0;
  glints = 0;
  lastClean = false;
  /** The point glinting, by its number, and how long it has left. */
  glint = -1;
  private left = 0;
  private readonly random: () => number;

  constructor(level: number, random: () => number = Math.random) {
    this.glintS = glintFor(level);
    this.random = random;
    this.moveGlint();
  }

  get done(): boolean {
    return this.points >= GLINT.need;
  }

  /** Every strike on the glint. */
  get clean(): boolean {
    return this.strikes > 0 && this.glints === this.strikes;
  }

  /** The glinting point, degrees off the node's middle. */
  get point(): readonly [number, number] {
    return GLINT.points[this.glint] ?? [0, 0];
  }

  /** One frame of `seconds`, attack pressed in it or not, the crosshair at `aim`. The swing under way runs on past
   *  the end, its blow landing. */
  step(seconds: number, press: boolean, aim: Aim): Beat[] {
    const beats: Beat[] = this.swing.step(seconds) ? ['land'] : [];
    if (this.done) return beats;
    this.left -= Math.max(0, seconds);
    if (this.left <= 0) this.moveGlint();
    if (!press || this.swing.busy) return beats;
    const onGlint = aimOff(aim, this.point) <= GLINT.onDeg;
    this.swing.begin();
    [this.strikes, this.points, this.lastClean] = [this.strikes + 1, this.points + (onGlint ? 2 : 1), onGlint];
    if (onGlint) this.glints += 1;
    beats.push('swing', ...(onGlint ? (['clean'] as const) : []));
    if (this.done) beats.push('done');
    else this.moveGlint();
    return beats;
  }

  /** The glint moves to another point, never the one it leaves, for its whole time. */
  private moveGlint(): void {
    const others = GLINT.points.length - (this.glint < 0 ? 0 : 1);
    const pick = Math.min(others - 1, Math.floor(this.random() * others));
    this.glint = this.glint >= 0 && pick >= this.glint ? pick + 1 : pick;
    this.left = this.glintS;
  }
}
