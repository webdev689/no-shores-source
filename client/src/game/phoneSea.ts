// The helm and the sea fight on a phone, as the owner chose phones to play them: the helm's presses as buttons by the
// right thumb (the left, laid for the left hand), clear of the stick, in place of the ship's console, which is laid for
// a wide screen; a mark where a tap set the course, until it is reached or let go; and in a sea fight the buttons the
// guns and the ship use beside the gesture finger's aim: holding fire, the brace held, the burst, the shot's kind and
// the boarding when it is offered. Each button is pressed by the finger that lands on it and held while it stays,
// whatever other finger steers or aims meanwhile.
import { buzzFor } from '../combat/buzzes.ts';
import type { Point2 } from '../overworld/ground.ts';
import { forwardOf, poseOf, projectPoint, type Viewport } from '../overworld/overworldCamera.ts';
import { edgeHold } from '../overworld/overworldMarks.ts';
import { TONES } from '../plus/tones.ts';
import { PHONE } from '../player/phone.ts';
import { safeOf, topButtonsOf } from '../player/phoneLayout.ts';
import { keptOffPhone } from '../combat/phoneThreats.ts';
import { CARD_GLASS, CARD_LINE } from './noticeCard.ts';
import { onPlate, PLATE_TALL, PLATE_TALL_LARGE, platePicture } from './phonePlate.ts';
import { type Spot, stickZoneOf } from '../player/touch.ts';
import type { Child, Node } from '../ui/node.ts';
import type { Box } from '../ui/quads.ts';
import { layout } from '../ui/layout.ts';
import type { Interface } from '../ui/ui.ts';
import type { Shot } from './camera.ts';
import { DIM } from './hudPieces.ts';
import { hudPress, said } from './hudParts.ts';
import type { SeaLevel } from './seaView.ts';
import { type ConsoleActions, type ConsoleState, bearingWords } from './shipConsole.ts';

/** How far down a course mark held at the picture's top edge stands, clear of the compass and the sea's word, as the
 *  sea's own marks are held (`seaMarks.ts`). */
const HELD_TOP = 96;
/** A touch target's least side, CSS px, and the gap between two. */
const TARGET = 44;
const GAP = 8;
/** How far the buttons stand in from the view's edges, and how wide each is. */
const INSET = 12;
const BUTTON_WIDE = 148;
/** The room the thumb buttons' column takes at its side of the view, one button wide, with its inset and a gap. */
export const THUMB_SIDE = BUTTON_WIDE + INSET + GAP;
const BRASS = '#f3cf86';
/** How faint a plate stands that cannot act now, as the discs do. */
const UNABLE = 0.45;
/** The course mark's side, CSS px. */
const COURSE_SIDE = 22;

/** A finger the interface took, by its id, where it is now on the view (CSS px), and whether it went down since the
 *  input last read the frame (`TouchPad.taken`), which tells a fresh press however soon the browser gives its id again;
 *  without it, a finger is fresh while its id was not down at the last frame. */
export type Finger = Spot & { readonly id: number; readonly fresh?: boolean; readonly lifted?: boolean };

/** Where the course set stands on the picture last drawn at sea, CSS px, set each sea frame on a phone; none with no
 *  course set. */
export const COURSE: { at: Spot | null } = { at: null };

/** The phone's buttons as the fingers on them press and hold them, read once a frame: a button is pressed as a finger
 *  lands on it and held while one stays on it. The interface hears one pointer, which a second finger's press moves,
 *  so a button held while the stick steers is told by its own finger. One reads every drawn button of the game's
 *  (`PRESSES`): the foot's controls read it before the input reads the frame (`PhoneControls.held`), with the fingers
 *  the interface took and those lifted before a frame read them, so a quick tap on any button is heard. */
export class FingerPresses {
  private seen = new Set<number>();
  private laid: string[] = [];
  private shown: string[] = [];
  /** The buttons drawn as discs, pressed only inside their round, so a finger in the corner between two presses
   *  neither. */
  private discs = new Set<string>();
  private discsShown = new Set<string>();
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();
  private readonly released = new Set<string>();
  /** The buttons let go this frame other than by a lift on them: a finger slid off, or taken back by the browser. */
  private readonly dropped = new Set<string>();
  /** The fingers on each button held last frame, by its id. */
  private holders = new Map<string, readonly number[]>();
  /** The fingers told lifted last frame: one quickly lifted still held its button then, let go by a lift now. */
  private liftedLast = new Set<number>();
  /** The held buttons told they are down, each by what lets it go: told up as its finger lifts, or as it is laid no
   *  more (the fight over, a deck boarded), so nothing it holds stays held. */
  private readonly holding = new Map<string, (down: boolean) => void>();

  /** The fingers down now, over the buttons laid the frame before, each where `boxOf` laid it (in the interface's
   *  pixels, `inward` of them to a CSS pixel). */
  frame(fingers: readonly Finger[], boxOf: (id: string) => Box | null, inward = 1): void {
    const wasHeld = new Set(this.held);
    [this.laid, this.shown] = [this.shown, []];
    [this.discs, this.discsShown] = [this.discsShown, new Set()];
    this.held.clear();
    this.pressed.clear();
    this.released.clear();
    this.dropped.clear();
    const holders = new Map<string, readonly number[]>();
    // A finger told lifted holds nothing now; it says its button was let go by a lift.
    const liftedNow = fingers.filter((finger) => finger.lifted).map((finger) => finger.id);
    const liftedIds = new Set([...liftedNow, ...this.liftedLast]);
    this.liftedLast = new Set(liftedNow);
    // One quickly lifted (down and up between two frames) still presses its button once.
    const down = fingers.filter((finger) => !finger.lifted || finger.fresh);
    for (const id of this.laid) {
      const box = boxOf(id);
      const disc = this.discs.has(id);
      const fingersOn = box
        ? down.filter(({ x, y }) => {
            const [across, down] = [x * inward - box.x, y * inward - box.y];
            if (disc)
              return Math.hypot(across - box.width / 2, down - box.height / 2) <= Math.min(box.width, box.height) / 2;
            return across >= 0 && down >= 0 && across < box.width && down < box.height;
          })
        : [];
      if (fingersOn.length > 0) {
        this.held.add(id);
        holders.set(
          id,
          fingersOn.map((finger) => finger.id),
        );
      }
      if (fingersOn.some((finger) => finger.fresh ?? !this.seen.has(finger.id))) this.pressed.add(id);
    }
    for (const id of wasHeld) {
      if (this.held.has(id)) continue;
      this.released.add(id);
      if (!(this.holders.get(id) ?? []).some((finger) => liftedIds.has(finger))) this.dropped.add(id);
    }
    this.holders = holders;
    if (this.pressed.size > 0) buzzFor('button');
    for (const [id, hold] of this.holding)
      if (!this.laid.includes(id)) {
        this.holding.delete(id);
        hold(false);
      }
    this.seen = new Set(fingers.map((finger) => finger.id));
  }

  /** A button laid this frame, read at the next: a disc (`disc`) pressed only inside its round. */
  lay(id: string, disc = false): void {
    this.shown.push(id);
    if (disc) this.discsShown.add(id);
  }

  isPressed(id: string): boolean {
    return this.pressed.has(id);
  }

  isHeld(id: string): boolean {
    return this.held.has(id);
  }

  /** Let go this frame. */
  isReleased(id: string): boolean {
    return this.released.has(id);
  }

  /** Let go this frame other than by a lift on it: its finger slid off, or the browser took it back. */
  isDropped(id: string): boolean {
    return this.dropped.has(id);
  }

  /** Holds button `id` down by `hold`, told down now and up once it is let go (`letGo`) or laid no more. */
  holdDown(id: string, hold: (down: boolean) => void): void {
    this.holding.set(id, hold);
    hold(true);
  }

  /** Lets go of button `id`, if it was held down. */
  letGo(id: string): void {
    const hold = this.holding.get(id);
    this.holding.delete(id);
    hold?.(false);
  }

  /** Lets go of every button held down, as the phone stops playing as one. */
  letGoAll(): void {
    for (const id of [...this.holding.keys()]) this.letGo(id);
  }

  /** Whether button `id` is held down now. */
  isHolding(id: string): boolean {
    return this.holding.has(id);
  }
}

/** The game's one reader of its drawn buttons' fingers, the foot's, the helm's and the sea fight's. */
export const PRESSES = new FingerPresses();

/** One of the phone's buttons: its words, and what its press does, or what holding it does as it goes down (`true`)
 *  and up (`false`). */
export interface PhoneButton {
  readonly id: string;
  readonly words: string;
  readonly press?: () => void;
  readonly hold?: (down: boolean) => void;
  readonly primary?: boolean;
  readonly disabled?: boolean;
}

/** A button as the console's own presses look, acted by the finger on it (`presses`). */
function buttonNode(ui: Interface, presses: FingerPresses, button: PhoneButton, tall: number): Node {
  const { id, disabled = false } = button;
  presses.lay(id);
  if (!disabled && presses.isPressed(id)) button.press?.();
  if (button.hold && !disabled && presses.isPressed(id)) presses.holdDown(id, button.hold);
  if (presses.isReleased(id)) presses.letGo(id);
  // A plate of the discs' family (`phonePlate.ts`), lit where offered first; kept down, a hold shows held, and a finger
  // on any other, whichever finger it is, shows it pressed.
  const look = disabled ? 'unable' : presses.isHolding(id) ? 'held' : presses.isHeld(id) ? 'pressed' : 'rest';
  const pressed = hudPress(ui, id, button.words, () => undefined, {
    disabled,
    width: BUTTON_WIDE,
    minHeight: tall,
    alignX: 'center',
    padding: [6, 10],
  });
  const picture = platePicture(!!button.primary, null, look);
  return onPlate({ ...pressed, role: undefined, opacity: disabled ? UNABLE : 1 }, picture);
}

/** How many buttons stand abreast: as many as fit, to three, between the stick's zone and the view's far edge; one
 *  held upright, three held sideways on a wide phone, two on a small one. */
const abreastOn = (ui: Interface): number => {
  const { width, height } = ui.size;
  // The column stands in from the safe area's wider side (`thumbColumn`), so a notch narrows its room.
  const room = width - stickZoneOf(width, height).width - INSET - safeOf().side + GAP;
  return Math.max(1, Math.min(3, Math.floor(room / (BUTTON_WIDE + GAP))));
};

/** The buttons in a column by the right thumb held upright, abreast held sideways (`abreastOn`), at the view's foot
 *  right, with a card (`overs`, the helm's) above them: clear of the stick, which takes the left of the view's foot. */
export function thumbColumn(
  ui: Interface,
  presses: FingerPresses,
  buttons: readonly (PhoneButton | false | null)[],
  overs: Child | readonly Child[] = null,
): Node {
  const abreast = abreastOn(ui);
  const shown = buttons.filter((button): button is PhoneButton => !!button);
  // The fullest card (`overs`, fullest first) that stands clear of the top's buttons over the rows, the rows chosen
  // Large (taller only: three abreast held sideways already reach as near the stick's zone as they may) where that
  // clears too; on a view too short for any, the last.
  const rowCount = Math.ceil(shown.length / abreast);
  const cards = Array.isArray(overs) ? (overs as readonly Child[]) : [overs as Child];
  let [over, scale]: [Child, number] = [cards.at(-1) ?? null, 1];
  for (const card of cards) {
    const fits = [PHONE.large ? PLATE_TALL_LARGE / PLATE_TALL : 1, 1].find((each) =>
      cardClears(ui, rowCount, card, each),
    );
    if (fits !== undefined) {
      [over, scale] = [card, fits];
      break;
    }
  }
  const tall = scale > 1 ? PLATE_TALL_LARGE : PLATE_TALL;
  // Rows filled from the last, so those listed last (the buttons always shown) keep their place at the foot as one
  // listed before them comes or goes, under a thumb holding one.
  const rows: Node[] = [];
  for (let last = shown.length; last > 0; last -= abreast)
    rows.unshift({
      gap: GAP,
      children: shown.slice(Math.max(0, last - abreast), last).map((button) => buttonNode(ui, presses, button, tall)),
    });
  // Laid for the left hand, by the left thumb at the foot left; inside the screen's safe area.
  const side = PHONE.left ? 0 : 1;
  const safe = safeOf();
  const [across, foot] = [INSET + safe.side, INSET + safe.bottom];
  return {
    direction: 'column',
    alignX: PHONE.left ? 'start' : 'end',
    gap: GAP,
    float: { to: 'screen', at: [side, 1], anchor: [side, 1], x: PHONE.left ? across : -across, y: -foot },
    children: [over, ...rows],
  };
}

/** Whether `rows` rows of buttons `scale` times their height leave the card `over` them standing under the top's
 *  buttons: on a small phone held sideways Large ones, or a full card, would push it up among them. */
function cardClears(ui: Interface, rows: number, over: Child, scale: number): boolean {
  const { width, height } = ui.size;
  const [top] = topButtonsOf(width, height, 1);
  // The card laid alone as it is now, so its first frame, and a frame its words change, stand as they will be drawn.
  const card = over ? layout(over, { x: 0, y: 0, width, height }, { face: ui.renderer.face, thumbs: ui.thumbs }) : [];
  const tall = card[0]?.box.height;
  if (tall === undefined || !top) return true;
  const foot = INSET + safeOf().bottom;
  return height - foot - rows * (Math.round(PLATE_TALL * scale) + GAP) - tall >= top.y + top.height + GAP;
}

/** What the helm's card says: the ship's name and heading, what it is doing, and where it is bound unless `short`
 *  (for a view too short to stand the whole card over the buttons, under the top's). */
function helmCard(state: ConsoleState, width: number, short = false): Node {
  const doing = state.sailing ? 'Under way' : state.resumable ? 'Hove to' : 'At anchor';
  const pace = state.sailing ? ` · ×${state.paceNow}` : '';
  const bound = state.bound !== null ? `Bound for ${state.bound}` : state.line !== doing ? state.line : '';
  return {
    id: 'phone:helm',
    // The notices' glass and hairline, its box its drawn edge, so it lines up with the plates under it.
    fill: CARD_GLASS,
    outline: { width: 1, colour: CARD_LINE },
    solid: true,
    direction: 'column',
    width,
    gap: 3,
    padding: [8, 10],
    label: `${state.name}. ${doing}. ${bound}`,
    children: [
      {
        width: 'grow',
        gap: 8,
        children: [
          { width: 'grow', children: [said(state.name, { colour: BRASS, wrap: false, ellipsis: true })] },
          said(bearingWords(state.heading, state.wind).heading, { wrap: false }),
        ],
      },
      said(`${doing}${pace}`, { colour: TONES.ink, wrap: false }),
      !short && bound !== '' && said(bound, { colour: DIM }),
    ],
  };
}

/** What the phone's helm reaches: the console's presses, a landing offered where the ship lies ('dock', 'ashore', or
 *  none) and what asks after it, and a control pressed as its key is (`pressControl`). */
export interface PhoneHelmActs extends ConsoleActions {
  readonly landfall: 'dock' | 'ashore' | null;
  readonly land: () => void;
}

/** The helm on a phone: its card over its buttons. The view's switch and the map; at sea level sailing on; stopping
 *  and resuming a voyage; docking or going ashore where the sea offers it; and at sea level Manage and leaving the
 *  helm, as the console's sea level offers them. The stick steers and sails, and a tap on the sea sails there. */
export function phoneHelmNode(ui: Interface, presses: FingerPresses, state: ConsoleState, act: PhoneHelmActs): Node {
  const sealevel = state.level === 'sealevel';
  const other: SeaLevel = sealevel ? 'oversea' : 'sealevel';
  const abreast = abreastOn(ui);
  const wide = abreast * BUTTON_WIDE + (abreast - 1) * GAP;
  const card = [helmCard(state, wide), helmCard(state, wide, true)];
  return thumbColumn(
    ui,
    presses,
    [
      { id: 'phone:view', words: sealevel ? 'Oversea view' : 'Sealevel view', press: () => act.level(other) },
      { id: 'phone:plan', words: 'Plan a voyage', press: act.map },
      sealevel && !state.sailing && { id: 'phone:sail-on', words: 'Sail on', press: act.sailOn, primary: true },
      (state.sailing || state.resumable) && {
        id: 'phone:voyage',
        words: state.sailing ? 'Stop' : 'Resume voyage',
        press: act.voyage,
      },
      act.landfall !== null && {
        id: 'phone:land',
        words: act.landfall === 'dock' ? 'Dock' : 'Go ashore',
        press: act.land,
        primary: true,
      },
      sealevel && { id: 'phone:manage', words: 'Manage', press: act.manage, disabled: !state.canManage },
      sealevel && { id: 'phone:helm-leave', words: 'Leave the helm', press: act.leave, disabled: !state.canLeave },
    ],
    card,
  );
}

/** The sea fight's buttons on a phone: holding fire while the guns are aimed, the brace held, the burst, the shot's
 *  kind stepped on, and boarding while it is offered. The stick steers and sets the sails; the gesture finger held
 *  brings the guns to bear, dragged turns the aim, and lifted fires. */
export interface PhoneFight {
  readonly aiming: boolean;
  /** The shot loaded, by its kind ('round'). */
  readonly load: string;
  readonly boardable: boolean;
  readonly act: (id: 'holdFire' | 'brace' | 'burst' | 'shotNext', down: boolean) => void;
  readonly board: () => void;
}

export function phoneFightNode(ui: Interface, presses: FingerPresses, fight: PhoneFight): Node {
  const kind = `${fight.load.charAt(0).toUpperCase()}${fight.load.slice(1)}`;
  return thumbColumn(ui, presses, [
    fight.aiming && {
      id: 'phone:hold-fire',
      words: 'Hold fire',
      press: () => fight.act('holdFire', true),
      primary: true,
    },
    fight.boardable && { id: 'phone:board', words: 'Board', press: fight.board, primary: true },
    { id: 'phone:brace', words: 'Brace', hold: (down) => fight.act('brace', down) },
    { id: 'phone:burst', words: 'Burst', hold: (down) => fight.act('burst', down) },
    {
      id: 'phone:shot',
      words: `Shot: ${kind}`,
      press: () => {
        fight.act('shotNext', true);
        fight.act('shotNext', false);
      },
    },
  ]);
}

/** Where the course set for `setFor` stands on a picture drawn from `shot` `viewport` wide: on it, or held at its edge
 *  while off it; none with no course set. */
export function courseOnPicture(setFor: Point2 | null, shot: Shot, viewport: Viewport): Spot | null {
  if (!setFor) return null;
  const pose = poseOf({ eye: [...shot.eye], forward: forwardOf(shot.yaw, -shot.pitch) }, shot.fov);
  const shown = projectPoint(pose, viewport, [setFor[0], setFor[1], 0]);
  const held = edgeHold(shown, viewport.width, viewport.height, TARGET, HELD_TOP);
  // A phone's held at its edge keeps off the top's buttons, the stick and the thumb's controls, as the foes' edge marks
  // do (`keptOffPhone`), the view in CSS px.
  if (held && PHONE.on) return keptOffPhone({ x: held.x, y: held.y }, viewport.width, viewport.height, COURSE_SIDE, 1);
  return held ? { x: held.x, y: held.y } : { x: shown.x, y: shown.y };
}

/** The mark where the course is set, a brass ring round its point, `spot` (CSS px) on a view `inward` interface pixels
 *  to each: it lets the fingers through. */
export function courseMarkNode(spot: Spot, inward = 1): Node {
  const side = COURSE_SIDE;
  return {
    id: 'phone:course',
    through: true,
    label: 'Course set',
    width: side,
    height: side,
    alignX: 'center',
    alignY: 'center',
    outline: { width: 3, colour: BRASS },
    fill: 'rgba(5,6,8,0.35)',
    float: { to: 'screen', x: spot.x * inward - side / 2, y: spot.y * inward - side / 2, z: 1 },
    children: [{ width: 6, height: 6, fill: BRASS }],
  };
}
