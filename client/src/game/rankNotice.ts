// A rank-up's notice, after Destiny 2's level-up: a large pale emblem of our own in the middle of the view, its middle
// 38% down, "LEVEL UP" ("SHIP LEVEL UP") in wide-spaced capitals across it, the new level in a small framed box under
// it and one line in smaller spaced capitals naming what the level opens. The emblem grows in from a little larger as
// it fades in, a thin light sweeps across it once, the words follow, their spacing closing in; it holds and fades.
// Under reduced motion it only fades. One stands at a time, the rest waiting in turn; it takes no input.
import { motionReduced } from '../plus/kit.ts';
import { TONES } from '../plus/tones.ts';
import { announce } from '../ui/announce.ts';
import { cubicBezier } from '../ui/ease.ts';
import type { Node } from '../ui/node.ts';
import type { Rise } from './rankUps.ts';
import { type Cue, play } from './uiSounds.ts';

/** The emblem's arrival, the words' delay after it, how long it holds, and its fading, seconds. */
const IN_S = 0.35;
const WORDS_AFTER_S = 0.2;
const HOLD_S = 3;
const FADE_S = 0.7;
/** The whole notice, from its first frame to its last. */
export const NOTICE_S = IN_S + WORDS_AFTER_S + HOLD_S + FADE_S;
/** How much larger the emblem comes in, and the light's sweep across it, seconds after it has come. */
const GROWN = 1.12;
const SWEEP_S = 0.8;
/** The emblem's middle, as a share of the view's height from its top. */
const MIDDLE = 0.38;
/** The emblem's pale gold, its glow, and how opaque it stands. */
const PALE = '#f6e4b4';
const GLOW = TONES.brassHi;
const EMBLEM_ALPHA = 0.34;
/** The words' spacing as they come and as they stand, in 22nds of their size. */
const TRACKING = { from: 16, to: 8 } as const;

/** A notice as it shows: whose, the level risen to, and its last line. */
export interface RankShown {
  readonly kind: Rise['kind'];
  readonly level: number;
  readonly line: string;
}

/** The notice standing and how long it has shown, seconds. */
export interface RankStanding {
  readonly notice: RankShown;
  readonly age: number;
}

const CUES: Readonly<Record<Rise['kind'], Cue>> = { character: 'rankUp', ship: 'shipRankUp' };
const titleOf = (kind: Rise['kind']): string => (kind === 'ship' ? 'SHIP LEVEL UP' : 'LEVEL UP');

/** The rises waiting and the notice standing, on the seconds the caller steps. */
export class RankNotices {
  private readonly waiting: Rise[] = [];
  private standing: { notice: RankShown; age: number } | null = null;
  private readonly lineOf: (rise: Rise) => string;
  private readonly sound: (cue: Cue) => void;
  private readonly say: (words: string) => void;

  /** `lineOf` words a rise's last line as it comes to show; `sound` and `say` play its cue and read it out then. */
  constructor(
    lineOf: (rise: Rise) => string,
    sound: (cue: Cue) => void = play,
    say: (words: string) => void = announce,
  ) {
    [this.lineOf, this.sound, this.say] = [lineOf, sound, say];
  }

  /** Hears `rises`, each after those waiting; one of a kind already waiting joins it, so levels gained before it
   *  shows show once, at the last. */
  hear(rises: readonly Rise[]): void {
    for (const rise of rises) {
      const index = this.waiting.findIndex((each) => each.kind === rise.kind);
      const was = this.waiting[index];
      if (was) this.waiting[index] = { ...was, from: Math.min(was.from, rise.from), to: Math.max(was.to, rise.to) };
      else this.waiting.push(rise);
    }
  }

  /** The notice standing `seconds` after the last frame; none while `held` (a window over the play view), its clock
   *  stopped until it shows again. One coming to show plays its cue and is read out. */
  frame(seconds: number, held: boolean): RankStanding | null {
    if (held) return null;
    if (this.standing) this.standing.age += seconds;
    if (this.standing && this.standing.age >= NOTICE_S) this.standing = null;
    if (!this.standing) {
      const next = this.waiting.shift();
      if (!next) return null;
      const notice = { kind: next.kind, level: next.to, line: this.lineOf(next) };
      this.standing = { notice, age: 0 };
      this.sound(CUES[next.kind]);
      this.say(`${titleOf(next.kind)}. Level ${next.to}. ${notice.line}.`);
    }
    return { ...this.standing };
  }
}

const eased = (share: number): number => cubicBezier(0.2, 0.8, 0.3, 1, Math.min(1, Math.max(0, share)));

/** The character's emblem: two rank chevrons pointing up inside a thin diamond. */
function chevrons(pen: OffscreenCanvasRenderingContext2D, size: number): void {
  const [mid, unit] = [size / 2, size / 100];
  pen.lineWidth = 1.6 * unit;
  pen.beginPath();
  pen.moveTo(mid, 6 * unit);
  pen.lineTo(94 * unit, mid);
  pen.lineTo(mid, 94 * unit);
  pen.lineTo(6 * unit, mid);
  pen.closePath();
  pen.stroke();
  for (const top of [30, 50]) {
    pen.beginPath();
    pen.moveTo(24 * unit, (top + 22) * unit);
    pen.lineTo(mid, top * unit);
    pen.lineTo(76 * unit, (top + 22) * unit);
    pen.lineTo(76 * unit, (top + 31) * unit);
    pen.lineTo(mid, (top + 9) * unit);
    pen.lineTo(24 * unit, (top + 31) * unit);
    pen.closePath();
    pen.fill();
  }
}

/** The ship's emblem: a ship's wheel of eight spokes, its handles past the rim, behind one chevron. */
function wheel(pen: OffscreenCanvasRenderingContext2D, size: number): void {
  const [mid, unit] = [size / 2, size / 100];
  pen.save();
  pen.globalAlpha *= 0.5;
  pen.lineWidth = 3.2 * unit;
  for (const radius of [30, 25]) {
    pen.beginPath();
    pen.arc(mid, mid, radius * unit, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.lineCap = 'round';
  for (let spoke = 0; spoke < 8; spoke += 1) {
    const turn = (spoke * Math.PI) / 4;
    const [across, down] = [Math.cos(turn), Math.sin(turn)];
    pen.lineWidth = 2.6 * unit;
    pen.beginPath();
    pen.moveTo(mid + across * 8 * unit, mid + down * 8 * unit);
    pen.lineTo(mid + across * 36 * unit, mid + down * 36 * unit);
    pen.stroke();
    // The handle, thicker past the rim.
    pen.lineWidth = 5.4 * unit;
    pen.beginPath();
    pen.moveTo(mid + across * 37 * unit, mid + down * 37 * unit);
    pen.lineTo(mid + across * 45 * unit, mid + down * 45 * unit);
    pen.stroke();
  }
  pen.beginPath();
  pen.arc(mid, mid, 8 * unit, 0, Math.PI * 2);
  pen.fill();
  pen.restore();
  pen.beginPath();
  pen.moveTo(20 * unit, 66 * unit);
  pen.lineTo(mid, 30 * unit);
  pen.lineTo(80 * unit, 66 * unit);
  pen.lineTo(80 * unit, 78 * unit);
  pen.lineTo(mid, 42 * unit);
  pen.lineTo(20 * unit, 78 * unit);
  pen.closePath();
  pen.fill();
}

/** The emblem of `kind`, `size` CSS pixels a side: pale gold, a third opaque, with a soft glow. */
function emblemNode(kind: Rise['kind'], size: number): Node {
  return {
    width: size,
    height: size,
    picture: {
      key: `rank emblem ${kind}`,
      source: {
        draw: (pen, width) => {
          pen.globalAlpha = EMBLEM_ALPHA;
          [pen.fillStyle, pen.strokeStyle] = [PALE, PALE];
          [pen.shadowColor, pen.shadowBlur] = [GLOW, width / 30];
          (kind === 'ship' ? wheel : chevrons)(pen, width);
        },
      },
    },
  };
}

/** The light that sweeps across the emblem once: a thin pale band, soft at both sides. */
const SWEEP: Node['picture'] = {
  key: 'rank sweep',
  source: {
    draw: (pen, width, height) => {
      const band = pen.createLinearGradient(0, 0, width, 0);
      band.addColorStop(0, 'rgba(255,246,220,0)');
      band.addColorStop(0.5, 'rgba(255,246,220,0.55)');
      band.addColorStop(1, 'rgba(255,246,220,0)');
      pen.fillStyle = band;
      pen.fillRect(0, 0, width, height);
    },
  },
};

/** The notice standing over a view `view` CSS pixels, `age` seconds in. */
export function rankNoticeNode(
  standing: RankStanding,
  view: { readonly width: number; readonly height: number },
): Node {
  const { notice, age } = standing;
  const still = motionReduced();
  const tall = view.height >= 900;
  const size = Math.round(Math.min(view.height * 0.34, view.width * 0.6));
  const came = eased(age / IN_S);
  const words = eased((age - WORDS_AFTER_S) / IN_S);
  const going = Math.min(1, Math.max(0, (NOTICE_S - age) / FADE_S));
  // Grown by whole steps of 4 pixels, so its picture is drawn a few times as it comes, not every frame.
  const grown = still ? size : size + 4 * Math.round((size * (GROWN - 1) * (1 - came)) / 4);
  const swept = (age - IN_S) / SWEEP_S;
  const sweepWide = Math.round(size * 0.16);
  const tracking = still ? TRACKING.to : TRACKING.to + (TRACKING.from - TRACKING.to) * (1 - words);
  const text = (said: string, steps: number, colour: string, spacing: number): Node => ({
    text: {
      words: said,
      size: steps,
      colour,
      edge: 'halo',
      edgeColour: 'rgba(5,6,8,0.85)',
      edgeWidth: 2,
      tracking: spacing,
      wrap: false,
    },
  });
  return {
    width: view.width,
    height: view.height,
    through: true,
    float: { to: 'screen' },
    label: `${titleOf(notice.kind)}. Level ${notice.level}. ${notice.line}.`,
    children: [
      {
        ...emblemNode(notice.kind, grown),
        id: 'rank-emblem',
        clip: true,
        opacity: (still ? Math.min(1, age / IN_S) : came) * going,
        float: { to: 'screen', anchor: [0.5, 0.5], at: [0.5, MIDDLE] },
        children: [
          !still &&
            swept > 0 &&
            swept < 1 && {
              width: sweepWide,
              height: 'grow',
              picture: SWEEP,
              float: { to: 'parent', x: Math.round(-sweepWide + (grown + sweepWide) * swept) },
            },
        ],
      },
      {
        id: 'rank-words',
        direction: 'column',
        alignX: 'center',
        gap: tall ? 14 : 10,
        opacity: (still ? Math.min(1, Math.max(0, (age - WORDS_AFTER_S) / IN_S)) : words) * going,
        // "LEVEL UP" across the emblem's middle, the level and the line under it.
        float: { to: 'screen', anchor: [0.5, 0], at: [0.5, MIDDLE], y: -Math.round((tall ? 3 : 2) * 11 * 0.6) },
        children: [
          text(titleOf(notice.kind), tall ? 3 : 2, TONES.word, tracking),
          {
            padding: tall ? [6, 16] : [4, 12],
            fill: 'rgba(8,9,12,0.55)',
            outline: { width: 1, colour: TONES.brassHi },
            children: [text(String(notice.level), tall ? 2 : 1, TONES.brassHi, 2)],
          },
          text(notice.line, tall ? 2 : 1, TONES.wordDim, 5),
        ],
      },
    ],
  };
}
