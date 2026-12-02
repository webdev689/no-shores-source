// Whether the game plays as on a phone, with the phone's own controls and interface: a finger the pointer, on a view
// whose shorter side is under 600 CSS px, held upright or sideways. A tablet's is wider and keeps the PC's.
// `&phone=1` asks for it on any screen and `&phone=0` never, so it can be played and pictured on a computer.

/** The shorter side of a view, CSS px, under which a finger plays as on a phone. */
export const PHONE_SIDE = 600;

/** The least a thing a thumb taps stands across and down on a phone, CSS px. */
export const THUMB = 44;

/** What the address asks of the phone's controls: on, off, or as the screen says. */
export function phoneAsked(search: string): boolean | null {
  const asked = new URLSearchParams(search).get('phone');
  return asked === '1' ? true : asked === '0' ? false : null;
}

/** Whether a view `width` by `height` CSS px, its pointer coarse (a finger) or not, plays as a phone, unless `asked`
 *  says. */
export const phoneOf = (width: number, height: number, coarse: boolean, asked: boolean | null = null): boolean =>
  asked ?? (coarse && Math.min(width, height) > 0 && Math.min(width, height) < PHONE_SIDE);

/** A camera as the phone aims a tap through it: its eye, its bearing (0 north, a quarter turn east), how far below
 *  the horizon it looks, its field of view's height (radians) and its near and far planes; the game's own shots
 *  (`game/camera.ts`) are these. */
export interface Seen {
  readonly eye: readonly [number, number, number];
  readonly yaw: number;
  readonly pitch: number;
  readonly fov: number;
  readonly near: number;
  readonly far: number;
}

/** Whether the game plays as on a phone now, whether the phone is held upright, the view's size in CSS px, and the
 *  shot it was last drawn from on foot, which a tap is aimed through: set each frame (`phoneFrame`, the foot's
 *  frame). The player's phone choices with them, set each frame from Settings (`game/phoneChoices.ts`): whether it
 *  buzzes, whether it is laid for the left hand (the stick on the right, the buttons on the left), whether its
 *  buttons are large, and how far back its camera stands held upright, metres. The screen's safe area with them
 *  (`safe`, `ui/safeArea.ts`): how far in from each edge nothing the phone draws stands, for a notch, a cut-out,
 *  rounded corners or the home bar, CSS px; and how many of the interface's pixels a CSS pixel takes (`inward`, set
 *  as the interface lays its thumbs' presses, `game/drawnInterface.ts`). */
export const PHONE: {
  on: boolean;
  upright: boolean;
  width: number;
  height: number;
  safe: { top: number; right: number; bottom: number; left: number };
  inward: number;
  shot: Seen | null;
  buzz: boolean;
  left: boolean;
  large: boolean;
  reach: number;
} = {
  on: false,
  upright: true,
  width: 0,
  height: 0,
  safe: { top: 0, right: 0, bottom: 0, left: 0 },
  inward: 1,
  shot: null,
  buzz: true,
  left: false,
  large: false,
  reach: 8.5,
};

/** Sets `PHONE` from a view `width` by `height` CSS px and its `safe` area's insets: read each frame, as the view
 *  turns or the pointer changes. */
export function phoneFrame(
  width: number,
  height: number,
  coarse: boolean,
  asked: boolean | null,
  safe: (typeof PHONE)['safe'] = { top: 0, right: 0, bottom: 0, left: 0 },
): void {
  PHONE.on = phoneOf(width, height, coarse, asked);
  [PHONE.upright, PHONE.width, PHONE.height, PHONE.safe] = [height >= width, width, height, safe];
}

/** Whether this page plays as a phone, read from the page itself: for what is chosen before the first frame. */
export function phoneNow(): boolean {
  const page = globalThis as { innerWidth?: number; innerHeight?: number; location?: { search: string } };
  const coarse = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
  return phoneOf(page.innerWidth ?? 0, page.innerHeight ?? 0, coarse, phoneAsked(page.location?.search ?? ''));
}
