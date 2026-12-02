// What a phone's drawn controls show each frame (`phoneControls.ts`), read from the game as it plays: where the player
// is, the stick's thumb, what the arc's buttons wear, how the body stands, which of the top's buttons act, and the
// thing the use prompt offers.
import { betaNoteNode } from './phoneBeta.ts';
import type { PhoneArms } from '../combat/hud.ts';
import type { Context } from '../player/binds.ts';
import type { Input } from '../player/input.ts';
import type { TouchRead } from '../player/touch.ts';
import type { Walker } from '../player/walker.ts';
import type { Shot } from './camera.ts';
import type { Use } from './footGear.ts';
import type { Hud } from './hud.ts';
import { keepCamera, phoneChosen, pinchCamera } from './phoneChoices.ts';
import { type PhoneNow, PhoneControls } from './phoneControls.ts';
import { PLAYED } from '../cinema/screen.ts';
import { LEGEND_PLAYED } from '../heldmap/mapLegend.ts';
import { QUIET_LINK } from '../network/roomConnection.ts';
import { FLORA_PLAYED } from '../nature/floraPictures.ts';
import { PHONE, phoneAsked, phoneFrame, THUMB } from '../player/phone.ts';
import { phoneSafe } from '../player/phoneLayout.ts';
import { stickHome, TOUCH } from '../player/touch.ts';
import { THUMB_SIDE } from './phoneSea.ts';
import { sizedForPhone } from '../ui/interfaceSize.ts';
import { chatUnread } from './social/social.ts';
import { holdTouchesOn, playsAsPhone } from '../ui/page.ts';
import { safeInsets } from '../ui/safeArea.ts';
import type { Stack } from '../ui/stack.ts';
import type { Interface } from '../ui/ui.ts';

/** How high over the ground the point a tap uses is taken, metres: a thing's or a person's middle. */
const USED_AT_M = 1;

/** What a frame on foot found: whether the held map can be raised, whether it is up, and whether the leave is
 *  offered. */
export interface FootOffers {
  map: boolean;
  looking: boolean;
  leave: boolean;
}

/** The phone's controls this frame: none while a window, the sheet or the chat stands over the game (`covered`), a
 *  line of the dialogue box waits, a cutscene holds the view or the veil is up; in the story only while it is played
 *  on foot or at sea. */
export function phoneNowOf(game: {
  readonly input: Pick<Input, 'context' | 'touchNow'>;
  readonly hud: Pick<Hud, 'veiled' | 'veilWaits' | 'quiet' | 'usePrompt' | 'leaving' | 'tasks'>;
  readonly covered: boolean;
  /** Whether a line of the dialogue box waits for a tap, the box standing over the foot of the view. */
  readonly speaking: boolean;
  readonly story: { readonly playing: boolean } | null;
  readonly arms: PhoneArms | null;
  readonly walker: Pick<Walker, 'player'>;
  readonly offers: FootOffers;
  readonly follow: boolean;
  readonly using: Pick<Use, 'at'> | null;
  readonly shot: Shot | null;
  readonly groundAt: (x: number, y: number) => number | null;
}): PhoneNow {
  const { input, hud, walker } = game;
  const away = game.covered || game.speaking || hud.veiled || hud.quiet || (game.story !== null && !game.story.playing);
  const where: Context | null = away ? null : input.context;
  const { body, mounted } = walker.player;
  // A use whose place is unknown is the prompt's alone: never measured from the player's own figure.
  const spot = game.using?.at ?? null;
  const ground = spot ? (game.groundAt(spot[0], spot[1]) ?? body.z) : body.z;
  return {
    where,
    ring: input.touchNow.ring,
    arms: game.arms,
    body: mounted ? 'mounted' : body.mode === 'hang' || body.mode === 'climb' ? body.mode : 'ground',
    top: {
      map: game.offers.map,
      mapUp: game.offers.map && game.offers.looking,
      chat: game.story === null,
      chatUnread: game.story === null && chatUnread(),
      horse: game.story === null,
      leave: game.offers.leave ? hud.leaving.held : null,
    },
    follow: game.follow,
    retry: hud.veilWaits,
    taught: hud.tasks.taught,
    use:
      hud.usePrompt.showing && game.shot
        ? { shot: game.shot, at: spot && [spot[0], spot[1], ground + USED_AT_M] }
        : null,
  };
}

/** What a phone shows and does once a frame's place is played: its controls as `now` has them, the gestures' marks
 *  for the frame's touches `read` at `seconds`, and the foot's camera brought nearer or sent farther by two
 *  fingers pinching the world, kept once they part. */
export function phoneFelt(phone: PhoneControls, now: PhoneNow, read: TouchRead, seconds: number): void {
  phone.show(now);
  phone.gestures.frame(read, now.where, seconds);
  if (now.where === 'foot' && read.pinch !== null) pinchCamera(read.pinch);
  else if (read.pinch === null) keepCamera();
}

/** The room a story's prompt keeps at its left and right on a phone `width` by `height` CSS px held sideways, each a
 *  share of the width (so it holds at any interface size): past the stick's waiting ring by a gap, and one thumb
 *  button's column (where the sea fight's Hold fire rises over its row), mirrored for the left hand. */
export function promptKeep(width: number, height: number, left: boolean): readonly [number, number] {
  const ring = (stickHome(width, height, false).x + TOUCH.reach + 8) / width;
  // The thumb buttons stand in from the safe area's wider side, as the stick does (`stickHome`).
  const thumbs = (THUMB_SIDE + (PHONE.on ? Math.max(PHONE.safe.left, PHONE.safe.right) : 0)) / width;
  return left ? [thumbs, ring] : [ring, thumbs];
}

/** A phone's controls started over `canvas` as a layer of `stack`, for `input`: whether the page plays as a phone is
 *  known at once, for words said before the first frame (a failed arrival's), and again each frame (`step`) with what
 *  Settings chose for it, its touches then held for the game, no drag panning the page; the drawn buttons' holds and
 *  the tap that uses fed to the input before it reads the frame (`before`); and what they show, the gestures' marks
 *  and a pinch's camera, once the frame's place is played (`show`). */
export function startPhone(canvas: HTMLCanvasElement, stack: Stack, input: Input) {
  const [coarse, asked] = [matchMedia('(pointer: coarse)'), phoneAsked(location.search)];
  const viewed = () => phoneFrame(canvas.clientWidth, canvas.clientHeight, coarse.matches, asked, safeInsets());
  viewed();
  const phone = new PhoneControls();
  stack.add((drawn) => phone.node(drawn));
  // Over everything, once: the phone's game is in beta.
  stack.add(betaNoteNode);
  const offers: FootOffers = { map: false, looking: false, leave: false };
  let held = false;
  return {
    offers,
    step(): void {
      viewed();
      sizedForPhone(PHONE.on);
      phoneChosen();
      if (PHONE.on !== held) {
        holdTouchesOn(canvas, (held = PHONE.on));
        playsAsPhone(PHONE.on);
      }
      PLAYED.byPhone = FLORA_PLAYED.byPhone = LEGEND_PLAYED.byPhone = QUIET_LINK.watched = PHONE.on;
      PLAYED.keep = PHONE.on && !PHONE.upright ? promptKeep(PHONE.width, PHONE.height, PHONE.left) : null;
    },
    before(): void {
      // Under a window every finger is the window's: none presses a drawn button of the game's beneath it.
      input.heardTurn();
      const fingers = input.covered ? [] : input.touch.taken();
      [input.buttonsHeld, input.buttonsSlid, input.usableAt] = [phone.held(fingers), phone.slid, phone.usable];
      input.buttonsDropped = phone.dropped;
    },
    show(game: Omit<Parameters<typeof phoneNowOf>[0], 'input' | 'offers'>, onFoot: boolean): void {
      phoneFelt(phone, phoneNowOf({ ...game, input, offers }), input.touchNow, performance.now() / 1000);
      // What a frame on foot offered goes with the foot.
      if (!onFoot) [offers.map, offers.looking, offers.leave] = [false, false, false];
    },
  };
}

/** The interface laid as a phone's where `phone` (`DrawnInterface.present`, each frame): its presses a thumb's at the
 *  least (`THUMB` CSS px, the interface laying `inward` of its pixels a CSS pixel), and the safe area's insets. */
export function phoneInterface(ui: Interface, phone: boolean): void {
  ui.thumbs = phone ? THUMB * ui.inward : 0;
  PHONE.inward = ui.inward;
  ui.safe = phoneSafe();
}
