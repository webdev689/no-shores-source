import { BIND_IDS, type BindId, type Binds, CONTROLS, type Context, DEFAULTS, type Device } from './binds.ts';
import { NO_PAD, PadReader, type PadFrame, type PadState, type Waits, padInputs, padOf } from './pad.ts';
import { PHONE } from './phone.ts';
import { NO_TOUCH, type Spot, TouchPad, type TouchRead } from './touch.ts';
import { NO_ACTS, touchActs } from './touchControls.ts';

/** A control the player binds (`binds.ts`). */
export type Action = BindId;

/** The binds the game hears now, who hears them change, which of the keyboard and the pad was used last, and whether
 *  a ranged weapon turns the pad's triggers round. */
export class LiveBinds {
  private binds: Binds = DEFAULTS;
  private readonly heard = new Set<(binds: Binds, kept: boolean) => void>();
  /** The keys and mouse, or the pad: whichever the player used last, whose keys the strip and the sheet show. */
  device: Device = 'keys';
  /** Whether a ranged weapon is drawn on foot, which turns the pad's triggers round: RT fires and LT aims. Every
   *  fight on foot says so each frame (`PlayerFight`). */
  ranged = false;

  get now(): Binds {
    return this.binds;
  }

  /** Binds `binds`; `kept` where they came from where they are kept, so they need not be kept again. */
  set(binds: Binds, kept = false): void {
    this.binds = binds;
    for (const listener of this.heard) listener(binds, kept);
  }

  onChange(listener: (binds: Binds, kept: boolean) => void): void {
    this.heard.add(listener);
  }

  /** What the pad waits to tell apart in `context` (anywhere, without one): each button with a hold bound there, and
   *  each two bound together, so a button with no hold bound where the player is acts as it goes down. */
  waits(context?: Context): Waits {
    const here = BIND_IDS.filter((id) => context === undefined || CONTROLS[id].where.includes(context));
    const names = here.flatMap((id) => this.binds[id].pad);
    const holds = new Set(names.filter((name) => name.endsWith(' hold')).map((name) => name.slice(0, -' hold'.length)));
    const chords = names.filter((name) => name.includes('+')).map((name) => name.split('+') as [string, string]);
    return { holds, chords };
  }
}

/** The binds of the page: one game, one player. */
export const BINDS = new LiveBinds();

/** Whether the player's hands fight this frame: with the pointer locked, or with the pad last used or on a phone and
 *  nothing paused, since neither a pad button nor a finger can lock the pointer; a click on a free pointer only locks
 *  it. */
export const handsFree = (controls: InputFrame, paused: boolean): boolean =>
  controls.locked || (!paused && (BINDS.device === 'pad' || PHONE.on));

/** One frame's input: what is held, what was pressed or let go since the last frame, how far it is pressed (a
 *  stick's lean; 1 for a key held), how far the mouse moved while the pointer was locked, and the wheel's notches
 *  (positive pulled back). */
export interface InputFrame {
  held(action: Action): boolean;
  pressed(action: Action): boolean;
  released(action: Action): boolean;
  amount?(action: Action): number;
  readonly lookX: number;
  readonly lookY: number;
  readonly wheel: number;
  readonly locked: boolean;
  /** Whether a control's state this frame is a phone's touch's (`touchControls.ts`), not a key's or the pad's. */
  touched?(action: Action): boolean;
  /** Where on the view a phone's tap landed this frame, CSS pixels: where its swing or shot is aimed. */
  readonly tapAt?: Spot | null;
  /** Whether a control released this frame was let go off its drawn button rather than lifted on it. */
  dropped?(action: Action): boolean;
}

/** `frame` with `id`'s press its alone: no control that shares a key or a button with it is pressed, nor, where
 *  `held`, held (a bow drawn fires on the left button held). */
export function pressTakenBy(frame: InputFrame, id: Action, held: boolean, binds: Binds = BINDS.now): InputFrame {
  const taken = new Set([...binds[id].keys, ...binds[id].pad]);
  // A tap that moved the dialogue on is no swing, nor any other touch's control, as a click taken is no guard.
  const tapTaken = frame.touched?.(id) ?? false;
  const shares = (action: Action) =>
    (tapTaken && (frame.touched?.(action) ?? false)) ||
    [...binds[action].keys, ...binds[action].pad].some((name) => taken.has(name));
  const free = (action: Action) => !shares(action);
  const heldToo = {
    held: (action: Action) => free(action) && frame.held(action),
    amount: (action: Action) => (free(action) ? (frame.amount?.(action) ?? Number(frame.held(action))) : 0),
  };
  return { ...frame, pressed: (action) => free(action) && frame.pressed(action), ...(held && heldToo) };
}

/** How far `plus` is pressed against `minus`, -1 to 1: a stick's lean, or a key's whole way. */
export function axis(input: InputFrame, minus: Action, plus: Action): number {
  const level = (action: Action) => input.amount?.(action) ?? Number(input.held(action));
  return Math.max(-1, Math.min(1, level(plus) - level(minus)));
}

/** A frame with nothing pressed: what the body is stepped by while a menu is open, so the world goes on. */
export const IDLE: InputFrame = {
  held: () => false,
  pressed: () => false,
  released: () => false,
  lookX: 0,
  lookY: 0,
  wheel: 0,
  locked: true,
};

/** The pads the page sees, where it has the Gamepad API. */
const padsNow = (): readonly (PadState | null)[] =>
  typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];

/** Listens to the keyboard, the mouse, the wheel and, on a phone, the fingers on a canvas, and reads the pad each
 *  frame; `frame()` hands over each frame's input. Clicking the canvas locks the pointer to look round; Escape lets
 *  it go. */
export class Input {
  private readonly down = new Set<string>();
  private readonly pressedSince = new Set<string>();
  private readonly releasedSince = new Set<string>();
  private lookX = 0;
  private lookY = 0;
  private wheel = 0;
  private readonly canvas: HTMLCanvasElement;
  private readonly pad = new PadReader();
  private last = performance.now();
  /** The window over the game, by name, or null for none. */
  private windowUp: string | null = null;
  /** Whether the pad's run is on: clicked, it runs until the stick comes to rest. */
  private running = false;
  /** What the pad's buttons acted as when a window took them, let go at the next frame. */
  private letGo = new Set<string>();
  private readonly padHeard = new Set<(pressed: ReadonlySet<Action>, buttons: ReadonlySet<string>) => void>();
  private readonly framed = new Set<() => void>();
  private readonly buttonsHeard = new Set<(pressed: ReadonlySet<Action>) => void>();
  /** Whether the pointer's lock is owed (`lookRound.ts`): asked for and not yet given, the pointer is hidden and the
   *  world's, its moves look round, and its presses are not the game's controls until the lock is taken. */
  owed = false;
  /** Where the player is, whose binds say which of the pad's buttons wait to be told a tap from a hold. */
  context: Context = 'foot';
  /** The pad's part of the last frame alone, for what hears the keys as they come and the pad each frame. */
  padAlone: InputFrame = IDLE;
  /** The phone's part of the last frame alone, its fingers' and its drawn buttons', for the sea fight, which hears it
   *  each frame as it hears the pad's. */
  touchAlone: InputFrame = IDLE;
  /** The phone's fingers, and what they did by the last frame, for what draws the stick and reads a tap's place. */
  readonly touch = new TouchPad();
  touchNow: TouchRead = NO_TOUCH;
  /** Whether the phone stood upright at the last frame, to hear it turn; null before the first. */
  private upright: boolean | null = null;

  /** A phone turned lets every finger go: each would be heard at the turned view's coordinates as though it had moved
   *  there, a stick's thumb leaning to its rim and a gesture finger swiping. Heard before the drawn buttons read their
   *  fingers (`startPhone`) and again by the frame. */
  heardTurn(): void {
    if (PHONE.on && this.upright !== null && this.upright !== PHONE.upright) this.touch.clear();
    this.upright = PHONE.upright;
  }
  /** Whether a tap at a spot on the view is on a thing the player can use there, so it uses it rather than swing. */
  usableAt: (spot: Spot) => boolean = () => false;
  /** The controls a phone's drawn buttons hold down, as the interface last heard them (the Tenets, the Anima, a
   *  drink): set before each frame, and heard as the touches' own. */
  buttonsHeld: ReadonlySet<Action> = new Set();
  /** Of those, the ones a finger slid onto holds: held, but never pressed (`PhoneControls.slid`). */
  buttonsSlid: ReadonlySet<Action> = new Set();
  /** The controls whose drawn buttons were let go this frame other than by a lift on them (a finger slid off, or taken
   *  back by the browser): their release is no act's, a held aim let go so casting nothing. */
  buttonsDropped: ReadonlySet<Action> = new Set();
  /** Whether the gesture finger down now went down on a thing it can use, so its hold holds Use to its end. */
  private holdUses: boolean | null = null;
  /** The touch's controls held by the last frame, a tap's among them, so the next lets them go. */
  private touchHeld: ReadonlySet<Action> = new Set();

  /** Listens on `canvas`; while `typing` says words are being typed into the interface, or a key (by its bound name)
   *  is another's (a held piece's placer), keys are not the game's; a finger that lands where the drawn interface
   *  `takes` it (CSS pixels) is not the game's either. */
  constructor(
    canvas: HTMLCanvasElement,
    typing: (name: string) => boolean = () => false,
    drawn: { takes(x: number, y: number): boolean } = { takes: () => false },
  ) {
    this.canvas = canvas;
    const press = (name: string) => {
      if (!this.down.has(name)) this.pressedSince.add(name);
      this.down.add(name);
      BINDS.device = 'keys';
    };
    const release = (name: string) => {
      this.down.delete(name);
      this.releasedSince.add(name);
    };
    addEventListener('keydown', (event) => {
      const name = keyNameOf(event);
      if (event.code) wentDown.set(event.code, name);
      if (typing(name)) return;
      press(name);
      if (this.locked && event.key === ' ') event.preventDefault();
    });
    addEventListener('keyup', (event) => release(keyUpNameOf(event)));
    const letGo = () => {
      this.down.clear();
      wentDown.clear();
      this.touch.clear();
    };
    addEventListener('blur', letGo);
    // A phone put away hides the page and may never send the lift of a finger on it, nor blur the window: whatever
    // was held is let go, so nothing stays held, or waits on a lift, as it comes back. A computer's blur does it.
    if (typeof document !== 'undefined' && 'addEventListener' in document)
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && PHONE.on) letGo();
      });
    // A phone's fingers, each by its own id: a finger a window or the interface takes is never the game's.
    const finger = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return [event.clientX - rect.left, event.clientY - rect.top, performance.now() / 1000] as const;
    };
    const touching = (event: PointerEvent) => event.pointerType === 'touch' && PHONE.on;
    canvas.addEventListener('pointerdown', (event) => {
      if (!touching(event)) return;
      const [x, y, now] = finger(event);
      const taken = this.windowUp !== null || drawn.takes(x, y);
      // In a sea fight a second finger pinches nothing, so the aim it would drop is still fired as it lifts.
      const pinches = this.context !== 'fight';
      this.touch.press(event.pointerId, x, y, now, canvas.clientWidth, canvas.clientHeight, taken, pinches);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (touching(event)) this.touch.move(event.pointerId, ...finger(event));
    });
    canvas.addEventListener('pointerup', (event) => {
      if (touching(event)) this.touch.lift(event.pointerId, ...finger(event));
    });
    canvas.addEventListener('pointercancel', (event) => this.touch.cancel(event.pointerId));
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    // A side button also comes as a key of its name (`sideKey`), heard with the pointer free and kept from the game
    // wherever a window keeps the keys.
    canvas.addEventListener('mousedown', (event) => {
      if (!this.locked) return;
      event.preventDefault();
      press(`mouse${event.button}`);
    });
    // A side button's own work (back, forward) is done on its release and its click, so those are kept too.
    addEventListener('mouseup', (event) => {
      if (this.locked) event.preventDefault();
      release(`mouse${event.button}`);
    });
    addEventListener('auxclick', (event) => {
      if (this.locked) event.preventDefault();
    });
    // Moves look round while the pointer is locked, or hidden while its lock is owed.
    addEventListener('mousemove', (event) => {
      if (!this.locked && !this.owed) return;
      this.lookX += event.movementX;
      this.lookY += event.movementY;
    });
    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        this.wheel += Math.sign(event.deltaY);
        BINDS.device = 'keys';
      },
      { passive: false },
    );
  }

  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** Locks the pointer to the canvas, so the mouse looks round. */
  lock(): void {
    void this.canvas.requestPointerLock();
  }

  /** Whether the pointer is the interface's: neither locked nor owed to the world. */
  get pointerFree(): boolean {
    return !this.locked && !this.owed;
  }

  /** Says, each frame, which window is up over the game (`top`, null for none): the pad's buttons are then the
   *  window's, and a button held as one opens, closes or gives way to another does nothing more until it is let go;
   *  what it acted as is let go at once. */
  window(top: string | null): void {
    if (top !== this.windowUp) {
      this.windowUp = top;
      for (const name of this.pad.staleNow()) this.letGo.add(name);
      this.touch.clear();
      this.running = false;
    }
    for (const listener of this.framed) listener();
  }

  /** Whether a window is up over the game (`window`). */
  get covered(): boolean {
    return this.windowUp !== null;
  }

  /** Hears each frame, once the game has said which window is up over it (`window`). */
  onWindow(listener: () => void): void {
    this.framed.add(listener);
  }

  /** Hears the controls the pad pressed each frame, a window's own among them while one is up, and the names of
   *  what it pressed. */
  onPad(listener: (pressed: ReadonlySet<Action>, buttons: ReadonlySet<string>) => void): void {
    this.padHeard.add(listener);
  }

  /** Hears the controls a phone's drawn buttons pressed each frame (`buttonsHeld` newly held), as `onPad` hears the
   *  pad's: what the keys do outside the body's own moves (the menu, the map, the chat) is done for them too. */
  onButtons(listener: (pressed: ReadonlySet<Action>) => void): void {
    this.buttonsHeard.add(listener);
  }

  /** The pad's buttons down now, for a control being bound. */
  get padButtons(): ReadonlySet<string> {
    return this.pad.buttonsDown;
  }

  frame(): InputFrame {
    const now = performance.now();
    const seconds = Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    const binds = BINDS.now;
    const read = this.pad.step(padInputs(padOf(padsNow())), seconds, BINDS.waits(this.context));
    if (this.pad.touched) BINDS.device = 'pad';
    // Under a window the pad presses nothing of the game's, but whatever it lets go is let go, a stick's ways too.
    const released = new Set([...read.released, ...this.letGo]);
    this.letGo.clear();
    const pad: PadFrame = this.windowUp !== null ? { ...NO_PAD, released } : { ...read, released };
    // A ranged weapon turns the triggers round: RT, the swing's, fires, as the guard's left button does.
    const ranged = BINDS.ranged;
    const padNames = (action: Action) => {
      const turned = ranged && action === 'swing' ? 'guard' : ranged && action === 'guard' ? 'swing' : action;
      return binds[turned].pad;
    };
    const padIn = (action: Action, within: ReadonlySet<string>) => padNames(action).some((name) => within.has(name));
    const padAmount = (action: Action) => Math.max(0, ...padNames(action).map((name) => pad.amount(name)));
    if (padIn('run', pad.pressed)) this.running = true;
    if (!['up', 'down', 'left', 'right'].some((way) => pad.amount(`LS ${way}`) > 0)) this.running = false;
    const down = new Set(this.down);
    const pressedSince = new Set(this.pressedSince);
    const releasedSince = new Set(this.releasedSince);
    const keyIn = (action: Action, within: Set<string>) => binds[action].keys.some((name) => within.has(name));
    const running = this.running;
    // A phone's touches, read on the event's clock; under a window they press nothing of the game's.
    // A page that stops playing as a phone (unfolded, a mouse joined) lets every finger go: their lifts go unheard.
    if (!PHONE.on) this.touch.clear();
    this.heardTurn();
    this.touchNow = PHONE.on ? this.touch.read(performance.now() / 1000) : NO_TOUCH;
    const touched = this.touchNow;
    if (touched.down) this.holdUses = this.usableAt(touched.down);
    else if (!touched.pressing && !touched.holdEnded) this.holdUses = null;
    const acts =
      PHONE.on && this.windowUp === null
        ? touchActs(this.touchNow, this.context, ranged, this.usableAt, this.holdUses)
        : NO_ACTS;
    const buttons = PHONE.on && this.windowUp === null ? this.buttonsHeld : [];
    const touchHeld = new Set([...acts.held, ...acts.taps, ...buttons]);
    const fresh = (id: Action) => !this.touchHeld.has(id) && !this.buttonsSlid.has(id);
    const touchPressed = new Set([...acts.taps, ...[...acts.held, ...buttons].filter(fresh)]);
    // A tap or a hold on a thing it can use presses Use, which only the keys' acts do (`Foot.use`): heard as a
    // button's.
    const fingerUses: Action[] = touchPressed.has('use') ? ['use'] : [];
    const buttonsPressed = new Set([...[...buttons].filter(fresh), ...fingerUses]);
    const touchReleased = new Set([...this.touchHeld].filter((id) => !touchHeld.has(id)));
    this.touchHeld = touchHeld;
    const touchAmount = (action: Action) => acts.amounts.get(action) ?? Number(touchHeld.has(action));
    const snapshot: InputFrame = {
      held: (action) =>
        keyIn(action, down) || padIn(action, pad.down) || (action === 'run' && running) || touchHeld.has(action),
      pressed: (action) => keyIn(action, pressedSince) || padIn(action, pad.pressed) || touchPressed.has(action),
      released: (action) => keyIn(action, releasedSince) || padIn(action, pad.released) || touchReleased.has(action),
      amount: (action) => Math.max(Number(keyIn(action, down)), padAmount(action), touchAmount(action)),
      // A finger dragged turns the view as the mouse does, a CSS pixel a pixel.
      lookX: this.lookX + acts.look.x,
      lookY: this.lookY - acts.look.y,
      wheel: this.wheel,
      // Played on the pad or a phone, the game has its controls without the pointer: neither a pad's press nor a
      // finger is a click on the page. A lock owed is the view's too: the pointer is hidden and its moves look round.
      locked: this.locked || this.owed || BINDS.device === 'pad' || PHONE.on,
      touched: (action) => touchHeld.has(action) || touchReleased.has(action),
      tapAt: this.touchNow.tap,
      dropped: (action) => touchReleased.has(action) && this.buttonsDropped.has(action),
    };
    this.touchAlone = {
      ...IDLE,
      held: (action) => touchHeld.has(action),
      pressed: (action) => touchPressed.has(action),
      released: (action) => touchReleased.has(action),
      amount: touchAmount,
      lookX: acts.look.x,
      lookY: -acts.look.y,
    };
    this.padAlone = {
      ...IDLE,
      held: (action) => padIn(action, pad.down),
      pressed: (action) => padIn(action, pad.pressed),
      released: (action) => padIn(action, pad.released),
      amount: padAmount,
    };
    this.pressedSince.clear();
    this.releasedSince.clear();
    this.lookX = 0;
    this.lookY = 0;
    this.wheel = 0;
    const pressed = new Set(BIND_IDS.filter((id) => binds[id].pad.some((name) => read.pressed.has(name))));
    if (read.pressed.size > 0) for (const listener of this.padHeard) listener(pressed, read.pressed);
    if (buttonsPressed.size > 0) for (const listener of this.buttonsHeard) listener(buttonsPressed);
    return snapshot;
  }
}

/** The signs' keys by their place, named as they type without Shift. */
const SIGNS: Readonly<Record<string, string>> = {
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
};

/** A key's name as it is bound: a key that types a letter by that letter in lower case, on any layout; a digit or a
 *  sign by its place on the row, since Shift (the run) turns 2 into '@' and ',' into '<'; any other key by its own
 *  name in lower case. */
export function keyNameOf(event: Pick<KeyboardEvent, 'code' | 'key'>): string {
  const typed = event.key.toLowerCase();
  if (/^Digit\d$/.test(event.code)) return event.code.slice('Digit'.length);
  return /^\p{L}$/u.test(typed) ? typed : (SIGNS[event.code] ?? typed);
}

/** The name each key last went down with, by its place (the input records it as each key goes down). */
const wentDown = new Map<string, string>();

/** A key let go, named as it went down: on a layout whose sign Shift changes, its own name may differ. */
export const keyUpNameOf = (event: Pick<KeyboardEvent, 'code' | 'key'>): string =>
  wentDown.get(event.code) ?? keyNameOf(event);
