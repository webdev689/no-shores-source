// The task tracker: one window at the right of the view naming the quest the player is on, its task now, and the
// steps of it, each ticked off as it is met or counting what is left. A quest hands it data alone (`Quest`), so any
// quest after the prologue uses it as it is. It reads what the player does, never a press of its own, so it serves
// keys and touch alike; only on a phone a tap on it folds it to its quest's name, and another opens it. It stays a
// while and fades, and comes back as a step is met or counts, a new task or quest comes, or the menu is left.
import type { BindId } from '../player/binds.ts';
import { PHONE } from '../player/phone.ts';
import { TONES } from '../plus/tones.ts';
import { announce } from '../ui/announce.ts';
import { cubicBezier } from '../ui/ease.ts';
import type { Node } from '../ui/node.ts';
import type { Box } from '../ui/quads.ts';
import { objectiveBox } from './quests/questCard.ts';
import { header, keycap } from './hudParts.ts';
import { percentWords } from '../ui/percent.ts';

/** One step of a task: its words, the keys that do it (each on a keycap), what is left of it (a count, or in words:
 *  points lit of all), the seconds left on its clock, the share of something it keeps whole (a ward's health, 0 to
 *  1), and whether it is met. */
export interface Step {
  readonly text: string;
  /** A word under its words: the way to where it is done, or that it is done anywhere. */
  readonly note?: string;
  readonly keys?: readonly string[];
  /** On a phone, the control a drawn button does that the step asks for, the button then ringed (`buttonAsked`). */
  readonly asks?: BindId;
  readonly count?: number | string;
  readonly clock?: number;
  readonly share?: number;
  readonly done?: boolean;
}

/** Seconds as a clock reads them, m:ss, a part second counted as whole: "2:05". */
export const clockWords = (seconds: number): string => {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/** What a step shows beside its words: its clock, its share as a percentage, or its count. */
const leftOf = (step: Step): string | undefined =>
  step.clock !== undefined
    ? clockWords(step.clock)
    : step.share !== undefined
      ? percentWords(step.share)
      : step.count === undefined
        ? undefined
        : String(step.count);

/** How often a clock is told aloud as it runs, seconds, and the last seconds it is told each one; a share is told at
 *  each quarter it passes. A screen reader hearing every second would hear nothing else. */
const CLOCK_TOLD_S = 30;
const CLOCK_LAST_S = 10;
const SHARE_STEPS = 4;

/** Whether a step's change from `was` is told aloud: met, its count changed, its clock come or reaching a told
 *  second, or its share passing a quarter. */
export function toldChange(was: Step, step: Step): boolean {
  const [before, after] = [was.clock, step.clock];
  const shown = after === undefined ? undefined : Math.ceil(after);
  const clocked =
    shown !== undefined &&
    (before === undefined || (shown !== Math.ceil(before) && (shown % CLOCK_TOLD_S === 0 || shown <= CLOCK_LAST_S)));
  const quarter = (share: number | undefined) => (share === undefined ? -1 : Math.ceil(share * SHARE_STEPS));
  return was.done !== step.done || was.count !== step.count || clocked || quarter(was.share) !== quarter(step.share);
}

/** A quest as the tracker shows it: its name, the task now, and that task's steps. */
export interface Quest {
  readonly name: string;
  readonly task: string;
  readonly steps: readonly Step[];
}

/** The steps of `after` met since `before` showed them unmet, by their place: a step of a new task is never counted as
 *  just met, so a task begins without a flash. */
export function justMet(before: Quest | null, after: Quest | null): number[] {
  if (!before || !after || before.name !== after.name || before.task !== after.task) return [];
  return after.steps.flatMap((step, index) => {
    const was = before.steps.find((each) => each.text === step.text);
    return step.done && was && !was.done ? [index] : [];
  });
}

/** Whether a step's change from `was` brings the tracker back: met, or its count changed. A clock or a ward's health
 *  is no progress. */
const progressed = (was: Step | undefined, step: Step): boolean =>
  !was || Boolean(was.done) !== Boolean(step.done) || was.count !== step.count;

/** Whether two quests read alike, word for word: compared field by field, so a frame that changes nothing makes
 *  nothing. */
export function sameQuest(one: Quest | null, other: Quest | null): boolean {
  if (one === null || other === null) return one === other;
  if (one.name !== other.name || one.task !== other.task || one.steps.length !== other.steps.length) return false;
  return one.steps.every((step, index) => {
    const that = other.steps[index];
    const keys = step.keys ?? [];
    const thoseKeys = that?.keys ?? [];
    return (
      that !== undefined &&
      step.text === that.text &&
      step.note === that.note &&
      step.asks === that.asks &&
      step.count === that.count &&
      step.clock === that.clock &&
      step.share === that.share &&
      Boolean(step.done) === Boolean(that.done) &&
      keys.length === thoseKeys.length &&
      keys.every((key, place) => key === thoseKeys[place])
    );
  });
}

/** The tracker's id where it stands in play, which the key strip keeps under. */
export const TRACKER_ID = 'hud:tracker';
/** Where the page keeps that a phone's tracker is folded to its quest's name. */
const FOLDED_KEY = 'noshores.trackerFolded';

export class TaskTracker {
  private shown: Quest | null = null;
  /** Whether anything was shown yet: the first call takes note even of no quest. */
  private begun = false;
  /** When the task now came (seconds), and when its steps just met were met. */
  private freshAt = Number.NEGATIVE_INFINITY;
  private metAt = Number.NEGATIVE_INFINITY;
  private met: number[] = [];
  /** When the tracker last came up (seconds) and how much of it showed then, whether the menu was open last frame,
   *  and since when it stands covered. */
  private upAt = Number.NEGATIVE_INFINITY;
  private upFrom = 1;
  private menuWas = false;
  private coveredAt: number | null = null;
  /** Whether the task and its next step stay in sight over the menu while it is open, in the middle of its foot:
   *  the story's lessons, which go on as the menu is used. */
  inMenu = false;
  /** Whether a phone's tracker is folded to its quest's name, as the page keeps it; read once. */
  private folded: boolean | null = null;

  /** Whether a phone's tracker stands folded to its quest's name. */
  get isFolded(): boolean {
    if (this.folded === null)
      try {
        this.folded = localStorage.getItem(FOLDED_KEY) === '1';
      } catch {
        this.folded = false;
      }
    return this.folded;
  }

  /** Folds a phone's tracker to its quest's name, or opens it again: a tap on it. Kept by the page. */
  fold(): void {
    this.folded = !this.isFolded;
    try {
      localStorage.setItem(FOLDED_KEY, this.folded ? '1' : '0');
    } catch {
      // A page that keeps nothing keeps it so until it closes.
    }
  }

  /** The drawn button asked for by the first step not yet met that asks for one (`Step.asks`), for a phone's controls
   *  to ring, though a step before it with no button waits too; null for none. */
  get taught(): BindId | null {
    return this.shown?.steps.find((step) => !step.done && step.asks)?.asks ?? null;
  }

  /** Shows `quest`, or hides the tracker for none. Called every frame, it takes note only when the quest's words
   *  change; a new task slides in, and a step just met flashes as its box is ticked. */
  show(quest: Quest | null, now = performance.now() / 1000): void {
    if (this.begun && sameQuest(quest, this.shown)) return;
    this.begun = true;
    const before = this.shown;
    const met = justMet(before, quest);
    const fresh = quest !== null && (this.shown?.task !== quest.task || this.shown.name !== quest.name);
    this.shown = quest;
    if (met.length > 0) [this.met, this.metAt] = [met, now];
    if (fresh) {
      [this.freshAt, this.upAt, this.upFrom] = [now, now, 1];
      this.met = [];
      announce(`${quest.name}: ${quest.task}`);
    } else if (quest && before) {
      if (
        quest.steps.some((step) =>
          progressed(
            before.steps.find((each) => each.text === step.text),
            step,
          ),
        )
      )
        this.raise(now);
      // Each change worth telling is told: a step met, its count changed, its clock or its share at a told step.
      for (const step of quest.steps) {
        const was = before.steps.find((each) => each.text === step.text);
        if (was && !toldChange(was, step)) continue;
        const left = leftOf(step);
        announce(`${step.text}${left === undefined ? '' : ` ${left}`}${step.done ? ', done' : ''}`);
      }
    }
  }

  /** Brings the tracker up again for its while at `now` (seconds), fading in from what showed of it. */
  private raise(now: number): void {
    [this.upFrom, this.upAt] = [this.seen(now, false), now];
  }

  /** Hears each frame whether the menu is open at `now` (seconds): the tracker comes up as it is left. */
  menu(open: boolean, now = performance.now() / 1000): void {
    if (this.menuWas && !open) this.raise(now);
    this.menuWas = open;
  }

  /** Hears each frame whether the tracker is covered at `now` (seconds), by the loading veil or a dungeon's map: the
   *  time it stands covered is given back, so its while is one the player sees. */
  covered(covered: boolean, now = performance.now() / 1000): void {
    if (covered) this.coveredAt ??= now;
    if (covered || this.coveredAt === null) return;
    const seen = Math.max(0, this.coveredAt - this.upAt);
    if (seen < STAY_S) this.upAt = now - seen;
    this.coveredAt = null;
  }

  /** How much of the tracker shows at `now` (seconds), 0 to 1: coming back in over `FRESH_S` from what showed as it
   *  came up, whole for `STAY_S` after, then fading over `FADE_S`; at once each way when `still`. */
  seen(now: number, still: boolean): number {
    const since = now - this.upAt;
    if (still) return since < STAY_S ? 1 : 0;
    const going = Math.min(1, Math.max(0, (since - STAY_S) / FADE_S));
    return Math.min(1, this.upFrom + since / FRESH_S, 1 - going);
  }

  /** The tracker in a view `width` by `height` CSS pixels at `now` (seconds): at the right, under the place's name,
   *  its words a step larger where the view is 1500 by 900 or more; still when `still`. Faded out, it keeps its place,
   *  so the key strip under it keeps its size as it comes and goes. On a phone, while it shows and `taps`, it is
   *  pressed to fold and open (`fold`), folded a finger's height of its quest's name alone. */
  node(
    view: { readonly width: number; readonly height: number },
    now: number,
    still: boolean,
    menuFoot: Box | null = null,
    taps = true,
  ): Node | null {
    const quest = this.shown;
    if (!quest) return null;
    const big = view.width >= 1500 && view.height >= 900;
    if (this.inMenu && menuFoot) return inFoot(quest, menuFoot, big ? 2 : 1);
    const narrow = view.width <= 900;
    const size = big ? 2 : 1;
    const width = big ? 396 : narrow ? Math.min(264, view.width - 56) : 264;
    const top = narrow ? Math.max(0.32 * view.height, 220) : Math.max(0.24 * view.height, 168);
    const came = still ? 1 : cubicBezier(0.16, 1, 0.3, 1, Math.min(1, Math.max(0, (now - this.freshAt) / FRESH_S)));
    // Four hard steps from lit to settled, as `steps(4, end)` takes them.
    const flash = still ? 0 : 1 - Math.floor(Math.min(1, Math.max(0, (now - this.metAt) / MET_S)) * 4) / 4;
    const seen = this.seen(now, still);
    const tapped = PHONE.on && taps && seen > 0;
    const folded = PHONE.on && this.isFolded;
    return {
      id: TRACKER_ID,
      role: tapped ? 'button' : 'window',
      ...(tapped && { label: `${quest.name}: ${folded ? 'show its steps' : 'fold it'}`, press: true }),
      direction: 'column',
      through: !tapped,
      width,
      opacity: came * seen,
      offset: [Math.round((1 - came) * 14), 0],
      float: { to: 'screen', at: [1, 0], anchor: [1, 0], x: -28, y: Math.round(top) },
      padding: 2,
      children: [
        {
          width: 'grow',
          padding: [4, 11, 3, 11],
          ...header(came),
          // Folded, a finger's height with the frame's padding.
          ...(folded && { minHeight: 40, alignY: 'center' }),
          children: [{ text: { words: quest.name.toUpperCase(), size, colour: TONES.brassHi, tracking: 3 } }],
        },
        !folded && {
          width: 'grow',
          padding: [8, 11, 4, 11],
          // A step smaller on a phone, whose column at the right is narrow.
          children: [{ text: { words: quest.task, size: PHONE.on ? 1 : 2, colour: '#fbf8f0', balance: true } }],
        },
        !folded &&
          quest.steps.length > 0 && {
            width: 'grow',
            direction: 'column',
            gap: 4,
            padding: [4, 11, 11, 11],
            children: quest.steps.map((step, index) => stepNode(step, size, this.met.includes(index) ? flash : 0)),
          },
      ],
    };
  }
}

/** How long a new task slides in, and a step just met flashes, seconds; how long the tracker stays once up, and how
 *  long it takes to fade. */
const FRESH_S = 0.35;
const MET_S = 0.7;
const STAY_S = 10;
const FADE_S = 1;

/** A step's row: its box as the quest card's, ticked once met, its words, its keys and what is left of it; lit by
 *  `flash`, 1 to 0. */
function stepNode(step: Step, size: number, flash: number): Node {
  const box = size === 2 ? 16 : 11;
  const colour = flash > 0 ? '#fbf8f0' : step.done ? '#9a9079' : '#e2dccd';
  return {
    width: 'grow',
    gap: 6,
    alignY: 'center',
    minHeight: size === 2 ? 30 : 20,
    fill: flash > 0 ? `rgba(243,207,134,${(0.32 * flash).toFixed(3)})` : undefined,
    children: [
      // The quest card's box (quests/questCard.ts), ticked in brass once met.
      objectiveBox(step.done === true, box, TONES.brass),
      {
        direction: 'column',
        padding: [0, 2, 0, 0],
        children: [
          { text: { words: step.text, size, colour } },
          step.note !== undefined && !step.done && { text: { words: step.note, size: 1, colour: TONES.wordDim } },
        ],
      },
      ...(step.keys ?? []).map((key) => keycap(key, size)),
      leftOf(step) !== undefined && { width: 'grow' },
      leftOf(step) !== undefined && {
        text: { words: leftOf(step) ?? '', size: 2, colour: TONES.brassHi, wrap: false },
      },
    ],
  };
}

/** Over the menu, the page's own windows' height and above. */
const OVER_MENU_Z = 21;
/** How much of the menu's foot the step may take, centred: the foot's hints stand at its left, Close at its right. */
const FOOT_SHARE = 0.44;

/** The task over its next step (its keys and what is left of it beside), centred in the menu's foot `foot`, laid
 *  last frame: two short lines, so the longest lesson stays between the foot's hints and Close. */
function inFoot(quest: Quest, foot: Box, size: number): Node {
  const next = quest.steps.find((step) => !step.done);
  const left = next && leftOf(next);
  return {
    through: true,
    direction: 'column',
    alignX: 'center',
    gap: 3,
    maxWidth: Math.round(foot.width * FOOT_SHARE),
    float: {
      to: 'screen',
      anchor: [0.5, 0.5],
      x: foot.x + foot.width / 2,
      y: foot.y + foot.height / 2,
      z: OVER_MENU_Z,
    },
    children: [
      { text: { words: quest.task, size, colour: TONES.brassHi, wrap: false } },
      next && {
        gap: 6,
        alignY: 'center',
        children: [
          { text: { words: next.text, size, colour: '#fbf8f0', wrap: false } },
          ...(next.keys ?? []).map((key) => keycap(key, size)),
          left !== undefined && { text: { words: left, size, colour: TONES.brassHi, wrap: false } },
        ],
      },
    ],
  };
}
