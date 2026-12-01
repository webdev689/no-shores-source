// Whether the game plays as on a phone, with the phone's own controls and interface
// ([[On a Phone the Game Plays With a Thumb Stick, a Tap to Swing and a Swipe to Dodge]]): a finger the pointer, on a
// view whose shorter side is under 600 CSS px, held upright or sideways. A tablet's is wider and keeps the PC's.
// `&phone=1` asks for it on any screen and `&phone=0` never, so it can be played and pictured on a computer.

import type { Shot } from '../game/camera.ts';

/** The shorter side of a view, CSS px, under which a finger plays as on a phone. */
export const PHONE_SIDE = 600;

/** What the address asks of the phone's controls: on, off, or as the screen says. */
export function phoneAsked(search: string): boolean | null {
  const asked = new URLSearchParams(search).get('phone');
  return asked === '1' ? true : asked === '0' ? false : null;
}

/** Whether a view `width` by `height` CSS px, its pointer coarse (a finger) or not, plays as a phone, unless `asked`
 *  says. */
export const phoneOf = (width: number, height: number, coarse: boolean, asked: boolean | null = null): boolean =>
  asked ?? (coarse && Math.min(width, height) > 0 && Math.min(width, height) < PHONE_SIDE);

/** Whether the game plays as on a phone now, whether the phone is held upright, the view's size in CSS px, and the
 *  shot it was last drawn from on foot, which a tap is aimed through: set each frame (`phoneFrame`, the foot's frame). */
export const PHONE: { on: boolean; upright: boolean; width: number; height: number; shot: Shot | null } = {
  on: false,
  upright: true,
  width: 0,
  height: 0,
  shot: null,
};

/** Sets `PHONE` from a view `width` by `height` CSS px: read each frame, as the view turns or the pointer changes. */
export function phoneFrame(width: number, height: number, coarse: boolean, asked: boolean | null): void {
  PHONE.on = phoneOf(width, height, coarse, asked);
  [PHONE.upright, PHONE.width, PHONE.height] = [height >= width, width, height];
}
