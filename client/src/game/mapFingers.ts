// A phone's fingers on a held map: one drags it and, lifted where it went down, taps as a click does; two pinch it
// closer or farther about their middle. On land the land's map takes every finger while it is up, ahead of the touch
// controls, so no thumb lands on the stick under it; at sea the map's one finger stays the sea's (`seaPointer.ts`) but
// in the stick's zone, which steers nothing under the map, and a second finger is taken here, for the pinch. The
// dungeon's map hears its own (`dungeonMap/mapPointer.ts`).
import type { HeldMap } from '../heldmap/heldMap.ts';
import { SHEET, stageOf } from '../heldmap/heldMapLaw.ts';
import { PHONE } from '../player/phone.ts';
import { mapBand } from '../player/phoneLayout.ts';
import { inStickZone } from '../player/touch.ts';
import type { Child } from '../ui/node.ts';
import type { Stack } from '../ui/stack.ts';
import type { Interface } from '../ui/ui.ts';
import { pressNode } from './gearNodes.ts';

/** The press that shows or hides the held map's legend on a phone, which has no key for it. */
export const LEGEND_PRESS = 'map-legend';
/** What the legend's press says, the legend hidden and shown. */
const LEGEND_WORDS = ['Show the legend', 'Hide the legend'] as const;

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
 *  finger is the map's but one landing on the drawn interface (`over`, the page's CSS pixels): its buttons, the Map
 *  button that lowers it and the legend's press among them, which `stack` stands. At sea a finger in the stick's zone
 *  and a second, pinching finger are the map's; each finger the map took going down is its own to the lift. */
export function fingersOnMaps(
  canvas: HTMLCanvasElement,
  map: () => HeldMap | null,
  onLand: () => boolean,
  over: (x: number, y: number) => boolean,
  stack: Stack,
): void {
  stack.add(legendLayer(() => (onLand() ? map() : null)));
  const pinch = new Pinch();
  /** The fingers the map took as they went down: theirs to the lift, which nothing behind it hears either. */
  const owned = new Set<number>();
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
      if (!held?.shown || over(event.offsetX, event.offsetY)) return;
      // At sea the stick steers nothing under the map, so a finger in its zone is the map's as on land.
      const own = onLand() || inStickZone(event.offsetX, event.offsetY, canvas.clientWidth, canvas.clientHeight);
      pinch.down(event.pointerId, event.offsetX, event.offsetY);
      // A second finger ends the first's drag, so neither a pan nor a tap comes of the pinch.
      if (pinch.count > 1) [pinched] = [true, held.pointerCancel()];
      else if (own) held.pointerDown(event.offsetX, event.offsetY);
      if (pinch.count > 1 || own) {
        owned.add(event.pointerId);
        take(event);
      }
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
      else if (owned.has(event.pointerId)) held.pointerMove(event.offsetX, event.offsetY);
      if (pinch.count > 1 || owned.has(event.pointerId)) take(event);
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
        // Only a finger the map took as it went down is kept from behind: the sea's, pinched beside, lifts there.
        const own = owned.delete(event.pointerId);
        const tapped = !pinched;
        pinch.up(event.pointerId);
        if (pinch.count === 0) pinched = false;
        if (!held?.shown) return;
        if (own && tapped && name === 'pointerup') held.pointerUp(event.offsetX, event.offsetY);
        if (own) take(event);
      },
      heard,
    );
}

/** How far down the held map's painting its gauntlets' knuckles stand, a share of its height: over where their
 *  fingers cover the parchment (`HANDS_COVER`). */
const HAND_TOP = 70 / 181;

/** On a phone, a press under the land's held map `map` (null while none is up) that shows or hides its legend, which
 *  on a phone's small parchment covers most of the map. The sea's is a button by the thumb (`seaScreen.ts`). */
export function legendLayer(map: () => HeldMap | null): (ui: Interface) => Child {
  return (ui) => {
    const held = map();
    if (!PHONE.on || !held?.shown) return null;
    if (ui.clicked(LEGEND_PRESS)) held.legend.toggle();
    // The map's parchment in the page's CSS pixels, as the map lays it; the interface's own pixels are `inward` more.
    const [width, height] = [ui.size.width / ui.inward, ui.size.height / ui.inward];
    const band = mapBand(width, height);
    const { ink, sprite } = stageOf({ width, height, band });
    const said = LEGEND_WORDS[held.legend.shown ? 1 : 0];
    // One width either way, as wide as the wider words and its padding.
    const wide = Math.ceil(Math.max(...LEGEND_WORDS.map((words) => ui.renderer.measure(words, 1)))) + 2 * 16;
    const press = { ...pressNode(LEGEND_PRESS, said, 'button', '', 1), width: wide, alignX: 'center' as const };
    // Floated to the screen alone, so nothing round it takes the pointer from the map. Upright under the map's corner
    // on the side away from the stick; sideways, whose foot is the home bar's, beside the parchment that side, over
    // the gauntlet holding it.
    if (band) {
      const x = (PHONE.left ? ink.x : ink.x + ink.width) * ui.inward;
      const y = (ink.y + ink.height) * ui.inward + 12;
      return { ...press, float: { to: 'screen', anchor: [PHONE.left ? 0 : 1, 0], x, y, kept: true } };
    }
    const [left, right] = [sprite.x + SHEET.x0 * sprite.width, sprite.x + SHEET.x1 * sprite.width];
    const x = (PHONE.left ? left - 12 : right + 12) * ui.inward;
    const y = (sprite.y + HAND_TOP * sprite.height - 12) * ui.inward;
    return { ...press, float: { to: 'screen', anchor: [PHONE.left ? 1 : 0, 1], x, y, kept: true } };
  };
}
