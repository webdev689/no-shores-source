// A boss's ring as the page shows it (bossRingLook.ts): while the room says it stands it rises out of the ground over
// RISE_S, and once it falls it sinks back where it stood, drawn as props and marks each frame.
import type { EventProp } from '../city/eventProps.ts';
import { motionReduced } from '../plus/kit.ts';
import { RISE_S, type Ring, type RingGround, ringGround, ringMarks, ringPylons } from './bossRingLook.ts';

type Point = readonly [number, number, number];

/** How often the ground under a standing ring is read again, seconds: the land under it comes in after the place. */
const GROUND_EVERY_S = 1;
/** No pylons, shared, so a frame with no ring makes nothing. */
const NONE: readonly EventProp[] = [];

/** A ring a development page's picture stands (`__qaRing`, qaViews.ts) whatever the room says; none lets it go. */
export const QA_RING: { ring: Ring | null } = { ring: null };

export class BossRingView {
  /** The ring last stood, kept while it sinks; how far up it is; and the wall clock's seconds at the last frame. */
  private shown: Ring | null = null;
  private rise = 0;
  private last: number | null = null;
  /** The ground under the ring shown, and the seconds it was read at. */
  private ground: { ring: Ring; read: number; under: RingGround } | null = null;

  /** One frame at `seconds` with the ring as the room has it now (none while down): its curtain and halos laid into
   *  `marks`, and its pylons answered as props. */
  frame(
    ring: Ring | null,
    seconds: number,
    marks: number[],
    eye: Point,
    floor: (x: number, y: number) => number,
  ): readonly EventProp[] {
    ring = QA_RING.ring ?? ring;
    const step = this.last === null ? 0 : Math.max(0, seconds - this.last);
    this.last = seconds;
    if (ring) this.shown = ring;
    const toward = ring ? 1 : 0;
    this.rise = motionReduced() ? toward : Math.min(1, Math.max(0, this.rise + (ring ? step : -step) / RISE_S));
    const shown = this.shown;
    if (!shown || this.rise <= 0) {
      this.shown = ring;
      return NONE;
    }
    const kept = this.ground;
    const same = kept !== null && kept.ring.every((value, index) => value === shown[index]);
    const fresh = same && seconds - kept.read < GROUND_EVERY_S;
    const under = fresh ? kept.under : ringGround(shown, floor);
    if (!fresh) this.ground = { ring: shown, read: seconds, under };
    ringMarks(marks, shown, this.rise, seconds, eye, under);
    return ringPylons(shown, this.rise, under);
  }
}
