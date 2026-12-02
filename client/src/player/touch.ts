// The phone's touches as the game reads them: the thumb that lands low on the left (on the right, laid for the left
// hand) is a thumb stick; the first other finger off the interface is the gesture finger, whose tap, hold and swipe the
// controls read (`touchControls.ts`); a second finger beside it pinches. Fed each finger's moves in the page's CSS
// pixels and seconds, and read once a frame.
import { PHONE } from './phone.ts';

/** The gestures' measures, CSS pixels and seconds. */
export const TOUCH = {
  /** A finger lifted within this long is a tap; held longer, a hold. Pressed at once, every swing's tap would raise
   *  the guard, which a tap holds up for its whole parry window. */
  tapS: 0.18,
  /** A finger that travels this far within `swipeS` of going down is a swipe, one only until it lifts. */
  swipe: 40,
  swipeS: 0.35,
  /** How far the stick leans to its rim from where the thumb went down, the lean it ignores, and the lean it runs
   *  past. A thumb drawn past the rim brings the ring after it. */
  reach: 52,
  rest: 0.12,
  run: 0.9,
  /** A swipe's way stands in for the stick's this long, so the tick that takes its dodge reads it. */
  swipeHeld: 0.12,
} as const;

/** A way on the screen: x to the right, y up. */
export interface Way {
  readonly x: number;
  readonly y: number;
}

/** A point on the view, CSS pixels from its top left. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** Where the stick is drawn: its ring's middle and the knob, CSS pixels, and its reach. */
export interface Ring {
  readonly x: number;
  readonly y: number;
  readonly knobX: number;
  readonly knobY: number;
  readonly reach: number;
}

/** A frame of the touches: the stick's lean and its run; and the gesture finger's doings since the last frame. */
export interface TouchRead {
  readonly stick: Way;
  /** The thumb's own lean while a swipe's way stands in for it in `stick`, which only a walk takes for its dodge. */
  readonly thumb?: Way;
  readonly running: boolean;
  /** Where the stick stands while a thumb holds it. */
  readonly ring: Ring | null;
  /** The gesture finger went down, here; and where it went down, while it is down. */
  readonly down: Spot | null;
  readonly from: Spot | null;
  /** It lifted as a tap, here. */
  readonly tap: Spot | null;
  /** It swiped, this way (of length 1). */
  readonly swipe: Way | null;
  /** It is held past a tap, unswiped; and that hold began or ended since the last frame. */
  readonly holding: boolean;
  readonly holdBegan: boolean;
  readonly holdEnded: boolean;
  /** It is down now, whatever it does; it lifted since the last frame, here, unless the browser took it back. */
  readonly pressing: boolean;
  readonly lifted: Spot | null;
  /** How far it moved since the last frame. */
  readonly drag: Way;
  /** While two fingers pinch, how far apart they stand now over how far at the last read (over 1 drawn apart); null
   *  while none pinch. */
  readonly pinch: number | null;
}

export const NO_TOUCH: TouchRead = {
  stick: { x: 0, y: 0 },
  running: false,
  ring: null,
  down: null,
  from: null,
  tap: null,
  swipe: null,
  holding: false,
  holdBegan: false,
  holdEnded: false,
  pressing: false,
  lifted: null,
  drag: { x: 0, y: 0 },
  pinch: null,
};

/** Where a thumb takes the stick, shares of the view: left of `right` and below `top`, a little lower and narrower held
 *  upright, where the left thumb rests; mirrored laid for the left hand, the stick's thumb then the right. What a phone
 *  draws stands clear of it. */
export const STICK_ZONE = { upright: { right: 0.5, top: 0.42 }, sideways: { right: 0.42, top: 0.3 } } as const;

/** The stick's zone on a view `width` by `height`, as a box, at the right where laid for the left hand (`left`): it
 *  ends over the safe area's foot (`PHONE.safe`), where a swipe up from the edge is the phone's, to go home. */
export function stickZoneOf(
  width: number,
  height: number,
  left: boolean = PHONE.left,
): { x: number; y: number; width: number; height: number } {
  const zone = height >= width ? STICK_ZONE.upright : STICK_ZONE.sideways;
  const [across, top] = [width * zone.right, height * zone.top];
  return { x: left ? width - across : 0, y: top, width: across, height: height - safeFoot() - top };
}

/** Whether a thumb landing at `x`, `y` on a view `width` by `height` takes the stick (`STICK_ZONE`). */
export function inStickZone(x: number, y: number, width: number, height: number, left: boolean = PHONE.left): boolean {
  const zone = stickZoneOf(width, height, left);
  return x >= zone.x && x < zone.x + zone.width && y > zone.y && y < zone.y + zone.height;
}

/** The safe area's foot on a phone, the home bar's, CSS px (`PHONE.safe`); none elsewhere. */
const safeFoot = (): number => (PHONE.on ? PHONE.safe.bottom : 0);

/** Where the stick waits while no thumb holds it, drawn there to show where it is, inside the safe area. */
export function stickHome(width: number, height: number, left: boolean = PHONE.left): Spot {
  const inset = TOUCH.reach + 28;
  const { bottom, left: leftInset, right } = PHONE.on ? PHONE.safe : { bottom: 0, left: 0, right: 0 };
  const side = Math.max(leftInset, right);
  return { x: left ? width - inset - side : inset + side, y: height - bottom - inset - (height >= width ? 24 : 0) };
}

/** A finger the interface took (a drawn button's, `TouchPad.taken`): its id, where it is, whether it went down since
 *  the last frame's read, and whether it lifted since (`lifted`, held on a button no more: its button let go by a lift,
 *  not by a finger slid off or taken back by the browser). */
export interface Taken {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly fresh: boolean;
  readonly lifted?: boolean;
}

interface Finger {
  /** The stick's thumb, the gesture finger, one the interface took, or another (one pinching among them). */
  readonly kind: 'stick' | 'gesture' | 'taken' | 'other';
  readonly x0: number;
  readonly y0: number;
  readonly t0: number;
  x: number;
  y: number;
  /** The stick's ring, where it stands. */
  ringX: number;
  ringY: number;
  /** The stick's ring where the thumb landed, kept on the view, and how far that thumb stood from the view's edges
   *  (left, right, top, bottom): the knob starts at the ring's middle, so a thumb lands at rest (`knobOf`). */
  readonly ringX0: number;
  readonly ringY0: number;
  readonly room: readonly [number, number, number, number];
  swiped: boolean;
  holding: boolean;
  /** The gesture finger once a second finger pinched beside it: its tap, hold and swipe do nothing until it lifts. */
  pinched: boolean;
  /** Not yet read by a frame since it went down. */
  fresh: boolean;
  /** Where it was at the last frame. */
  seenX: number;
  seenY: number;
}

/** Where the stick's knob stands for its thumb `finger`: moved from the ring's middle as far as the thumb moved from
 *  where it landed, but toward an edge nearer than the stick's reach, farther, so the lean reaches the rim as the thumb
 *  reaches the edge (8 px at least, so a thumb on the very edge does not twitch). */
function knobOf(finger: Finger): readonly [number, number] {
  const [left, right, top, bottom] = finger.room;
  const rest = TOUCH.rest * TOUCH.reach;
  const [movedX, movedY] = [finger.x - finger.x0, finger.y - finger.y0];
  const roomOf = (moved: number, back: number, ahead: number) =>
    Math.max(8, Math.min(TOUCH.reach, moved < 0 ? back : ahead));
  const stillOf = (room: number) => Math.min(rest, room / 2);
  // A wobble within `still` of where the thumb landed, either way or both (toward a corner), leans under the rest,
  // however near the edge; past it the knob goes on to the rim as the thumb goes on to the edge.
  const [stillX, stillY] = [stillOf(roomOf(movedX, left, right)), stillOf(roomOf(movedY, top, bottom))];
  if (Math.abs(movedX) <= stillX && Math.abs(movedY) <= stillY) {
    const under = (0.99 * rest) / Math.hypot(stillX, stillY);
    return [finger.ringX0 + movedX * under, finger.ringY0 + movedY * under];
  }
  const along = (moved: number, back: number, ahead: number) => {
    const room = roomOf(moved, back, ahead);
    const near = stillOf(room);
    const far = Math.abs(moved);
    if (far <= near) return (moved * rest) / near;
    return Math.sign(moved) * (rest + ((far - near) * (TOUCH.reach - rest)) / (room - near));
  };
  return [finger.ringX0 + along(movedX, left, right), finger.ringY0 + along(movedY, top, bottom)];
}

/** The fingers on the view and what they did since the last frame's read. */
export class TouchPad {
  private readonly fingers = new Map<number, Finger>();
  private down: Spot | null = null;
  private tap: Spot | null = null;
  private swipe: Way | null = null;
  private holdBegan = false;
  private holdEnded = false;
  private lifted: Spot | null = null;
  private swipeUntil = Number.NEGATIVE_INFINITY;
  private swipeWay: Way = { x: 0, y: 0 };
  /** Fingers the interface took that lifted before a frame read them: a quick tap on a drawn button, still heard. */
  private takenLifted: Taken[] = [];
  /** The finger pinching beside the gesture finger, and how far apart the two stood at the last read; null for none. */
  private pinch: { readonly id: number; spread: number } | null = null;

  /** A finger `id` went down at `x`, `y` at `now` on a view `width` by `height`; `taken` where the interface takes it
   *  (a button, a window), so it is not the game's; `pinches` unless a second finger leaves the gesture finger be (a
   *  sea fight's aim, which the pinch would drop unfired). */
  press(
    id: number,
    x: number,
    y: number,
    now: number,
    width: number,
    height: number,
    taken: boolean,
    pinches = true,
  ): void {
    const kinds = [...this.fingers.values()].map((finger) => finger.kind);
    const kind: Finger['kind'] = taken
      ? 'taken'
      : !kinds.includes('stick') && inStickZone(x, y, width, height)
        ? 'stick'
        : !kinds.includes('gesture')
          ? 'gesture'
          : 'other';
    // The ring stands whole in the safe area, however near the view's edge the thumb lands.
    const edge = TOUCH.reach + 4;
    const safe = PHONE.on ? PHONE.safe : { top: 0, right: 0, bottom: 0, left: 0 };
    const ringX = kind === 'stick' ? Math.min(Math.max(x, edge + safe.left), width - safe.right - edge) : x;
    const ringY = kind === 'stick' ? Math.min(Math.max(y, edge + safe.top), height - safe.bottom - edge) : y;
    const finger = {
      kind,
      x0: x,
      y0: y,
      t0: now,
      x,
      y,
      ringX,
      ringY,
      ringX0: ringX,
      ringY0: ringY,
      room: [x, width - x, y, height - y] as const,
      swiped: false,
      holding: false,
      pinched: false,
      fresh: true,
      seenX: x,
      seenY: y,
    };
    this.fingers.set(id, finger);
    if (kind === 'gesture') this.down = { x, y };
    // A second finger on the world beside the gesture finger pinches with it, and the gesture finger's doings stop.
    const gesture = this.gesture();
    if (kind === 'other' && gesture && !this.pinch && pinches) {
      this.pinch = { id, spread: Math.hypot(x - gesture.x, y - gesture.y) };
      if (gesture.holding) [gesture.holding, this.holdEnded] = [false, true];
      gesture.pinched = true;
    }
  }

  /** The gesture finger, if one is down. */
  private gesture(): Finger | null {
    return [...this.fingers.values()].find((finger) => finger.kind === 'gesture') ?? null;
  }

  /** Finger `id` moved to `x`, `y` at `now`. */
  move(id: number, x: number, y: number, now: number): void {
    const finger = this.fingers.get(id);
    if (!finger) return;
    [finger.x, finger.y] = [x, y];
    if (finger.kind === 'stick') {
      const [knobX, knobY] = knobOf(finger);
      const [acrossX, acrossY] = [knobX - finger.ringX, knobY - finger.ringY];
      const apart = Math.hypot(acrossX, acrossY);
      if (apart > TOUCH.reach) {
        finger.ringX = knobX - (acrossX / apart) * TOUCH.reach;
        finger.ringY = knobY - (acrossY / apart) * TOUCH.reach;
      }
      return;
    }
    if (finger.kind !== 'gesture' || finger.swiped || finger.pinched || now - finger.t0 > TOUCH.swipeS) return;
    const [travelX, travelY] = [x - finger.x0, y - finger.y0];
    const apart = Math.hypot(travelX, travelY);
    if (apart < TOUCH.swipe) return;
    finger.swiped = true;
    if (finger.holding) [finger.holding, this.holdEnded] = [false, true];
    this.swipe = { x: travelX / apart, y: -travelY / apart };
    [this.swipeWay, this.swipeUntil] = [this.swipe, now + TOUCH.swipeHeld];
  }

  /** Finger `id` lifted at `x`, `y` at `now`. */
  lift(id: number, x: number, y: number, now: number): void {
    const finger = this.fingers.get(id);
    if (!finger) return;
    this.move(id, x, y, now);
    this.fingers.delete(id);
    // One quickly lifted still presses its button once; one held is told lifted, so its button is let go by a lift.
    if (finger.kind === 'taken') this.takenLifted.push({ id, x, y, fresh: finger.fresh, lifted: !finger.fresh });
    // Either pinching finger lifted ends the pinch.
    if (this.pinch?.id === id || (finger.kind === 'gesture' && this.pinch)) this.pinch = null;
    if (finger.kind !== 'gesture' || finger.pinched) return;
    this.lifted = { x, y };
    if (finger.swiped) return;
    if (finger.holding) this.holdEnded = true;
    else if (now - finger.t0 < TOUCH.tapS) this.tap = { x, y };
    // Held past a tap but lifted before a frame read it: a hold begun and ended in one frame, as a quick press.
    else [this.holdBegan, this.holdEnded] = [true, true];
  }

  /** Finger `id` was taken back by the browser (a gesture of its own): let go, doing nothing. */
  cancel(id: number): void {
    const finger = this.fingers.get(id);
    this.fingers.delete(id);
    if (finger?.holding) this.holdEnded = true;
    if (this.pinch?.id === id || finger?.kind === 'gesture') this.pinch = null;
  }

  /** Every finger let go, doing nothing: a window opened over the game, or the page lost the focus. */
  clear(): void {
    for (const id of [...this.fingers.keys()]) this.cancel(id);
    // Nor does a tap, a swipe's dodge, a lift or a button's quick press made before it wait for the next read.
    this.swipeUntil = Number.NEGATIVE_INFINITY;
    [this.down, this.tap, this.swipe, this.lifted, this.holdBegan, this.takenLifted] = [
      null,
      null,
      null,
      null,
      false,
      [],
    ];
  }

  /** What finger `id` is to the game: the stick, the gesture finger, another (one the interface took among them); none
   *  for a finger not down. */
  kindOf(id: number): Finger['kind'] | null {
    return this.fingers.get(id)?.kind ?? null;
  }

  /** The fingers the interface took, each by its id where it is now, and those lifted before a frame read them: the
   *  drawn buttons they hold, read before each frame (`FingerPresses`). */
  taken(): readonly Taken[] {
    const held = [...this.fingers].flatMap(([id, finger]) =>
      finger.kind === 'taken' ? [{ id, x: finger.x, y: finger.y, fresh: finger.fresh }] : [],
    );
    return [...held, ...this.takenLifted];
  }

  /** The touches at `now`, and what the gesture finger did since the last read. */
  read(now: number): TouchRead {
    const stickFinger = [...this.fingers.values()].find((finger) => finger.kind === 'stick') ?? null;
    const pinched = this.gesture();
    // A gesture finger that pinched is the game's no more until it lifts.
    const gesture = pinched?.pinched ? null : pinched;
    if (gesture && !gesture.holding && !gesture.swiped && now - gesture.t0 >= TOUCH.tapS)
      [gesture.holding, this.holdBegan] = [true, true];
    const ring: Ring | null = stickFinger && {
      x: stickFinger.ringX,
      y: stickFinger.ringY,
      knobX: knobOf(stickFinger)[0],
      knobY: knobOf(stickFinger)[1],
      reach: TOUCH.reach,
    };
    let stick: Way = { x: 0, y: 0 };
    if (ring) {
      const lean = { x: (ring.knobX - ring.x) / TOUCH.reach, y: -(ring.knobY - ring.y) / TOUCH.reach };
      const size = Math.hypot(lean.x, lean.y);
      stick = size < TOUCH.rest ? stick : size > 1 ? { x: lean.x / size, y: lean.y / size } : lean;
    }
    const swiping = now < this.swipeUntil;
    const drag = gesture ? { x: gesture.x - gesture.seenX, y: -(gesture.y - gesture.seenY) } : { x: 0, y: 0 };
    if (gesture) [gesture.seenX, gesture.seenY] = [gesture.x, gesture.y];
    const other = this.pinch && this.fingers.get(this.pinch.id);
    const spread = pinched && other ? Math.hypot(other.x - pinched.x, other.y - pinched.y) : 0;
    let pinch: number | null = null;
    if (this.pinch && spread > 0)
      [pinch, this.pinch.spread] = [this.pinch.spread > 0 ? spread / this.pinch.spread : 1, spread];
    const read: TouchRead = {
      stick: swiping ? this.swipeWay : stick,
      ...(swiping && { thumb: stick }),
      running: !swiping && Math.hypot(stick.x, stick.y) >= TOUCH.run,
      ring,
      down: this.down,
      from: gesture && { x: gesture.x0, y: gesture.y0 },
      tap: this.tap,
      swipe: this.swipe,
      holding: gesture?.holding ?? false,
      holdBegan: this.holdBegan,
      holdEnded: this.holdEnded,
      pressing: gesture !== null,
      lifted: this.lifted,
      drag,
      pinch,
    };
    for (const finger of this.fingers.values()) finger.fresh = false;
    this.takenLifted = [];
    [this.down, this.tap, this.swipe, this.lifted] = [null, null, null, null];
    [this.holdBegan, this.holdEnded] = [false, false];
    return read;
  }
}
