// A phone's fingers on a held map: one drags it and, lifted where it went down, taps as a click does; two pinch it
// closer or farther about their middle. On land the land's map takes every finger while it is up, ahead of the touch
// controls, so no thumb lands on the stick under it; at sea the map's one finger stays the sea's (`seaPointer.ts`) and
// only a second finger is taken here, for the pinch. The dungeon's map hears its own (`dungeonMap/mapPointer.ts`).
import type { HeldMap } from '../heldmap/heldMap.ts';
import { PHONE } from '../player/phone.ts';

/** A pinch: the fingers down, each where it is now. */
export class Pinch {
  private readonly spots = new Map<number, { x: number; y: number }>();

  get count(): number {
    return this.spots.size;
  }

  /** Whether finger `id` went down on the map and is down still. */
  has(id: number): boolean {
    return this.spots.has(id);
  }

  down(id: number, x: number, y: number): void {
    this.spots.set(id, { x, y });
  }

  up(id: number): void {
    this.spots.delete(id);
  }

  /** Finger `id` moved to `x`, `y`: with two down, how many times further apart they are now (over 1 nearer), and
   *  their middle; null with one. */
  move(id: number, x: number, y: number): { readonly factor: number; readonly x: number; readonly y: number } | null {
    const before = this.spots.get(id);
    if (!before) return null;
    this.spots.set(id, { x, y });
    const other = [...this.spots].find(([key]) => key !== id)?.[1];
    if (!other || this.spots.size !== 2) return null;
    const apart = Math.hypot(before.x - other.x, before.y - other.y);
    const factor = apart > 0 ? Math.hypot(x - other.x, y - other.y) / apart : 1;
    return { factor, x: (x + other.x) / 2, y: (y + other.y) / 2 };
  }
}

/** A pinch's `factor` as the wheel's pixels the held map zooms by (`wheelFactor`'s inverse, its pixels mode). */
export const pinchPixels = (factor: number): number => -Math.log(factor) / 0.0012;

/** Hears a phone's fingers on `canvas` for the held map `map` while it is up; `onLand` says the land's, whose every
 *  finger is the map's. */
export function fingersOnMaps(canvas: HTMLCanvasElement, map: () => HeldMap | null, onLand: () => boolean): void {
  const pinch = new Pinch();
  /** Whether the fingers down now pinched since the first landed: no finger of theirs pans or taps after. */
  let pinched = false;
  const up = (event: PointerEvent) => (PHONE.on && event.pointerType === 'touch' ? map() : null);
  /** Whether the event is the map's alone: nothing behind it hears it. */
  const take = (event: PointerEvent) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const heard = { capture: true, passive: false } as const;
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      const held = up(event);
      if (!held?.shown) return;
      pinch.down(event.pointerId, event.offsetX, event.offsetY);
      // A second finger ends the first's drag, so neither a pan nor a tap comes of the pinch.
      if (pinch.count > 1) [pinched] = [true, held.pointerCancel()];
      else if (onLand()) held.pointerDown(event.offsetX, event.offsetY);
      if (pinch.count > 1 || onLand()) take(event);
    },
    heard,
  );
  canvas.addEventListener(
    'pointermove',
    (event) => {
      const held = up(event);
      if (!held?.shown || !pinch.has(event.pointerId)) return;
      const pinched = pinch.move(event.pointerId, event.offsetX, event.offsetY);
      if (pinched) held.wheel(pinched.x, pinched.y, pinchPixels(pinched.factor), 0);
      else if (onLand() && !pinched) held.pointerMove(event.offsetX, event.offsetY);
      if (pinch.count > 1 || onLand()) take(event);
    },
    heard,
  );
  for (const name of ['pointerup', 'pointercancel'] as const)
    canvas.addEventListener(
      name,
      (event) => {
        // A finger that went down before the map rose is the touch controls' still, so they hear it let go.
        if (!pinch.has(event.pointerId)) return;
        const held = up(event);
        const many = pinch.count > 1;
        const tapped = !pinched;
        pinch.up(event.pointerId);
        if (pinch.count === 0) pinched = false;
        if (!held?.shown) return;
        if (onLand() && tapped && name === 'pointerup') held.pointerUp(event.offsetX, event.offsetY);
        if (many || onLand()) take(event);
      },
      heard,
    );
}
