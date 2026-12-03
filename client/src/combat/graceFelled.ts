// Grace Felled: when the player's own Grace runs out and they are Felled, "GRACE FELLED" strikes across the view under
// its middle, in pale gold capitals widely spaced between two long thin rules that end in brass points (the vitals'
// own frame), over a dark band fading at its ends. It strikes in from a little larger in 0.12 s, stands while the
// player is Felled and fades over 0.3 s once they stand again; the view's edges flash pale gold once as it strikes,
// and a screen reader hears "Grace felled". With motion reduced nothing strikes in or flashes: the words stand and
// fade. It is the player's own: another's fell never shows it. (The Grace bar's breaking is the vitals'; the crack and
// the low blow are the world's sounds'.)
import { motionReduced } from '../plus/kit.ts';
import { FILLS } from '../plus/tones.ts';
import type { FighterView } from '../rules/fighters.ts';
import { announce } from '../ui/announce.ts';
import type { Node } from '../ui/node.ts';
import { type Face, letterSpacing, widthOf } from '../ui/text.ts';
import { PHONE } from '../player/phone.ts';
import { edges, paintBox, type Pen, thinBarNode } from './barDraw.ts';
import { felled } from './vitals.ts';

/** The strike in (two steps, from a size larger) and the fade out (three steps), in seconds. */
export const STRIKE_S = 0.12;
export const FADE_S = 0.3;
/** The edge's flash: how long it lasts, in held steps, and its bands' width in CSS pixels. */
const EDGE_S = 0.45;
const EDGE_STEPS = 3;
const EDGE_BAND_PX = 6;
const EDGE_BANDS = [0.6, 0.3, 0.12] as const;
/** Where the band stands, as a share of the view's height down to its middle: under the view's middle, so the foe
 *  that felled the player stays in sight. */
const BAND_AT = 0.64;
/** The words' size in steps of the face's grid, a step larger as they strike in; how widely they are spaced; the
 *  rules' length, height and least length beside the words, and the band's height, in CSS pixels at the display's own
 *  size. */
const WORD_SIZE = 3;
const TRACKING = 6;
const WORDS = 'GRACE FELLED';
/** The gap either side of the words, CSS pixels at the display's own size, kept where the rules give way. */
const GAP = 18;
const RULE = { length: 150, height: 5, least: 40 } as const;
const BAND_TALL = 64;
/** The band's darkness at its middle, and how many held steps it fades in from each end over its outer third. */
const BAND_DARK = 0.62;
const BAND_STEPS = 10;

/** How Grace Felled shows now: how far (0 none to 1 whole), the words' size, and the edge flash's strength. */
export interface FelledShown {
  readonly opacity: number;
  readonly size: number;
  readonly edge: number;
}
const NONE: FelledShown = { opacity: 0, size: WORD_SIZE, edge: 0 };

/** Grace Felled, frame by frame. */
export class GraceFelled {
  /** Seconds since the player was Felled (Infinity while not), and since they stood again (Infinity until then). */
  private struck = Infinity;
  private ended = Infinity;

  /** Steps it on `seconds`, for the player's own fighter `own`. */
  update(own: FighterView | null, seconds: number): void {
    const now = felled(own);
    if (now && this.struck === Infinity) {
      [this.struck, this.ended] = [0, Infinity];
      announce('Grace felled');
      return;
    }
    if (now) this.struck += seconds;
    else if (this.struck < Infinity) [this.struck, this.ended] = [Infinity, 0];
    else this.ended += seconds;
  }

  /** Lets go of a fell under way: the player left the place, or foot, and comes back to a view that never saw it
   *  end. */
  forget(): void {
    [this.struck, this.ended] = [Infinity, Infinity];
  }

  /** How it shows now. */
  get shown(): FelledShown {
    const still = motionReduced();
    if (this.struck < Infinity) {
      const striking = !still && this.struck < STRIKE_S;
      const flash = still ? 0 : 1 - Math.floor((this.struck / EDGE_S) * EDGE_STEPS + 1e-9) / EDGE_STEPS;
      return { opacity: 1, size: striking ? WORD_SIZE + 1 : WORD_SIZE, edge: Math.max(0, flash) };
    }
    if (this.ended >= FADE_S) return NONE;
    return { opacity: 1 - Math.floor((this.ended / FADE_S) * 3 + 1e-9) / 3, size: WORD_SIZE, edge: 0 };
  }

  /** What it draws over a view `width` CSS pixels wide at `zoom`, its words measured in `face`: the band with its
   *  words, and the edge's flash; none while it shows nothing. */
  nodes(width: number, zoom: number, face: Face): Node[] {
    const { opacity, edge } = this.shown;
    if (opacity <= 0) return [];
    // A view too narrow for the words (a phone's, upright) strikes them in no larger, and stands them a step smaller.
    const fits = (step: number) => widthOf(face, WORDS, step * zoom, TRACKING) + 2 * GAP * zoom <= width;
    let size = this.shown.size;
    while (size > 1 && !fits(size)) size -= 1;
    // The rules stand only where each has some length beside the words: squeezed to nothing, their brass points
    // would stand alone at the band's ends.
    const ruled = (width - widthOf(face, WORDS, size * zoom, TRACKING)) / 2 - GAP * zoom >= RULE.least * zoom;
    // The rules give way to the words in a narrow view.
    const rule = (): Node => ({
      ...thinBarNode({
        name: 'felled-rule',
        label: '',
        length: RULE.length,
        height: RULE.height,
        zoom,
        fill: (pen: Pen) => paintBox(pen, pen.box, FILLS.grace),
      }),
      width: 'grow',
      maxWidth: RULE.length * zoom,
    });
    const band: Node = {
      id: 'grace-felled',
      label: 'Grace felled',
      width,
      height: BAND_TALL * zoom,
      opacity,
      direction: 'row',
      alignX: 'center',
      alignY: 'center',
      gap: GAP * zoom,
      // Inside a phone's safe area, as wide as it is (`width`); the edges' flash fills the screen.
      float: { to: 'safe', at: [0.5, BAND_AT], anchor: [0.5, 0.5], z: 1 },
      draw: (ui, box, scale, clip, fade) => darkBand({ ui, box, scale, clip, fade }),
      children: [
        ruled && rule(),
        {
          // On a phone, the space after its last letter matched before its first, so its letters stand in the middle.
          ...(PHONE.on && { padding: [0, 0, 0, letterSpacing(size * zoom, TRACKING)] as const }),
          text: {
            words: WORDS,
            size: size * zoom,
            colour: FILLS.grace,
            edge: 'halo',
            edgeColour: '#1a1408',
            tracking: TRACKING,
            wrap: false,
          },
        },
        ruled && rule(),
      ],
    };
    return edge > 0 ? [band, edgeFlash(edge)] : [band];
  }
}

/** The dark band behind the words: darkest in its middle third, fading in held steps to nothing at either end. */
function darkBand(pen: Pen): void {
  const { box } = pen;
  const third = box.width / 3;
  const step = third / BAND_STEPS;
  for (let index = 0; index < BAND_STEPS; index++) {
    const css = `rgba(6,5,3,${((BAND_DARK * (index + 1)) / (BAND_STEPS + 1)).toFixed(3)})`;
    paintBox(pen, { ...box, x: box.x + index * step, width: step }, css);
    paintBox(pen, { ...box, x: box.x + box.width - (index + 1) * step, width: step }, css);
  }
  paintBox(pen, { ...box, x: box.x + third, width: third }, `rgba(6,5,3,${BAND_DARK})`);
}

/** The view's edges flashing pale gold, at `strength` (1 as it strikes), its bands fainter inward. */
function edgeFlash(strength: number): Node {
  return {
    width: 'grow',
    height: 'grow',
    float: { to: 'screen', z: 1 },
    draw: (ui, box, scale, clip, fade) => {
      const step = EDGE_BAND_PX * scale;
      EDGE_BANDS.forEach((share, band) => {
        const inset = band * step;
        const inner = {
          x: box.x + inset,
          y: box.y + inset,
          width: box.width - 2 * inset,
          height: box.height - 2 * inset,
        };
        if (inner.width < 2 * step || inner.height < 2 * step) return;
        edges({ ui, box, scale, clip, fade: fade * strength * share }, inner, [FILLS.grace], EDGE_BAND_PX);
      });
    },
  };
}
