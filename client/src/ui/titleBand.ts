// A worn title as Destiny 2 shows one, everywhere it stands (the menu's banner, character select, the roster, Inspect,
// the plates over players): the title's name in pale capitals, spaced wide, on a band of its seal's ground between two
// lines of its accent, the band's ends fading out in three dithered steps; at character select, laid across the figure
// wider than its words. Laid afresh it wipes in from the left. And a seal as Destiny's Triumphs draw one: a shield
// (`sealShield.ts`). None worn shows nothing.
import { motionReduced } from '../plus/kit.ts';
import { rgb } from '../plus/emblemGround.ts';
import { SHIELD, bandColours, bandEndPixels, glintFrame, shieldPixels } from '../plus/sealShield.ts';
import { type Title, titleInk, titleOf } from '../plus/titles.ts';
import type { Node } from './node.ts';
import type { Interface } from './ui.ts';

/** The band's height and the width of each end, a size; how long its wipe takes, in seconds. */
const BAND_HEIGHT = [0, 16, 26] as const;
const END_CELLS = 8;
export const WIPE_S = 0.15;
/** A letter's width with the band's tracking, a size, as the band's wipe and a plate's width reckon it. */
export const BAND_LETTER_PX = 8;

/** The band's height at `size`. */
export const bandHeight = (size: number): number => BAND_HEIGHT[size === 2 ? 2 : 1];

/** About how wide a title's band stands at `size`: its words and its padding and two ends. */
export function bandWidth(which: number | string | null | undefined, size = 1): number {
  const title = titleOf(which);
  return title ? (title.title.length * BAND_LETTER_PX + 12 + END_CELLS * 2) * size : 0;
}

/** The title worn, by its number (the gear's) or id (the accounts' and the plates'), as its band `size` big; none for
 *  none, or for one the catalogue no longer holds. `across` lays it that wide (character select's, across the figure);
 *  with an `id` and the interface it wipes in as it is first laid. */
export function titleBand(
  which: number | string | null | undefined,
  size = 1,
  more: { readonly across?: number; readonly id?: string; readonly ui?: Interface } = {},
): Node | null {
  const title = titleOf(which);
  if (!title) return null;
  const height = bandHeight(size);
  const { fill, line } = bandColours(title.art.ground[0] ?? '#000000', title.art.accent, titleInk(title));
  const end = (right: boolean): Node => ({
    width: END_CELLS * size,
    height,
    picture: {
      key: `title band end ${title.id} ${size} ${right}`,
      source: {
        pixels: () => new Uint8Array(bandEndPixels(rgb(fill), rgb(line), END_CELLS, height / size, right).buffer),
      },
      pixel: { width: END_CELLS, height: height / size },
    },
  });
  const rule = (foot: boolean): Node => ({
    width: 'grow',
    height: size,
    fill: line,
    float: { to: 'parent', anchor: [0, foot ? 1 : 0], at: [0, foot ? 1 : 0], clipped: true },
  });
  const band: Node = {
    ...(more.id && { id: more.id }),
    height,
    alignY: 'center',
    children: [
      end(false),
      {
        width: more.across ? Math.max(0, more.across - END_CELLS * 2 * size) : 'fit',
        height,
        fill,
        alignX: 'center',
        alignY: 'center',
        padding: [0, 6 * size],
        children: [
          rule(false),
          {
            text: {
              words: title.title.toUpperCase(),
              size,
              colour: '#f2efe6',
              wrap: false,
              tracking: 3,
              edge: 'shadow',
              edgeColour: '#000',
            },
          },
          rule(true),
        ],
      },
      end(true),
    ],
  };
  const age = more.id && more.ui ? more.ui.age(more.id) : WIPE_S;
  if (age >= WIPE_S || motionReduced()) return band;
  const whole = more.across ?? bandWidth(which, size);
  return { clip: true, maxWidth: Math.ceil((whole * age) / WIPE_S), height, children: [band] };
}

/** A seal's shield, `scale` screen pixels a cell: gold on its ground once earned, gunmetal on grey before; an earned
 *  one glints now and then. */
export function sealNode(title: Title, earned: boolean, scale: number): Node {
  const glint = earned ? glintFrame(performance.now() / 1000, motionReduced()) : 0;
  return {
    width: SHIELD.width * scale,
    height: SHIELD.height * scale,
    picture: {
      key: `seal shield ${title.id} ${earned} ${glint}`,
      source: { pixels: () => new Uint8Array(shieldPixels(title.art.ground, title.art.icon, earned, glint).buffer) },
      pixel: { width: SHIELD.width, height: SHIELD.height },
    },
  };
}
