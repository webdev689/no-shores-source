import {
  type CaptainMode,
  type FightCaptain,
  type FightEvent,
  type FightLay,
  type FightLook,
  type FightOrders,
  type FightVessel,
  type FightView,
  SHOT_CYCLE,
  type ShipState,
  SIDE_NAMES,
  type SideName,
} from '../rules/fightRules.ts';
import type { Pose, ShipFloats } from '../rules/landRules.ts';
import { helmOf } from '../ships/helmKeys.ts';
import { sightedWords } from '../ships/shipBars.ts';
import { MOST_TICKS, TICK_SECONDS } from './sailing.ts';

/** Where a fight is fought: the land's rules, over the open landmass; null when another landmass is open. */
export interface FightSource {
  /** `hull` the player's, the Sloop unless given (0 the Sloop to 3 the Frigate). */
  fightBegin(id: string, ship: ShipFloats, seed: number, time: number, hull?: number): Promise<FightView | null>;
  fightStep(id: string, orders: FightOrders, time: number, ticks: number): Promise<FightView | null>;
  fightEnd(): Promise<void>;
  /** Whether a room it steps through has gone unheard, so no step is sent until it speaks; none for one that cannot. */
  quiet?(): boolean;
}

/** What the player does in a frame: the keys held (the helm's, and C to brace), a rung press, the look they lay
 *  while aiming, a release of the guns, steps of the load, and a tap for a burst of speed. */
export interface FightInput {
  readonly held: ReadonlySet<string>;
  readonly press: string | undefined;
  readonly look: FightLook | null;
  readonly fire: boolean;
  readonly loadSteps: number;
  readonly boost: boolean;
}

/** How long a message stays on the panel, seconds. */
const MESSAGE_S = 3.5;
const SIDE_WORDS: Readonly<Record<SideName, string>> = {
  port: 'port',
  starboard: 'starboard',
  bow: 'bow',
  stern: 'stern',
};
/** The panel has a line for each captain within this of the player's ship, metres. */
export const LINE_REACH_M = 400;
/** What a captain is about, in plain words: the rules' modes, and its state once it is not afloat. */
const MODE_WORDS: Readonly<Record<CaptainMode | ShipState, string>> = {
  engage: 'closing',
  cruise: 'cruising',
  flee: 'running',
  afloat: 'afloat',
  struck: 'struck',
  sinking: 'going down',
  sunk: 'sunk',
};

/** DFO's words for what happened, as the panel says them, or none; a captain's ship is named by its number. */
export function wordsFor(event: FightEvent, nameOf: (ship: number) => string): string | null {
  if (event.kind === 'refused') {
    if (event.why === 'no-guns') return 'No guns bear there.';
    if (event.why === 'silent') return 'Your guns are silent. The ship is crippled.';
    if (event.why === 'braced') return 'You are braced. Let go of the brace to fire.';
    if (event.why === 'no-barrels') return 'No fire barrels left.';
    const side = SIDE_WORDS[event.side ?? 'port'];
    return `The ${side} guns are reloading (${(event.left ?? 0).toFixed(1)} s).`;
  }
  if (event.kind === 'ram' && event.by === 0) return 'You ram the ship!';
  if (event.kind === 'no-sail') return 'The rigging is shot away. No sail will set.';
  if (event.kind === 'state' && event.ship > 0 && event.state === 'struck')
    return `The ${nameOf(event.ship)} surrenders!`;
  if (event.kind === 'state' && event.ship > 0 && event.state === 'sinking')
    return `The ${nameOf(event.ship)} is going down!`;
  return null;
}

/** The fight played in the World Editor: the rules' last answer, the ticks the page owes it, the presses waiting
 *  for a step (the release, the load, a rung, a burst), the events not yet shown, and the messages on the panel. One
 *  step is with the rules at a time. */
export class Fighting {
  private readonly source: FightSource;
  private readonly id: string;
  private answer: FightView;
  private owed = 0;
  private pending = false;
  private fires = 0;
  private boosts = 0;
  private loadSteps = 0;
  private readonly presses: string[] = [];
  private events: FightEvent[] = [];
  /** The look held last while aiming: each release fires it, as the aim lets go the frame it is let go. */
  private lastLook: FightLook | null = null;
  private said: { readonly text: string; readonly until: number }[] = [];
  /** The player's ship's kind, as the readout names it. */
  readonly own: string;

  private constructor(source: FightSource, id: string, answer: FightView, now: number, own = 'Sloop') {
    this.own = own;
    this.source = source;
    this.id = id;
    this.answer = answer;
    // Begun with several captains, the fight sights them all at once, by how many and the nearest.
    const afloat = captainsOf(answer).filter((captain) => captain.state !== 'sunk');
    const nearest = Math.round(Math.min(...afloat.map((captain) => apart(answer, captain))));
    this.say(
      afloat.length > 1
        ? `${afloat.length} ships are sighted, the nearest ${nearest} m off.`
        : sightedWords(answer.captain.name, apart(answer, answer.captain)),
      now,
    );
  }

  /** Calls a Grey Tithe captain onto the ring round the player's `ship` of `hull`, or says why none comes. The rules
   *  decide where. */
  static async begin(
    source: FightSource,
    id: string,
    ship: ShipFloats,
    seed: number,
    time: number,
    hull?: number,
  ): Promise<Fighting | string> {
    const answer = await source
      .fightBegin(id, ship, seed, time, hull)
      .catch((error: unknown) => (error instanceof Error ? error.message : String(error)));
    if (answer === null) return 'Open this landmass to fight on it.';
    if (typeof answer === 'string') return answer;
    return new Fighting(source, id, answer, time);
  }

  /** A fight begun elsewhere (the sea room's, or the story's), its first view `answer`; `source` steps it. `own` is
   *  the player's ship's kind as the readout names it. */
  static joined(source: FightSource, id: string, answer: FightView, now: number, own?: string): Fighting {
    return new Fighting(source, id, answer, now, own);
  }

  get view(): FightView {
    return this.answer;
  }

  /** The player's Sloop as the fight last left it. */
  get player(): { readonly ship: ShipFloats; readonly pose: Pose } {
    const [heave = 0, pitch = 0, roll = 0, aground = 0] = this.answer.player.pose;
    return { ship: new Float64Array(this.answer.player.ship), pose: { heave, pitch, roll, aground: aground !== 0 } };
  }

  /** Puts `text` on the panel at `now` for `MESSAGE_S`, in place of the same words standing. */
  say(text: string, now: number): void {
    this.said = [...this.said.filter((message) => message.text !== text), { text, until: now + MESSAGE_S }];
  }

  /** Owes the fight `seconds` more and, unless a step is with the rules, sends the whole ticks owed (a second's at
   *  most), the last ending at `time`, with the player's orders. Presses wait for a step. */
  advance(seconds: number, input: FightInput, time: number, fail: (error: unknown) => void): void {
    if (input.press) this.presses.push(input.press);
    if (input.fire) this.fires++;
    if (input.boost) this.boosts++;
    // A frame aimed with no look laid (the view easing round to the other side) lets the last look go, so a release
    // then fires nothing rather than the side laid before; one owed a release keeps it until it is sent.
    if (input.look) this.lastLook = input.look;
    else if (!input.fire && this.fires === 0) this.lastLook = null;
    this.loadSteps += input.loadSteps;
    this.owed = Math.min(this.owed + seconds, MOST_TICKS * TICK_SECONDS);
    // Unheard, the room is sent nothing; the presses wait for the step after it speaks.
    if (this.pending || this.answer.over || this.source.quiet?.() === true) return;
    const ticks = Math.floor(this.owed / TICK_SECONDS + 1e-6);
    if (ticks === 0) return;
    this.owed = Math.max(0, this.owed - ticks * TICK_SECONDS);
    const loaded = SHOT_CYCLE.indexOf(this.answer.player.guns.load);
    const step = Math.sign(this.loadSteps);
    const load = step === 0 ? null : (SHOT_CYCLE[(loaded + step + SHOT_CYCLE.length) % SHOT_CYCLE.length] ?? null);
    this.loadSteps -= step;
    const orders: FightOrders = {
      helm: helmOf(input.held, this.presses.shift()),
      aim: input.look ?? (this.fires > 0 ? this.lastLook : null),
      fire: this.fires > 0,
      brace: input.held.has('c'),
      load,
      boost: this.boosts > 0,
    };
    this.fires = Math.max(0, this.fires - 1);
    this.boosts = Math.max(0, this.boosts - 1);
    this.pending = true;
    this.source
      .fightStep(this.id, orders, time - ticks * TICK_SECONDS, ticks)
      .then((answer) => {
        this.pending = false;
        if (!answer) return;
        this.answer = answer;
        this.events.push(...answer.events);
        for (const event of answer.events) {
          const words = wordsFor(event, (ship) => nameOf(answer, ship));
          if (words) this.say(words, time);
        }
        if (answer.over === 'gone') this.say(`The ${answer.captain.name} is gone.`, time);
      })
      .catch((error: unknown) => {
        this.pending = false;
        fail(error);
      });
  }

  /** The events since last taken, for the effects. */
  takeEvents(): FightEvent[] {
    const taken = this.events;
    this.events = [];
    return taken;
  }

  /** The panel's lines at `now`: each captain's within `LINE_REACH_M`, nearest first, the lay (on target only while
   *  its side can fire), the broadside warning naming the nearest captain running out, and the messages. */
  lines(now: number): string[] {
    const { player, lay } = this.answer;
    const near = captainsOf(this.answer)
      .filter((captain) => captain.state !== 'sunk')
      .map((captain) => ({ captain, apart: Math.round(apart(this.answer, captain)) }))
      .filter(({ apart }) => apart <= LINE_REACH_M)
      .sort((one, other) => one.apart - other.apart);
    const whole = (have: number, most: number) => `${Math.ceil(have)}/${most}`;
    // The player's own hurts and guns are the readout's plate and its abilities' bar.
    const lines = [
      ...near.map(
        ({ captain, apart }) =>
          `${captain.name}, ${apart} m off, ${MODE_WORDS[captain.state === 'afloat' ? captain.mode : captain.state]}: ` +
          `hull ${whole(captain.hull, captain.max_hull)}, sails ${whole(captain.sail, captain.max_sail)}, ` +
          `${Math.round(captain.crew)} men.`,
      ),
    ];
    if (lay) lines.push(layWords(lay, sideReady(player, lay.side)));
    const warning = captainsOf(this.answer)
      .filter((captain) => captain.run_out.length > 0 && captain.state === 'afloat')
      .sort((one, other) => apart(this.answer, one) - apart(this.answer, other))[0];
    if (warning) lines.push(`Broadside from the ${warning.name}: C to brace.`);
    return [...lines, ...this.messages(now)];
  }

  /** The messages standing at `now`, the newest last: what happened, each for `MESSAGE_S`. */
  messages(now: number): string[] {
    this.said = this.said.filter((message) => message.until > now);
    return this.said.map((message) => message.text);
  }

  /** Ends the fight: the captain and its balls are gone. */
  end(): Promise<void> {
    return this.source.fightEnd();
  }
}

/** Whether the ship's `side` can fire now: it is afloat, not braced, and that battery is loaded, with a fire barrel
 *  left for the stern's. */
export function sideReady(
  player: { readonly state: string; readonly guns: Pick<FightVessel['guns'], 'braced' | 'left' | 'barrels'> },
  side: SideName,
): boolean {
  const loaded = (player.guns.left[SIDE_NAMES.indexOf(side)] ?? 0) <= 0;
  const stocked = side !== 'stern' || player.guns.barrels > 0;
  return player.state === 'afloat' && !player.guns.braced && loaded && stocked;
}

/** The panel's line for a lay: the battery laid, and on target only while it is `ready` to fire. */
export function layWords(lay: Pick<FightLay, 'side' | 'on_target'>, ready: boolean): string {
  if (lay.side === 'stern') return 'Stern: roll a fire barrel.';
  return `Laying the ${lay.side} guns${lay.on_target && ready ? ': on target.' : '.'}`;
}

/** Every captain in the fight: the first, then any other. */
function captainsOf(view: FightView): readonly FightCaptain[] {
  return [view.captain, ...(view.others ?? [])];
}

/** The name of the ship the fight's events number `ship`, by the number each captain carries. */
function nameOf(view: FightView, ship: number): string {
  return captainsOf(view).find((captain) => captain.id === ship)?.name ?? view.captain.name;
}

/** How far a captain lies from the player's ship, metres. */
function apart(view: FightView, captain: FightCaptain): number {
  const [x = 0, y = 0] = captain.ship;
  const [ownX = 0, ownY = 0] = view.player.ship;
  return Math.hypot(x - ownX, y - ownY);
}
