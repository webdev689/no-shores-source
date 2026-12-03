// The passages' own marks, drawn by the game in their panels and the way's overlay: a zone's seal (the map's glyph
// for its kind, as the land map paints it), the dive's depth as a track of its twenty depths with a lamp at every
// fifth, lit or cold, and the depth stood at ringed on it; a rule fading out toward its ends in held steps; and the pen
// they draw with, quads at CSS points turned as they need.
import { GLYPH_HALF, type LandGlyph, paintGlyph } from '../../heldmap/landGlyphs.ts';
import type { Painter } from '../../heldmap/mapLetters.ts';
import type { Node } from '../../ui/node.ts';
import { type Box, type Colour, colourOf } from '../../ui/quads.ts';
import type { UiRenderer } from '../../ui/uiRenderer.ts';
import { INK } from '../gearNodes.ts';

/** A point on the view, or in a node, CSS pixels. */
export type Spot = readonly [number, number];

/** The dive's depths, and how often a lamp stands among them (crates/gear `dive`). */
export const DEPTHS = 20;
export const LAMP_EVERY = 5;

/** Draws in a node's device box: its quads at CSS points in the node, faded by the node's fade. */
export class Pen {
  private readonly ui: UiRenderer;
  private readonly box: Box;
  private readonly scale: number;
  private readonly clip: Box;
  private readonly fade: number;

  constructor(ui: UiRenderer, box: Box, scale: number, clip: Box, fade: number) {
    [this.ui, this.box, this.scale, this.clip, this.fade] = [ui, box, scale, clip, fade];
  }

  /** A rectangle `width` by `height` CSS pixels about `centre`, turned `turn` radians clockwise. */
  quad(centre: Spot, width: number, height: number, css: string, turn = 0, alpha = 1): void {
    const [red, green, blue, own]: Colour = colourOf(css);
    const [x, y] = [this.box.x + centre[0] * this.scale, this.box.y + centre[1] * this.scale];
    const [wide, tall] = [width * this.scale, height * this.scale];
    const box = { x: x - wide / 2, y: y - tall / 2, width: wide, height: tall };
    this.ui.quads.add(box, [red, green, blue, own * alpha * this.fade], this.clip, undefined, turn);
  }

  /** A stroke `thick` CSS pixels wide from `from` to `to`, its ends squared off half its width past them. */
  line(from: Spot, to: Spot, thick: number, css: string, alpha = 1): void {
    const [east, south] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.hypot(east, south);
    if (length < 0.25) return;
    const middle: Spot = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    this.quad(middle, length + thick, thick, css, Math.atan2(south, east), alpha);
  }

  /** A diamond `side` CSS pixels across its points, filled. */
  diamond(centre: Spot, side: number, css: string, alpha = 1): void {
    this.quad(centre, side / Math.SQRT2, side / Math.SQRT2, css, Math.PI / 4, alpha);
  }

  /** A diamond's outline `side` across its points, its stroke `thick` wide. */
  ringed(centre: Spot, side: number, thick: number, css: string, alpha = 1): void {
    const half = side / 2;
    const corners: Spot[] = [
      [centre[0], centre[1] - half],
      [centre[0] + half, centre[1]],
      [centre[0], centre[1] + half],
      [centre[0] - half, centre[1]],
    ];
    corners.forEach((corner, index) => this.line(corner, corners[(index + 1) % 4] ?? corner, thick, css, alpha));
  }
}

/** A zone's seal `side` CSS pixels square: the land map's glyph for its kind, painted smooth. */
export function sealNode(glyph: LandGlyph, side: number): Node {
  return {
    width: side,
    height: side,
    picture: {
      key: `passage seal ${glyph}`,
      source: {
        draw: (context, width, height) => {
          const scale = Math.min(width, height) / (2 * GLYPH_HALF + 2);
          context.translate(width / 2, height / 2);
          context.scale(scale, scale);
          paintGlyph(context as unknown as Painter, glyph);
        },
      },
    },
  };
}

/** A rule `width` wide, fading out toward its ends in held steps, in `colour`. */
export function ruleNode(width: number | 'grow', colour: string = INK.brass): Node {
  const steps = [0.15, 0.35, 0.6, 1, 1, 0.6, 0.35, 0.15];
  return {
    width,
    height: 1,
    direction: 'row',
    children: steps.map((alpha) => ({ width: 'grow', height: 1, fill: colour, opacity: alpha })),
  };
}

const TRACK_INKS = {
  rail: 'rgba(163,152,128,0.38)',
  shade: 'rgba(5,6,8,0.7)',
  tick: 'rgba(163,152,128,0.55)',
  come: INK.brass,
  cold: '#6f6a5e',
  lit: INK.brassLit,
  here: '#fff4d8',
  glow: 'rgba(243,207,134,0.28)',
} as const;

/** The dive's depth as a track `width` wide (or as wide as its row): a tick for each depth, the way down to `depth`
 *  in brass, a diamond for each lamp (filled and lit where `lit` holds its number, else ringed and cold) and `depth`
 *  ringed bright. */
export function depthTrack(depth: number, lit: readonly number[], width: number | 'grow' = 'grow'): Node {
  const height = 16;
  const ends = 8;
  const middle = height / 2;
  return {
    width,
    height,
    label: `Depth ${depth} of ${DEPTHS}`,
    draw: (ui, box, scale, clip, fade) => {
      const pen = new Pen(ui, box, scale, clip, fade);
      const wide = box.width / scale;
      const along = (deep: number) =>
        ends + ((Math.min(Math.max(deep, 1), DEPTHS) - 1) / (DEPTHS - 1)) * (wide - 2 * ends);
      pen.line([along(1), middle], [along(DEPTHS), middle], 1, TRACK_INKS.rail);
      pen.line([along(1), middle], [along(depth), middle], 2, TRACK_INKS.come);
      for (let deep = 1; deep <= DEPTHS; deep += 1)
        if (deep % LAMP_EVERY !== 0) pen.quad([along(deep), middle], 1, deep <= depth ? 5 : 3, TRACK_INKS.tick);
      for (let lamp = 1; lamp * LAMP_EVERY <= DEPTHS; lamp += 1) {
        const spot: Spot = [along(lamp * LAMP_EVERY), middle];
        pen.diamond(spot, 11, TRACK_INKS.shade);
        if (lit.includes(lamp)) pen.diamond(spot, 8, TRACK_INKS.lit);
        else pen.ringed(spot, 8, 1.5, TRACK_INKS.cold);
      }
      const here: Spot = [along(depth), middle];
      pen.diamond(here, 16, TRACK_INKS.glow);
      pen.ringed(here, 12, 1.5, TRACK_INKS.here);
      pen.diamond(here, 5, TRACK_INKS.here);
    },
  };
}
