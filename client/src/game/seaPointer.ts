import type { HeldMap } from '../heldmap/heldMap.ts';
import type { Pick } from '../overworld/overworldPick.ts';
import { wheelNotches } from '../overworld/overworldInput.ts';
import type { Sea } from './sea.ts';
import { BINDS, IDLE, type InputFrame, keyNameOf, keyUpNameOf } from '../player/input.ts';
import { gearScreenOpen } from './gearScreen.ts';
import { chatOpen } from './social/social.ts';
import { FIGHT_CONTROLS, type SeaCombat } from './seaCombat.ts';
import { PHONE } from '../player/phone.ts';
import type { TouchPad } from '../player/touch.ts';
import { dialogueWaits } from '../speech/dialogue.ts';

/** What the sea's pointer reaches: whether the player is at sea with no menu up, the sea, the held map (raised at the
 *  helm or on land), and whether the pointer is over the interface the game draws, whose press it is then. */
export interface SeaPointing {
  readonly atSea: () => boolean;
  readonly overInterface: () => boolean;
  readonly sea: () => Sea | null;
  readonly map: () => HeldMap | null;
  /** What a click at sea met: what it does is the landings' (`seaLandings.ts`). */
  readonly clicked: (pick: Pick) => void;
}

/**
 * The pointer and the wheel at sea: the held map's while it is up, else the sea's, and the fight's buttons. A press is
 * held to the canvas, so one let go over a mark or the bar still ends there.
 */
export function seaPointer(
  canvas: HTMLCanvasElement,
  input: { readonly locked: boolean; readonly touch: { kindOf: TouchPad['kindOf'] } },
  pointing: SeaPointing,
): void {
  const { sea, map, overInterface } = pointing;
  // On a phone the fingers are the touch controls' (`Input`), which already left the interface its own: the sea and
  // the map hear the gesture finger alone, so the stick's thumb neither turns the view nor sails anywhere, and in a
  // fight not even that, which aims the guns.
  let gesture: number | null = null;
  const heard = (event: PointerEvent) => !fingerOfPhone(event) || (event.pointerId === gesture && !sea()?.fight);
  // A finger is never on the interface here (the input left it its own), but a line waiting takes its tap.
  const over = (event: PointerEvent) => (fingerOfPhone(event) ? dialogueWaits() : overInterface());
  const atSea = (event: PointerEvent) => pointing.atSea() && !over(event);
  /** While the map is up, the pointer and the wheel are the map's, but where the interface is over it. */
  const mapUp = (event: PointerEvent) => (map()?.shown ?? false) && !over(event);
  canvas.addEventListener('pointerdown', (event) => {
    if (fingerOfPhone(event) && input.touch.kindOf(event.pointerId) === 'gesture') gesture = event.pointerId;
    if (!heard(event) || (!atSea(event) && !mapUp(event))) return;
    // A locked pointer is held already.
    if (!input.locked) canvas.setPointerCapture(event.pointerId);
    if (mapUp(event)) map()?.pointerDown(event.offsetX, event.offsetY);
    else sea()?.pointerDown(event.offsetX, event.offsetY);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!heard(event) || (!atSea(event) && !mapUp(event))) return;
    if (mapUp(event)) map()?.pointerMove(event.offsetX, event.offsetY);
    else sea()?.pointerMove(event.offsetX, event.offsetY);
  });
  /** A press is let go by whichever took it; neither keeps one after, where the map rose or fell in between. */
  const forgetPresses = () => {
    sea()?.pointerCancel();
    map()?.pointerCancel();
  };
  canvas.addEventListener('pointerup', (event) => {
    if (!heard(event)) return;
    gesture = null;
    if (mapUp(event)) map()?.pointerUp(event.offsetX, event.offsetY);
    else if (atSea(event)) {
      const pick = sea()?.pointerUp(event.offsetX, event.offsetY);
      if (pick) pointing.clicked(pick);
    }
    forgetPresses();
  });
  canvas.addEventListener('pointercancel', (event) => {
    if (!heard(event)) return;
    gesture = null;
    forgetPresses();
  });
  // On a struck ship's deck the keys and the pointer are the fight's on foot; what is let go is still the sea fight's.
  const fighting = () => sea()?.fight ?? null;
  fightControls(canvas, () => (overInterface() || sea()?.boarding.onDeck ? null : fighting()), fighting);
  canvas.addEventListener('wheel', (event) => {
    const mapShown = map()?.shown ?? false;
    if ((!pointing.atSea() && !mapShown) || overInterface()) return;
    if (mapShown) map()?.wheel(event.offsetX, event.offsetY, event.deltaY, event.deltaMode);
    else sea()?.zoom(wheelNotches(event.deltaY, event.deltaMode, canvas.clientHeight));
  });
}

/** On a phone, whether `event` is a finger: the touch controls read it (`Input`, `touchActs`), never the pointer's own
 *  handlers, whose button 0 a finger would press. */
export const fingerOfPhone = (event: PointerEvent): boolean => PHONE.on && event.pointerType === 'touch';

/** Hands the keys and the pointer to the fight while one is on, ahead of the sea's own controls: its controls as
 *  bound (the helm, the sails, the burst, the brace, the aim and fire, holding fire), a drag to look, the wheel for
 *  the load. A key or button let go, and the window lost, go to `holding`, the fight whatever the pointer is over, so
 *  nothing pressed stays held. */
export function fightControls(
  canvas: HTMLCanvasElement,
  fight: () => SeaCombat | null,
  holding: () => SeaCombat | null = fight,
): void {
  const taken = (event: Event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  // A key let go still reaches the sea's own controls, so none is held there once the fight is over.
  const key = (down: boolean) => (event: KeyboardEvent) => {
    // Under the gear screen or the chat's field the fight takes no key pressed, they are theirs; a key let go is still
    // the fight's, so nothing it held stays held.
    if (down && (gearScreenOpen() || chatOpen())) return;
    if (!(down ? fight() : holding())?.key(down ? keyNameOf(event) : keyUpNameOf(event), down)) return;
    if (down) taken(event);
    else event.preventDefault();
  };
  addEventListener('keydown', key(true), { capture: true });
  addEventListener('keyup', key(false), { capture: true });
  // A key let go while the window is away is never heard: nothing it held stays held, as on land.
  addEventListener('blur', () => holding()?.letGo());
  document.addEventListener('visibilitychange', () => holding()?.letGo());
  let held = false;
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (fingerOfPhone(event)) return;
      const combat = fight();
      if (!combat) return;
      taken(event);
      holdPointer(canvas, event.pointerId);
      const button = `mouse${event.button}`;
      const own = FIGHT_CONTROLS.find((id) => BINDS.now[id].keys.includes(button));
      // Any other button while aiming holds fire, as the left does.
      if (own) combat.act(own, true);
      else if (combat.aimingNow) combat.holdFire();
      held = true;
    },
    { capture: true },
  );
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (fingerOfPhone(event)) return;
      const combat = fight();
      if (!combat) return;
      taken(event);
      if (held) combat.drag(event.movementX, event.movementY);
    },
    { capture: true },
  );
  canvas.addEventListener(
    'pointerup',
    (event) => {
      if (fingerOfPhone(event)) return;
      const combat = holding();
      held = false;
      if (!combat) return;
      // Kept from the sea's own handlers only while the fight takes the pointer, so they still let go of their press.
      if (fight()) taken(event);
      const own = FIGHT_CONTROLS.find((id) => BINDS.now[id].keys.includes(`mouse${event.button}`));
      if (own) combat.act(own, false);
    },
    { capture: true },
  );
  // A pointer let go without its button coming up on the canvas lets the aim go unfired.
  canvas.addEventListener('lostpointercapture', () => {
    held = false;
    const combat = holding();
    if (combat?.aimingNow) combat.holdFire();
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      const combat = fight();
      if (!combat) return;
      taken(event);
      combat.wheel(event.deltaY, event.timeStamp / 1000);
    },
    { capture: true, passive: false },
  );
  canvas.addEventListener('contextmenu', (event) => {
    if (fight()) event.preventDefault();
  });
}

/** Holds the pointer to the canvas, so its button let go off the canvas still comes up there. A locked pointer is
 *  held already, and the browser refuses to capture it. */
export function holdPointer(canvas: HTMLCanvasElement, pointerId: number): void {
  try {
    canvas.setPointerCapture(pointerId);
  } catch {
    // A locked pointer, or one the browser no longer has: nothing to hold.
  }
}

/** The fight hears the pad's and the phone's parts of a frame each frame, the phone's as the pad's, and the phone's
 *  gesture finger dragged turns the view or the aim as the pointer's drag does; its keys and pointer are heard as they
 *  come (`fightControls`). While `paused`, only what each lets go, so nothing it held stays held. */
export function fightHears(
  fight: { padFrame: SeaCombat['padFrame']; drag: SeaCombat['drag'] },
  heard: { readonly pad: InputFrame; readonly touch: InputFrame },
  paused: boolean,
  seconds: number,
): void {
  for (const frame of [heard.pad, heard.touch])
    fight.padFrame(paused ? { ...IDLE, released: (id) => frame.released(id) } : frame, seconds);
  const { lookX, lookY } = heard.touch;
  if (!paused && (lookX || lookY)) fight.drag(lookX, lookY);
}
