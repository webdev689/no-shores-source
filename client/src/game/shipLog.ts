// A ship's speed in knots, for the sea's display: on a voyage its way at the world's own time, as the voyage sails
// it; in a fight, measured off where the fight lays the ship each frame, as a log line measures it, eased so a frame's
// jitter does not flicker the figure.
type Point2 = readonly [number, number];

/** A knot, metres a second: a nautical mile (1,852 m) an hour. */
export const KNOT_M_S = 1852 / 3600;
/** A move faster than this between two frames is a jump (a fight beginning, a landing), not way, m/s. */
const JUMP_M_S = 60;
/** How fast the measured way eases toward each frame's, a share a second. */
const EASE = 3;

export class ShipLog {
  private last: { readonly at: Point2; readonly seconds: number } | null = null;
  private way = 0;

  /** The way, m/s, measured from the ship's `place` at `seconds`. */
  measure(place: Point2, seconds: number): number {
    const last = this.last;
    this.last = { at: place, seconds };
    const gap = last ? seconds - last.seconds : 0;
    if (!last || !(gap > 0)) return this.way;
    const now = Math.hypot(place[0] - last.at[0], place[1] - last.at[1]) / gap;
    if (now <= JUMP_M_S) this.way += (now - this.way) * Math.min(1, EASE * gap);
    return this.way;
  }

  /** The way `way`, m/s, as the voyage gives it; a fight after it is measured afresh from where it begins. */
  given(way: number): number {
    [this.last, this.way] = [null, way];
    return way;
  }
}

/** Metres a second as whole knots. */
export const knotsOf = (metresASecond: number): number => Math.round(metresASecond / KNOT_M_S);
