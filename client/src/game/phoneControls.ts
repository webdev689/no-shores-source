// A phone's drawn controls, a layer over the HUD: the thumb stick (its ring and knob where a thumb holds it, faint
// where it waits); on foot the right thumb's arc (the Anima, the Tenets and the drink, each wearing what the Arts bar
// and the vitals show, dimmed while unusable; riding, the boost; on a ledge or a wall, Let go and Kick off), presses
// over the weapons' rows, and the top's buttons; fallen, Follow; under a failed trip's veil, Try again. What fingers
// hold on them is read from the touches the interface took (`TouchPad.taken`) by the one reader of every drawn button's
// fingers (`FingerPresses`), so a thumb on the stick and a finger on a Tenet act together, and fed to the input as held
// controls (`Input.buttonsHeld`). A tap on the use prompt, or near the thing it offers, uses it (`usable`).
import type { PhoneArms } from '../combat/hud.ts';
import { weaponRowId } from '../combat/weapons.ts';
import { TONES } from '../plus/tones.ts';
import type { Context } from '../player/binds.ts';
import { MELEE, RANGED_SLOT } from '../player/gear.ts';
import type { Action } from '../player/input.ts';
import { PHONE } from '../player/phone.ts';
import { ANIMA_ROUND, arcOf, arcScale, ROUND, type Spot, TOP_BUTTON, topButtonsOf } from '../player/phoneLayout.ts';
import { type Ring, stickHome, type Taken, TOUCH } from '../player/touch.ts';
import type { Child, Node, Picture } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { onScreen, type Shot } from './camera.ts';
import { GestureMarks } from './phoneGestures.ts';
import { type PhoneMark, phoneMark } from './phoneMarks.ts';
import { type FingerPresses, PRESSES } from './phoneSea.ts';
import { PROMPT_ID } from './usePrompt.ts';

/** How near a tap must land to the thing the use prompt offers, as the shot projects it, to use it, CSS pixels. */
export const USE_REACH = 70;
/** The stick's knob's side, CSS pixels; and how faint its ring stands while no thumb holds it. */
const KNOB = 46;
const WAITING = 0.35;
/** A button that cannot be used now stands this faint. */
const DIM = 0.45;
/** A top button's picture's side, CSS px: its 16 pixels at twice their size. */
const MARK_SIDE = 32;

/** What the phone's controls show and do this frame, as the game says each frame (`show`). */
export interface PhoneNow {
  /** Where the player plays (the controls' context), or null while nothing of the game's is played: a window, the
   *  sheet or the chat over it, a cutscene, the veil. */
  readonly where: Context | null;
  /** The stick where a thumb holds it (`TouchRead.ring`). */
  readonly ring: Ring | null;
  /** On foot, what the arc's buttons wear (`Hud.phoneArms`). */
  readonly arms: PhoneArms | null;
  /** How the body stands: on the ground, hanging from a ledge, climbing a wall, or riding. */
  readonly body: 'ground' | 'hang' | 'climb' | 'mounted';
  /** Which of the top's buttons act here: the held map (lit while it is up), the chat, the horse, and the way back to
   *  the ship (how far it is held, 0 to 1; null where it is not offered). */
  readonly top: {
    readonly map: boolean;
    readonly mapUp?: boolean;
    readonly chat: boolean;
    readonly horse: boolean;
    readonly leave: number | null;
  };
  /** Fallen in a Breach with a company member to follow. */
  readonly follow: boolean;
  /** A trip failed under the veil and waits to be tried again. */
  readonly retry: boolean;
  /** The thing the use prompt offers, its point in the world (null where unknown: its prompt alone uses it) and the
   *  shot it is seen through; null for none. */
  readonly use: { readonly shot: Shot; readonly at: readonly [number, number, number] | null } | null;
  /** The control a lesson's step asks for (`TaskTracker.taught`), its drawn button ringed; null for none. */
  readonly taught: Action | null;
}

export const NOTHING: PhoneNow = {
  where: null,
  ring: null,
  arms: null,
  body: 'ground',
  top: { map: false, chat: false, horse: false, leave: null },
  follow: false,
  retry: false,
  use: null,
  taught: null,
};

/** A drawn button as last laid: its node's id, the control it presses, and whether a finger on it holds the control
 *  (the Arts, the drink, the leave) or presses it once as it goes down. */
interface Laid {
  readonly id: string;
  readonly action: Action;
  readonly held: boolean;
}

/** A disc `side` CSS pixels across, dark glass in a brass rim (bright where `lit`), its rim traced in brass `share` of
 *  the way round from the top (a hold's progress) where one is held. */
function disc(side: number, lit: boolean, share: number | null = null): Picture {
  const steps = share === null ? -1 : Math.round(share * 24);
  return {
    key: `phone disc ${side} ${lit} ${steps}`,
    pixel: { width: side * 2, height: side * 2 },
    source: {
      draw: (context, width, height) => {
        const line = Math.max(2, Math.round(width / 28));
        const radius = width / 2 - line;
        context.beginPath();
        context.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
        context.fillStyle = 'rgba(8,9,12,0.62)';
        context.fill();
        context.lineWidth = line;
        context.strokeStyle = lit ? TONES.brass : 'rgba(192,138,62,0.45)';
        context.stroke();
        if (steps <= 0) return;
        context.beginPath();
        context.arc(width / 2, height / 2, radius, -Math.PI / 2, -Math.PI / 2 + (steps / 24) * Math.PI * 2);
        context.lineWidth = line * 2;
        context.strokeStyle = TONES.brassHi;
        context.stroke();
      },
    },
  };
}

/** A ring `side` across, its line light on the dark: the stick's. */
function ringPicture(side: number): Picture {
  return {
    key: `phone stick ring ${side}`,
    pixel: { width: side * 2, height: side * 2 },
    source: {
      draw: (context, width, height) => {
        const line = Math.max(2, Math.round(width / 40));
        context.beginPath();
        context.arc(width / 2, height / 2, width / 2 - line, 0, Math.PI * 2);
        context.fillStyle = 'rgba(8,9,12,0.28)';
        context.fill();
        context.lineWidth = line;
        context.strokeStyle = 'rgba(239,232,214,0.7)';
        context.stroke();
      },
    },
  };
}

/** How far a lesson's ring stands out from the button it rings, CSS pixels, and how often it breathes, seconds. */
const TAUGHT_OUT = 7;
const TAUGHT_BREATH_S = 1.4;

/** A lesson's ring `side` across: a bright brass line with a soft glow, laid round the button a step asks for. */
function taughtPicture(side: number): Picture {
  return {
    key: `phone taught ${side}`,
    pixel: { width: side * 2, height: side * 2 },
    source: {
      draw: (context, width, height) => {
        const line = Math.max(3, Math.round(width / 22));
        context.beginPath();
        context.arc(width / 2, height / 2, width / 2 - line * 1.5, 0, Math.PI * 2);
        context.lineWidth = line * 3;
        context.strokeStyle = 'rgba(232,196,120,0.25)';
        context.stroke();
        context.lineWidth = line;
        context.strokeStyle = TONES.brassHi;
        context.stroke();
      },
    },
  };
}

/** A disc's lit state `side` across: brass light filling its glass, for a button whose view is up (the map's). */
function onPicture(side: number): Picture {
  return {
    key: `phone disc on ${side}`,
    pixel: { width: side * 2, height: side * 2 },
    source: {
      draw: (context, width, height) => {
        const line = Math.max(2, Math.round(width / 28));
        context.beginPath();
        context.arc(width / 2, height / 2, width / 2 - line * 2, 0, Math.PI * 2);
        context.fillStyle = 'rgba(243,207,134,0.32)';
        context.fill();
        context.lineWidth = line;
        context.strokeStyle = TONES.brassHi;
        context.stroke();
      },
    },
  };
}

/** A round button `side` across with `id`, its middle `at`, wearing `face`, faint where it cannot be used; `share` of a
 *  hold traced round its rim; lit while what it opens is up. */
function round(
  id: string,
  middle: Spot,
  side: number,
  face: Child,
  label: string,
  usable = true,
  share?: number,
  lit = false,
): Node {
  return {
    id,
    label,
    width: side,
    height: side,
    alignX: 'center',
    alignY: 'center',
    opacity: usable ? 1 : DIM,
    float: { to: 'screen', x: Math.round(middle.x - side / 2), y: Math.round(middle.y - side / 2), z: 2 },
    children: [
      { width: side, height: side, picture: disc(side, usable, share ?? null), float: { to: 'parent', z: 0 } },
      lit && { width: side, height: side, picture: onPicture(side), float: { to: 'parent', z: 0 } },
      face && { ...face, float: { to: 'parent', at: [0.5, 0.5], anchor: [0.5, 0.5], z: 1 } },
    ],
  };
}

/** A button's words, in the face's small step. */
const said = (words: string): Node => ({
  text: { words, size: 1, colour: TONES.ink, edge: 'shadow', edgeColour: '#000', wrap: false },
});

/** The thumb stick drawn on a view `width` by `height` interface pixels, `inward` of them to a CSS pixel (the touches'
 *  own): its ring and knob where a thumb holds it (`ring`), else its ring faint where it waits. */
export function stickNode(ring: Ring | null, width: number, height: number, inward = 1): Node {
  const reach = TOUCH.reach * inward;
  const home = stickHome(width / inward, height / inward);
  const css = ring ?? home;
  const middle = { x: css.x * inward, y: css.y * inward };
  const knob = ring ? { x: ring.knobX * inward, y: ring.knobY * inward } : middle;
  return {
    id: 'phone:stick',
    width: 'grow',
    height: 'grow',
    through: true,
    float: { to: 'screen', z: 1 },
    opacity: ring ? 1 : WAITING,
    children: [
      {
        width: reach * 2,
        height: reach * 2,
        picture: ringPicture(reach * 2),
        float: { to: 'screen', x: Math.round(middle.x - reach), y: Math.round(middle.y - reach) },
      },
      {
        width: KNOB * inward,
        height: KNOB * inward,
        picture: disc(KNOB, true),
        float: {
          to: 'screen',
          x: Math.round(knob.x - (KNOB * inward) / 2),
          y: Math.round(knob.y - (KNOB * inward) / 2),
          z: 1,
        },
      },
    ],
  };
}

/** The phone's drawn controls, a layer of the interface drawn each frame from what the game last showed it. */
export class PhoneControls {
  private now: PhoneNow = NOTHING;
  /** The buttons as last laid, and the interface they were laid by. */
  private laid: readonly Laid[] = [];
  private ui: Interface | null = null;
  /** The controls of the buttons last `held` by a finger slid onto them, not one that went down there: held, never
   *  pressed (`Input.buttonsSlid`). */
  slid: ReadonlySet<Action> = new Set();
  /** What the gesture finger's taps, swipes and holds leave drawn where they land, fed each frame. */
  readonly gestures = new GestureMarks();

  /** `presses` reads the fingers on every drawn button, these and any other layer's that lays its own there: the game's
   *  one (`PRESSES`), which the sea's buttons lay theirs in. */
  private readonly presses: FingerPresses;

  constructor(presses: FingerPresses = PRESSES) {
    this.presses = presses;
  }

  /** What the controls show and do this frame. */
  show(now: PhoneNow): void {
    this.now = now;
  }

  /** The controls the fingers the interface took (`taken`, CSS pixels) hold on the buttons as last laid: a held
   *  button's while a finger stays on it, a pressed one's on the frame a finger went down on it. */
  held(taken: readonly Taken[]): ReadonlySet<Action> {
    const ui = this.ui;
    const held = new Set<Action>();
    const slid = new Set<Action>();
    this.slid = slid;
    // Off a phone no button is laid: any still held is let go (a brace held as the phone stopped playing as one).
    if (!PHONE.on) this.presses.letGoAll();
    if (!ui || !PHONE.on) return held;
    // Every drawn button's press, the sea's among them, is read here once a frame, before the input reads its own.
    this.presses.frame(taken, (id) => ui.boxOf(id), ui.inward);
    for (const button of this.laid) {
      const pressed = this.presses.isPressed(button.id);
      if (button.held ? this.presses.isHeld(button.id) : pressed) held.add(button.action);
      if (button.held && !pressed && this.presses.isHeld(button.id)) slid.add(button.action);
    }
    return held;
  }

  /** Whether a tap at `spot` (CSS pixels) uses what the use prompt offers: on the prompt itself, or within
   *  `USE_REACH` of the thing as its shot projects it. */
  readonly usable = (spot: Spot): boolean => {
    const ui = this.ui;
    // The prompt's place is the leave held's too, which is no use (`now.use` is none then).
    const prompt = this.now.use ? ui?.boxOf(PROMPT_ID) : null;
    const [x, y] = [spot.x * (ui?.inward ?? 1), spot.y * (ui?.inward ?? 1)];
    if (prompt && x >= prompt.x && y >= prompt.y && x < prompt.x + prompt.width && y < prompt.y + prompt.height)
      return true;
    const use = this.now.use;
    const seen = use?.at && onScreen(use.shot, { width: PHONE.width, height: PHONE.height }, use.at);
    return !!seen && Math.hypot(seen[0] - spot.x, seen[1] - spot.y) <= USE_REACH;
  };

  /** The layer over the view `ui` lays, none off a phone. */
  node(ui: Interface): Node | null {
    this.ui = ui;
    const now = this.now;
    const laid: Laid[] = [];
    this.laid = laid;
    if (!PHONE.on) return null;
    const { width, height } = ui.size;
    const least = TOP_BUTTON;
    const children: Child[] = [];
    const press = (id: string, action: Action, held = false, disc = false) => {
      laid.push({ id, action, held });
      this.presses.lay(id, disc);
      return id;
    };
    if (now.retry)
      children.push({
        id: press('phone:retry', 'confirm'),
        role: 'primary',
        padding: [12, 24],
        minHeight: least,
        alignY: 'center',
        float: { to: 'screen', at: [0.5, 1], anchor: [0.5, 1], y: -Math.round(height * 0.2), z: 3 },
        children: [said('Try again')],
      });
    const where = now.where;
    if (where === 'foot' || where === 'helm' || where === 'fight')
      children.push(...this.gestures.nodes(ui.inward), stickNode(now.ring, width, height, ui.inward));
    if (where === 'foot') children.push(...this.arc(width, height, press), ...this.weapons(ui, press));
    // Under death's Respawn, as its words stand.
    const respawn = ui.boxOf('hud:respawn');
    const under = respawn ? respawn.y + respawn.height + 12 : Math.round(height * 0.6);
    if (where === 'dead' && now.follow)
      children.push({
        id: press('phone:follow', 'follow'),
        role: 'button',
        padding: [12, 20],
        minHeight: least,
        alignY: 'center',
        float: { to: 'screen', at: [0.5, 0], anchor: [0.5, 0], y: under, z: 2 },
        children: [said('Follow next')],
      });
    if (where !== null) children.push(...this.top(width, height, where, press));
    // The button a lesson asks for, ringed where it was laid last frame, breathing; the ring takes no finger.
    const taught = laid.find((button) => button.action === now.taught);
    const box = taught && ui.boxOf(taught.id);
    if (box) {
      const out = TAUGHT_OUT;
      const side = Math.max(box.width, box.height) + out * 2;
      const breath = 0.5 + 0.5 * Math.cos(((performance.now() / 1000) * Math.PI * 2) / TAUGHT_BREATH_S);
      children.push({
        id: 'phone:taught',
        width: side,
        height: side,
        through: true,
        opacity: 0.55 + 0.45 * breath,
        picture: taughtPicture(side),
        float: {
          to: 'screen',
          x: Math.round(box.x + box.width / 2 - side / 2),
          y: Math.round(box.y + box.height / 2 - side / 2),
          z: 3,
        },
      });
    }
    // Not let through as a whole: its buttons take the fingers on them; the rest of it takes none, nor does the stick.
    return { width: 'grow', height: 'grow', children };
  }

  /** The right thumb's arc on foot: the Anima's button (riding, the boost's), the Tenets' and the drink's; on a ledge
   *  or a wall, Let go and Kick off in their place. */
  private arc(
    width: number,
    height: number,
    press: (id: string, action: Action, held?: boolean, disc?: boolean) => string,
  ): Node[] {
    const { arms, body } = this.now;
    const {
      anima,
      round: [first, second, third],
    } = arcOf(width, height);
    const size = arcScale(width, height);
    const [side, big] = [ROUND * size, ANIMA_ROUND * size];
    if (body === 'hang' || body === 'climb')
      return [
        round(press('phone:crouch', 'crouch', false, true), first, side, said('Let go'), 'Let go'),
        body === 'climb' && round(press('phone:jump', 'jump', false, true), second, side, said('Kick off'), 'Kick off'),
      ].filter((made): made is Node => !!made);
    if (!arms) return [];
    const made: Node[] = [];
    if (arms.boost)
      made.push(
        round(
          press('phone:boost', 'jump', true, true),
          anima,
          big,
          arms.boost.face,
          arms.boost.words,
          arms.boost.ready,
        ),
      );
    else if (arms.arts) {
      const [animaFace, oneFace, twoFace] = arms.arts;
      const ready = arms.ready ?? [false, false, false];
      const words = arms.artWords;
      made.push(
        round(press('phone:anima', 'anima', true, true), anima, big, animaFace, words[0] ?? 'Anima', ready[0]),
        round(
          press('phone:tenetOne', 'tenetOne', true, true),
          first,
          side,
          oneFace,
          words[1] ?? 'First Tenet',
          ready[1],
        ),
        round(
          press('phone:tenetTwo', 'tenetTwo', true, true),
          second,
          side,
          twoFace,
          words[2] ?? 'Second Tenet',
          ready[2],
        ),
      );
    }
    // A flask, the draughts held beside it: the vitals' charges' diamonds read as no drink at a thumb's size.
    const { held } = arms.drink;
    const flask: Node = {
      width: MARK_SIDE,
      height: MARK_SIDE,
      picture: phoneMark('drink'),
      children: [{ ...said(String(held)), float: { to: 'parent', at: [1, 1], anchor: [0.5, 0.75] } }],
    };
    made.push(round(press('phone:heal', 'heal', true, true), third, side, flask, `Drink, ${held} held`, held > 0));
    return made;
  }

  /** Over each weapon's row, where the fight's display laid it, a press as large: tapped, it takes up that loadout, or
   *  puts the one drawn away. */
  private weapons(ui: Interface, press: (id: string, action: Action) => string): Node[] {
    const shown = this.now.arms?.weapons;
    if (!shown || this.now.body !== 'ground') return [];
    return [MELEE, RANGED_SLOT].flatMap((slot): Node[] => {
      const box = ui.boxOf(weaponRowId(slot));
      if (!box) return [];
      const action: Action = slot === shown.inHand && !shown.away ? 'ready' : slot === RANGED_SLOT ? 'ranged' : 'melee';
      return [
        {
          id: press(`phone:weapon-${slot}`, action),
          label: action === 'ready' ? 'Put the weapon away' : slot === RANGED_SLOT ? 'Ranged loadout' : 'Melee loadout',
          solid: true,
          width: box.width,
          height: box.height,
          float: { to: 'screen', x: box.x, y: box.y, z: 2 },
        },
      ];
    });
  }

  /** The top's buttons where they act: the menu everywhere; on foot the held map, the chat, the horse (a whistle, or
   *  getting down) and the way back to the ship, held; fallen, the chat; at the helm and in a sea fight, the chat. */
  private top(
    width: number,
    height: number,
    where: Context,
    press: (id: string, action: Action, held?: boolean, disc?: boolean) => string,
  ): Node[] {
    const { top, body } = this.now;
    const foot = where === 'foot';
    const mounted = body === 'mounted';
    const shown: [string, Action, string, PhoneMark, boolean, number?][] = [
      ['phone:menu', 'character', 'Menu', 'menu', true],
      ['phone:map', 'landMap', top.mapUp ? 'Close the map' : 'Map', 'map', foot && top.map],
      ['phone:chat', 'chat', 'Chat', 'chat', top.chat],
      [
        'phone:horse',
        'mount',
        mounted ? 'Get down' : 'Horse',
        mounted ? 'down' : 'horse',
        foot && (top.horse || mounted),
      ],
      ['phone:leave', 'leave', 'Ship', 'ship', foot && top.leave !== null, top.leave ?? undefined],
    ];
    const offered = shown.filter(([, , , , acts]) => acts);
    const boxes = topButtonsOf(width, height, offered.length);
    return offered.map(([id, action, words, mark, , share], index) => {
      const box = boxes[index] ?? { x: 0, y: 0, width: TOP_BUTTON, height: TOP_BUTTON };
      const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      // Its picture at twice its pixels; its words the screen reader's (`label`).
      const face: Node = { width: MARK_SIDE, height: MARK_SIDE, picture: phoneMark(mark) };
      const lit = id === 'phone:map' && !!top.mapUp;
      return round(press(id, action, action === 'leave', true), middle, box.width, face, words, true, share, lit);
    });
  }
}
