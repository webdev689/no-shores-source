// The fingers on the interface, as a phone's screens take them: the interface follows one finger at a time, the first
// that lands on it, and hears no other (a thumb on the stick, a finger on the world), so a button held is never let go
// by another finger's moves. A followed finger that moves up or down past a press's slop before it would be a long
// press drags what scrolls under it (across, a row that scrolls across), pressing nothing, and flicked, the scroll
// carries on and slows; one held still past the long press is the press's own, to drag what it holds; one held still
// longer is a right-click (an item's details), its lift then pressing nothing.
import type { UiEvent } from './uiEvent.ts';

/** How far a finger moves, CSS pixels (a finger's, whatever the interface's size), before it scrolls rather than
 *  presses; how long it may wait first,
 *  seconds; and how fast a flick's carry slows (a share of its speed a second) and stops (pixels a second). */
export const FINGER = { slop: 10, longPress: 0.35, rightClick: 0.5, slowing: 4, stop: 20 } as const;

/** Scrolls what scrolls at `x`, `y` by `pixels` (down positive; with `across`, a row that scrolls across, right
 *  positive), answering whether anything did. */
type Scroll = (x: number, y: number, pixels: number, across?: boolean) => boolean;

export class Fingers {
  /** The finger followed: where it went down, where it is, when, whether it scrolls, and whether it was held long
   *  enough to right-click. */
  private finger: {
    id: number;
    x0: number;
    y0: number;
    x: number;
    y: number;
    at: number;
    dragging: boolean;
    /** Whether its drag scrolls a row across rather than up or down. */
    across: boolean;
    /** Whether it landed to stop a carry, so its lift is no tap either. */
    stopped: boolean;
    long: boolean;
  } | null = null;
  /** Whether the finger that lifted last had right-clicked, so its lift presses nothing; and whether it scrolled. */
  heldLong = false;
  scrolled = false;
  /** How far it dragged this frame, interface pixels, its speed over the last frames (pixels a second), and the
   *  carry once it lifted. */
  private moved = 0;
  private speed = 0;
  private carry: { x: number; y: number; speed: number; across: boolean } | null = null;
  /** The interface's pixels to a CSS pixel (`Interface.inward`), set each frame: the slop is measured in CSS
   *  pixels, as the world's taps and swipes are. */
  inward = 1;

  /** Whether the interface hears `event` at `clock` seconds: a mouse's or a pen's always; a finger's while it is the
   *  one followed, or as it lands with none followed. One landing on the interface (`hits`) is followed from then
   *  until it lifts, and stops any carry, as a finger stops a list; one landing on the world is heard going down (so
   *  a press away from a window shuts it) and no more. */
  heard(event: UiEvent, clock: number, hits: (x: number, y: number) => boolean): boolean {
    const id = 'finger' in event ? event.finger : undefined;
    if (event.kind === 'down') [this.heldLong, this.scrolled] = [false, false];
    // A cancel of no finger's is the page's own (hidden, a phone put away): the finger followed is let go too, as its
    // lift may never come, so the next finger is heard.
    if (event.kind === 'cancel' && id === undefined) {
      this.lift();
      this.carry = null;
    }
    if (id === undefined) return true;
    if (event.kind === 'down') {
      if (this.finger) return false;
      // One that lands to stop a carry is followed, to scroll on, but presses nothing.
      const stopping = this.carry !== null && hits(event.x, event.y);
      if (hits(event.x, event.y)) {
        const { x, y } = event;
        this.finger = {
          id,
          x0: x,
          y0: y,
          x,
          y,
          at: clock,
          dragging: false,
          across: false,
          stopped: stopping,
          long: false,
        };
        [this.carry, this.speed, this.moved] = [null, 0, 0];
      }
      return !stopping;
    }
    if (id !== this.finger?.id) return false;
    if (event.kind === 'up' || event.kind === 'cancel') this.lift();
    return true;
  }

  /** Lets the finger followed go, and any carry stop: the interface is a phone's no more, so its lift goes unheard. */
  letGo(): void {
    [this.finger, this.carry] = [null, null];
  }

  /** The finger followed moved to `x`, `y` at `clock`; answers whether it scrolls, so its press is let go
   *  unpressed. */
  move(x: number, y: number, clock: number, scroll: Scroll): boolean {
    const finger = this.finger;
    if (!finger) return false;
    const early = clock - finger.at <= FINGER.longPress;
    // Up or down past the slop, and more than across, so a slider slid with a little drift still slides; across past
    // it only over a row that scrolls across.
    const [across, down] = [Math.abs(x - finger.x0), Math.abs(y - finger.y0)];
    if (!finger.dragging && early && down > FINGER.slop * this.inward && down > across) finger.dragging = true;
    else if (
      !finger.dragging &&
      early &&
      across > FINGER.slop * this.inward &&
      across > down &&
      scroll(finger.x0, finger.y0, 0, true)
    )
      [finger.dragging, finger.across] = [true, true];
    if (finger.dragging) {
      const pixels = finger.across ? finger.x - x : finger.y - y;
      if (scroll(finger.x0, finger.y0, pixels, finger.across)) this.moved += pixels;
    }
    [finger.x, finger.y] = [x, y];
    return finger.dragging;
  }

  /** The finger lifted, or the browser took it back: a drag carries on at its speed. */
  private lift(): void {
    const finger = this.finger;
    this.finger = null;
    [this.heldLong, this.scrolled] = [finger?.long ?? false, !!(finger?.dragging || finger?.stopped)];
    if (finger?.dragging && Math.abs(this.speed) > FINGER.stop)
      this.carry = { x: finger.x0, y: finger.y0, speed: this.speed, across: finger.across };
  }

  /** A frame `seconds` long at `clock`, its events heard: a drag's speed is taken, a carry scrolls on and slows,
   *  stopping once slow, and where the finger has been held still long enough, answers where, once: a right-click. */
  frame(seconds: number, clock: number, scroll: Scroll): { x: number; y: number } | null {
    const finger = this.finger;
    if (seconds > 0 && finger?.dragging) this.speed = (this.speed + this.moved / seconds) / 2;
    this.moved = 0;
    const carry = this.carry;
    if (carry) {
      const went = scroll(carry.x, carry.y, carry.speed * seconds, carry.across);
      carry.speed *= Math.exp(-FINGER.slowing * seconds);
      if (!went || Math.abs(carry.speed) < FINGER.stop) this.carry = null;
    }
    const still = finger && Math.hypot(finger.x - finger.x0, finger.y - finger.y0) <= FINGER.slop * this.inward;
    // A finger that stopped a carry right-clicks nothing either.
    if (!finger || finger.dragging || finger.stopped || finger.long || !still) return null;
    if (clock - finger.at < FINGER.rightClick) return null;
    finger.long = true;
    return { x: finger.x, y: finger.y };
  }
}
