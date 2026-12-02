// The pointer and the wheel over the dungeon map while it is open: a drag pans, a right drag turns and tilts, the wheel
// zooms at the pointer, and two fingers pinch it closer or farther. While it is open they are the map's alone (but a
// phone's finger on the drawn interface), heard first, so nothing behind it hears them (the click that would hold the
// pointer to look round among them).
import { wheelFactor } from '../../heldmap/heldMapLaw.ts';
import { PHONE } from '../../player/phone.ts';
import { Pinch } from '../mapFingers.ts';
import { DUNGEON_MAP } from './dungeonMap.ts';

/** Hears `canvas`'s pointer and wheel for the map; on a phone a finger landing where `over` says the drawn interface
 *  takes it (the page's CSS pixels) is left to it, so its Map button shuts the map. */
export function listenToMap(canvas: HTMLCanvasElement, over: (x: number, y: number) => boolean = () => false): void {
  const taken = (event: Event): boolean => {
    if (!DUNGEON_MAP.open) return false;
    event.preventDefault();
    event.stopImmediatePropagation();
    return true;
  };
  const heard = { capture: true, passive: false } as const;
  const pinch = new Pinch();
  const touch = (event: PointerEvent) => event.pointerType === 'touch';
  /** A finger down before the map opened (a thumb on the stick), or on the interface: the controls', to the lift. */
  const before = (event: PointerEvent) => touch(event) && !pinch.has(event.pointerId);
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (PHONE.on && touch(event) && over(event.offsetX, event.offsetY)) return;
      if (!taken(event)) return;
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // A pointer the browser no longer has: nothing to hold.
      }
      if (touch(event)) pinch.down(event.pointerId, event.offsetX, event.offsetY);
      // A second finger ends the first's drag: the two pinch.
      if (pinch.count > 1) DUNGEON_MAP.pointerUp();
      else DUNGEON_MAP.pointerDown(event.offsetX, event.offsetY, event.button);
    },
    heard,
  );
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (before(event) || !taken(event)) return;
      const pinched = touch(event) ? pinch.move(event.pointerId, event.offsetX, event.offsetY) : null;
      if (pinched) DUNGEON_MAP.wheel(pinched.x, pinched.y, pinched.factor);
      else if (pinch.count < 2) DUNGEON_MAP.pointerMove(event.offsetX, event.offsetY);
    },
    heard,
  );
  canvas.addEventListener(
    'pointerup',
    (event) => {
      if (before(event)) return;
      taken(event);
      pinch.up(event.pointerId);
      DUNGEON_MAP.pointerUp();
    },
    heard,
  );
  // A press let go anywhere, or taken back, lets go of the drag, whether or not the map is still open.
  for (const name of ['pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(
      name,
      (event) => {
        pinch.up(event.pointerId);
        DUNGEON_MAP.pointerUp();
      },
      heard,
    );
  canvas.addEventListener(
    'wheel',
    (event) => {
      if (taken(event))
        DUNGEON_MAP.wheel(
          event.offsetX,
          event.offsetY,
          wheelFactor(event.deltaY, event.deltaMode, canvas.clientHeight),
        );
    },
    heard,
  );
  for (const name of ['click', 'contextmenu'] as const) canvas.addEventListener(name, taken, heard);
}
