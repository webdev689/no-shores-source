// A rank-up's notice, after Destiny 2's level-up: a large pale emblem of our own in the middle of the view, its middle
// 38% down, "LEVEL UP" ("SHIP LEVEL UP") in wide-spaced capitals across it, the new level in a small framed box under
// it and one line in smaller spaced capitals naming what the level opens. The emblem grows in from a little larger as
// it fades in, a thin light sweeps across it once, the words follow, their spacing closing in; it holds and fades.
// Under reduced motion it only fades. One stands at a time, the rest waiting in turn; it takes no input.
import { motionReduced } from '../plus/kit.ts';
import { TONES } from '../plus/tones.ts';
import { announce } from '../ui/announce.ts';
import { cubicBezier } from '../ui/ease.ts';
import type { Node, Picture } from '../ui/node.ts';
import { colourOf } from '../ui/quads.ts';
import { type Face, WORDS_PX, letterSpacing, lineHeight, widthOf } from '../ui/text.ts';
import type { Rise } from './rankUps.ts';
import { ATLAS_SIZE } from '../ui/atlas.ts';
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
/** The emblem's middle, as a share of the view's height from its top: the emblem (a third of the height) and the words
 *  stand above the crosshair, the glow's faint edge alone reaching it. */
const MIDDLE = 0.3;
/** The emblem's pale gold, its glow, and how opaque it stands. */
const PALE = '#f6e4b4';
const GLOW = TONES.brassHi;
const EMBLEM_ALPHA = 0.34;
/** The title's spacing as it stands, in 22nds of its size; it comes in twice as wide. */
const TRACKING = 8;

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

/** Where a row of the words stands across the emblem, kept clear of its lines: its middle, half its height and half
 *  its width, as shares of the emblem's side from its middle. */
interface Clear {
  readonly middle: number;
  readonly half: number;
  readonly wide: number;
}

/** A chevron pointing up, its point at `top` and `wide` either side, `rise` to its arms' tops and `thick` deep, in
 *  hundredths of the emblem's side. */
function chevron(
  pen: OffscreenCanvasRenderingContext2D,
  unit: number,
  top: number,
  wide: number,
  rise: number,
  thick: number,
): void {
  pen.beginPath();
  pen.moveTo((50 - wide) * unit, (top + rise) * unit);
  pen.lineTo(50 * unit, top * unit);
  pen.lineTo((50 + wide) * unit, (top + rise) * unit);
  pen.lineTo((50 + wide) * unit, (top + rise + thick) * unit);
  pen.lineTo(50 * unit, (top + thick) * unit);
  pen.lineTo((50 - wide) * unit, (top + rise + thick) * unit);
  pen.closePath();
  pen.fill();
}

/** The character's emblem: a thin diamond, two rank chevrons pointing up in its upper half, over the words. */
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
  // Each inside the diamond's upper half: its arms' outer corners stand inside the diamond's sides.
  for (const top of [12, 23]) chevron(pen, unit, top, 14, 10, 6);
}

/** The ship's emblem: a ship's wheel of eight spokes, its handles past the rim, behind one chevron over the words. */
function wheel(pen: OffscreenCanvasRenderingContext2D, size: number): void {
  const [mid, unit] = [size / 2, size / 100];
  pen.save();
  pen.globalAlpha *= 0.55;
  pen.lineWidth = 3 * unit;
  for (const radius of [29, 24]) {
    pen.beginPath();
    pen.arc(mid, mid, radius * unit, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.lineCap = 'round';
  for (let spoke = 0; spoke < 8; spoke += 1) {
    const turn = (spoke * Math.PI) / 4;
    const [across, down] = [Math.cos(turn), Math.sin(turn)];
    const line = (from: number, to: number, width: number) => {
      pen.lineWidth = width * unit;
      pen.beginPath();
      pen.moveTo(mid + across * from * unit, mid + down * from * unit);
      pen.lineTo(mid + across * to * unit, mid + down * to * unit);
      pen.stroke();
    };
    line(7, 35, 2.4);
    // The handle, thicker past the rim, its round end and glow inside the emblem's square.
    line(36, 41, 5);
  }
  pen.beginPath();
  pen.arc(mid, mid, 7 * unit, 0, Math.PI * 2);
  pen.fill();
  pen.restore();
  chevron(pen, unit, 15, 17, 12, 8);
}

/** The emblem of `kind`, drawn once `size` CSS pixels a side and shown `shown` a side as it grows in: pale gold, the
 *  character's a third opaque, the ship's wheel a fifth behind its chevron's third, with a soft edge of glow; clear
 *  where the words' rows stand (`clear`), so none of its lines crosses a letter. */
function emblemNode(kind: Rise['kind'], drawn: number, shown: number, clear: readonly Clear[]): Node {
  return {
    width: shown,
    height: shown,
    picture: {
      pixel: { width: drawn, height: drawn },
      key: `rank emblem ${kind} ${clear.map((band) => [band.middle, band.half, band.wide].map((share) => share.toFixed(4)).join(',')).join(' ')}`,
      source: {
        draw: (pen, width) => {
          pen.globalAlpha = EMBLEM_ALPHA;
          [pen.fillStyle, pen.strokeStyle] = [PALE, PALE];
          [pen.shadowColor, pen.shadowBlur] = [GLOW, width / 32];
          (kind === 'ship' ? wheel : chevrons)(pen, width);
          // The words' rows cleared, their edges softened over a few pixels.
          [pen.globalAlpha, pen.shadowBlur, pen.globalCompositeOperation] = [1, 0, 'destination-out'];
          [pen.fillStyle, pen.filter] = ['#000', `blur(${Math.max(1, width / 160)}px)`];
          for (const { middle, half, wide } of clear)
            pen.fillRect((0.5 - wide) * width, (0.5 + middle - half) * width, 2 * wide * width, 2 * half * width);
        },
      },
    },
  };
}

/** The soft gold glow behind the emblem, brightest at its middle, quiet over a bright sky. */
const GLOWING: Picture = {
  key: 'rank glow',
  source: {
    draw: (pen, width, height) => {
      const light = pen.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width / 2);
      light.addColorStop(0, 'rgba(243,207,134,0.42)');
      light.addColorStop(0.55, 'rgba(243,207,134,0.16)');
      light.addColorStop(1, 'rgba(243,207,134,0)');
      pen.fillStyle = light;
      pen.fillRect(0, 0, width, height);
    },
  },
};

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

/** The hairline rule running out from one side of the title, `length` CSS pixels, brightest at the words and fading
 *  to nothing at its far end, drawn in short steps of fading gold. */
function ruleNode(length: number, outward: 'left' | 'right'): Node {
  return {
    width: length,
    height: 1,
    draw: (ui, box, scale, clip, fade) => {
      const steps = 24;
      for (let step = 0; step < steps; step += 1) {
        // Bright by the words, falling away toward the far end.
        const far = (step + 0.5) / steps;
        const alpha = 0.75 * (1 - far) ** 1.6 * fade;
        const from = outward === 'right' ? step / steps : 1 - (step + 1) / steps;
        // Whole device pixels, each piece meeting the next, so no seam shows brighter.
        const [left, right] = [
          Math.round(box.x + from * box.width),
          Math.round(box.x + (from + 1 / steps) * box.width),
        ];
        const piece = { x: left, y: Math.round(box.y), width: right - left, height: Math.max(1, Math.round(scale)) };
        const [red, green, blue] = colourOf(TONES.brassHi);
        ui.quads.add(piece, [red, green, blue, alpha], clip);
      }
    },
  };
}

/** The least room left either side of the words, CSS pixels. */
const EDGE = 16;

/** `words` at `size` and `tracking`, or smaller and closer where they would not fit `room`: their size and spacing. */
function fitted(face: Face, words: string, size: number, tracking: number, room: number): [number, number] {
  let [steps, spacing] = [size, tracking];
  while (widthOf(face, words, steps, spacing) > room && (spacing > 1 || steps > 1))
    if (spacing > 1) spacing -= 1;
    else [steps, spacing] = [steps - 1, tracking];
  return [steps, spacing];
}

/** The notice standing over a view `view` CSS pixels, `age` seconds in. */
export function rankNoticeNode(
  standing: RankStanding,
  view: { readonly width: number; readonly height: number },
  face: Face,
  scale = 1,
): Node {
  const { notice, age } = standing;
  // Its pictures drawn once, at the screen's own pixels and no larger than the atlas holds.
  const drawnAt = (side: number) => Math.min(ATLAS_SIZE - 1, Math.round(side * scale));
  const still = motionReduced();
  const tall = view.height >= 900;
  const size = Math.round(Math.min(view.height * 0.34, view.width * 0.6));
  const came = eased(age / IN_S);
  const words = eased((age - WORDS_AFTER_S) / IN_S);
  const going = Math.min(1, Math.max(0, (NOTICE_S - age) / FADE_S));
  // Grown by whole steps of 4 pixels as it comes, its picture drawn once and shown in the larger box.
  const grown = still ? size : size + 4 * Math.round((size * (GROWN - 1) * (1 - came)) / 4);
  const swept = (age - IN_S) / SWEEP_S;
  const sweepWide = Math.round(size * 0.16);
  // Each row as large and as widely spaced as the view holds with 16 pixels each side.
  const room = view.width - 2 * EDGE;
  // The title fits as it comes in, twice as widely spaced as it stands.
  const [titleSize, titleFrom] = fitted(face, titleOf(notice.kind), tall ? 3 : 2, 2 * TRACKING, room);
  const titleTo = Math.max(1, Math.floor(titleFrom / 2));
  const [lineSize, lineSpacing] = fitted(face, notice.line, tall ? 2 : 1, 5, room);
  const levelSize = tall ? 2 : 1;
  // The title's spacing closes in by whole pixels, so its line is laid a few times, not every frame.
  const pixels = (tracking: number) => letterSpacing(titleSize, tracking);
  const closing = Math.round(pixels(titleTo) + (pixels(titleFrom) - pixels(titleTo)) * (still ? 0 : 1 - words));
  const tracking = (closing * 22) / (WORDS_PX * titleSize);
  const gap = tall ? 14 : 10;
  const boxPadding = tall ? [6, 16] : [4, 12];
  // Each row's height, so the emblem is cleared where each stands: the title's middle on the emblem's.
  const [titleTall, boxTall, lineTall] = [
    lineHeight(titleSize),
    lineHeight(levelSize) + 2 * (boxPadding[0] ?? 0) + 2,
    lineHeight(lineSize),
  ];
  const boxMiddle = titleTall / 2 + gap + boxTall / 2;
  const lineMiddle = boxMiddle + boxTall / 2 + gap + lineTall / 2;
  const level = String(notice.level);
  // The title's row, its rule running out both sides, is cleared across the emblem; the level and the line as wide
  // as they stand, a little round them.
  const clear: Clear[] = [
    { middle: 0, half: titleTall / 2 + 4, wide: size },
    {
      middle: boxMiddle,
      half: boxTall / 2 + 3,
      wide: widthOf(face, level, levelSize, 2) / 2 + (boxPadding[1] ?? 0) + 5,
    },
    { middle: lineMiddle, half: lineTall / 2 + 3, wide: widthOf(face, notice.line, lineSize, lineSpacing) / 2 + 6 },
  ].map((band) => ({ middle: band.middle / size, half: band.half / size, wide: band.wide / size }));
  // The rule runs out from both sides of the title, drawn outward as the words come, short of the view's edges.
  const ruleGap = tall ? 18 : 12;
  const ruleRoom = Math.max(
    0,
    Math.floor((room - widthOf(face, titleOf(notice.kind), titleSize, tracking)) / 2) - ruleGap - 1,
  );
  const rule = Math.floor(Math.min(size * 0.85, ruleRoom) * (still ? 1 : words));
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
  const shown = (still ? Math.min(1, age / IN_S) : came) * going;
  const centred = { to: 'screen', anchor: [0.5, 0.5], at: [0.5, MIDDLE] } as const;
  return {
    width: view.width,
    height: view.height,
    through: true,
    float: { to: 'screen' },
    label: `${titleOf(notice.kind)}. Level ${notice.level}. ${notice.line}.`,
    children: [
      {
        id: 'rank-glow',
        width: Math.round(grown * 1.5),
        height: Math.round(grown * 1.5),
        // Drawn once at its full size, and shown larger as the emblem grows in.
        picture: { ...GLOWING, pixel: { width: drawnAt(size * 1.5), height: drawnAt(size * 1.5) } },
        opacity: shown,
        float: centred,
      },
      {
        ...emblemNode(notice.kind, drawnAt(size), grown, clear),
        id: 'rank-emblem',
        clip: true,
        opacity: shown,
        float: centred,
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
        gap,
        opacity: (still ? Math.min(1, Math.max(0, (age - WORDS_AFTER_S) / IN_S)) : words) * going,
        // "LEVEL UP" across the emblem's middle, the level and the line under it.
        float: { to: 'screen', anchor: [0.5, 0], at: [0.5, MIDDLE], y: -Math.round(titleTall / 2) },
        children: [
          {
            height: titleTall,
            alignY: 'center',
            gap: ruleGap,
            children: [
              ruleNode(rule, 'left'),
              text(titleOf(notice.kind), titleSize, TONES.word, tracking),
              ruleNode(rule, 'right'),
            ],
          },
          {
            padding: boxPadding as [number, number],
            fill: 'rgba(8,9,12,0.55)',
            outline: { width: 1, colour: TONES.brassHi },
            children: [text(level, levelSize, TONES.brassHi, 2)],
          },
          {
            height: lineTall,
            alignY: 'center',
            children: [text(notice.line, lineSize, TONES.wordDim, lineSpacing)],
          },
        ],
      },
    ],
  };
}
