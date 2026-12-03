// The menu's shared parts as the game draws them (`ui/`): its palette, a surface's bevel in any four colours, words at
// the face's steps, keycaps and a line of what the keys do, a picture fitted as Enhanced Plus fits its icons, the
// pixel glyphs, and a tile: Enhanced Plus's dark well, its bevel in its rarity's tones and its glow sunk inside, with
// what it shows of the item beyond its picture (its element in the corner, its growth's gauge, its gilded frame).

import { edged } from '../combat/barDraw.ts';
import type { GearItem } from '../network/gearMessages.ts';
import { ELEMENTS, RARITIES, fullyUpgraded, upgraded } from '../player/gear.ts';
import { diagonalFit, drawnBounds, fitIcon, shrunkCanvas } from '../player/iconFit.ts';
import type { Picture as Pixels } from '../player/picture.ts';
import { type BindId, CONTROLS } from '../player/binds.ts';
import { BINDS } from '../player/input.ts';
import { PHONE } from '../player/phone.ts';
import type { Child, Node, Text } from '../ui/node.ts';
import { colourOf } from '../ui/quads.ts';
import { elementSvg } from '../player/elementGlyphs.ts';
import {
  BAND_CELLS,
  type Emblem,
  FINE_CELLS,
  SIGN_CELLS,
  type Shape,
  emblemFrame,
  emblemPixels,
  plateEnd,
} from '../plus/emblemArt.ts';
import { motionReduced } from '../plus/kit.ts';
import type { Glyph } from './gearCards.ts';
import { keyName, touchWord } from './controls.ts';
import { fineGlyph, glyphSvg, growthSvg, nodeGlyphSvg } from './gearGlyphs.ts';

/** What a press or a key does, as a line of keycaps shows it: the key, then its words. */
export type Hint = readonly [key: string, words: string];

/** The menu's own tones, over the kit's. */
export const INK = {
  word: '#efe8d6',
  faint: '#a89f88',
  brass: '#c08a3e',
  brassLit: '#f3cf86',
  ground: '#0e1013',
  well: '#101216',
  wellLit: '#171a20',
  stoneHi: '#6d6252',
  stoneLo: '#231e18',
  outline: '#050608',
  gain: '#74d9a0',
  loss: '#e8968a',
  answer: '#f0b545',
  key: '#16181d',
} as const;

/** How the menu stands on this screen: the step its names take (two where it is wide), the step its labels take
 *  (two where it is wide and tall), whether it is short, its card's width, and the screen's device pixels a CSS
 *  pixel, which pictures are fitted to. */
export interface Sizes {
  readonly name: number;
  readonly label: number;
  readonly short: boolean;
  /** A phone's narrow view (`PHONE_VIEW`'s width): the menu's foot wraps each hint's words. */
  readonly narrow?: boolean;
  readonly card: number;
  readonly ratio: number;
}

/** The menu's sizes on a view `width` by `height` CSS pixels: larger words on a wide view, a step taller on a wide
 *  and tall one, and the slots a step less on a short one. */
export function sizesOf(width: number, height: number, ratio: number): Sizes {
  const wide = (width >= 1500 && width < 2400) || (width >= 2400 && height < 1300);
  const tall = wide && height >= 900;
  return {
    name: wide ? 2 : 1,
    label: tall ? 2 : 1,
    short: height <= 800 || (width >= 2400 && height >= 1300),
    narrow: width < 600,
    card: tall ? 440 : 300,
    ratio,
  };
}

/** `rgb` ("r,g,b") at `alpha`, as CSS writes it. */
export const rgba = (rgb: string, alpha: number): string => `rgba(${rgb},${alpha})`;

/** `rgb` at `alpha` laid over the opaque `base`, as one colour. */
export function over(rgb: string, alpha: number, base: string): string {
  const [red = 0, green = 0, blue = 0] = rgb.split(',').map(Number);
  const [baseRed, baseGreen, baseBlue] = colourOf(base);
  const mixed = [red, green, blue].map((channel, place) => {
    const under = ([baseRed, baseGreen, baseBlue][place] ?? 0) * 255;
    return Math.round(channel * alpha + under * (1 - alpha));
  });
  return `rgb(${mixed.join(',')})`;
}

/** The four edges of a frame in a rarity, lit top and left; the kit's plain stone without one. */
export function rarityEdges(rarity: number | null): [string, string, string, string] {
  const found = rarity === null ? undefined : RARITIES[rarity];
  const [lit, shade] = found ? [found.lit, found.shade] : [INK.stoneHi, INK.stoneLo];
  return [lit, shade, shade, lit];
}

/** A rarity's channels ("r,g,b") for its glow; the stone's without one. */
export const rarityRgb = (rarity: number | null): string =>
  (rarity === null ? undefined : RARITIES[rarity])?.rgb ?? '120,110,90';

/** Words at `size` steps of the face, in `colour`, on one line unless `wrap`. */
export function words(said: string, size = 1, colour?: string, more: Partial<Text> = {}): Node {
  return { text: { words: said, size, wrap: false, ...(colour && { colour }), ...more } };
}

/** A label: in capitals, faint. */
export const label = (said: string, size = 1, colour: string = INK.faint): Node =>
  words(said.toUpperCase(), size, colour);

/** A picture from SVG markup, `size` pixels a side. */
export function svgNode(key: string, svg: string, size: number, height = size): Node {
  return { width: size, height, picture: { key, source: { svg } } };
}

/** A glyph of the menu's, `size` pixels a side: unless said, a gear glyph's 12 cells at three times, a baked one's 18
 *  and a Vestige's 18 at twice, and a ship glyph's 24 at twice, whole pixels each way. */
export function glyphNode(
  glyph: Exclude<Glyph, 'item'>,
  size = fineGlyph(glyph) ? 48 : 36,
  rarity = 0,
  tint = 0,
): Node {
  return svgNode(`glyph ${glyph} ${rarity} ${tint} ${size}`, glyphSvg(glyph, rarity, tint, size), size);
}

/** An element's glyph; nothing for none. */
export function elementNode(element: number, size: number): Node | null {
  return ELEMENTS[element] ? svgNode(`element ${element}`, elementSvg(element), size) : null;
}

/** A node's kind's glyph in `colour`. */
export const nodeGlyphNode = (kind: number, colour: string, size = 24): Node =>
  svgNode(`node ${kind} ${colour}`, nodeGlyphSvg(kind).replace('currentColor', colour), size);

/** A locked node's growth, a square round its edge grown `share` of the way to it, lit in `colour` over `dark`. */
export function growthNode(share: number, colour: string, dark: string, size: number): Node {
  const steps = Math.round(share * 100);
  return svgNode(`growth ${steps} ${colour}`, growthSvg(steps / 100, dark).replaceAll('currentColor', colour), size);
}

/** A key on a keycap: square and bevelled, as the kit's stone is. */
export function keycap(key: string, size = 1): Node {
  const line = size === 1 ? 16 : 28;
  return {
    fill: INK.key,
    draw: edged([INK.stoneHi, INK.stoneLo, INK.stoneLo, INK.stoneHi], [1, 1, 2, 1]),
    padding: [1, 5, 2, 5],
    minWidth: 18,
    height: line + 3,
    alignX: 'center',
    alignY: 'center',
    children: [words(key, size, INK.word)],
  };
}

/** A hint's key as the player has it bound: a control's name stands for its first key (the sheet has the rest), so a
 *  rebound control's hint names its new key; none if it has no key. */
export const boundKey = (key: string): string =>
  PHONE.on ? touchWord(key) : key in CONTROLS ? keyName(BINDS.now[key as BindId].keys[0] ?? '') : key;

/** A line of what the presses and keys do, each key on a keycap, keys that do the same joined by a slash; a control
 *  named in a key is shown by the key it is bound to. On a phone a hint none of whose keys a finger has (a key the
 *  window's own press does there, as Close does Escape's) is left out. */
export function hintsNode(hints: readonly Hint[], size = 1, gap = 14): Node {
  const shown = hints.flatMap(([key, said]) => {
    const keys = key
      .split(' / ')
      .map(boundKey)
      .filter((one) => one !== '');
    return PHONE.on && keys.length === 0 ? [] : [{ keys, said }];
  });
  return {
    gap,
    wrap: true,
    alignY: 'center',
    children: shown.map(({ keys, said }) => ({
      gap: 6,
      alignY: 'center',
      children: [...keys.map((one) => keycap(one, size)), words(said, size, INK.faint)],
    })),
  };
}

/** Each picture's name for the atlas, by the picture it is. */
const named = new WeakMap<Pixels, string>();
let pictures = 0;
const nameOf = (picture: Pixels) => {
  let name = named.get(picture);
  if (!name) named.set(picture, (name = `pixels ${pictures++}`));
  return name;
};

/** Where each picture's drawn pixels lie, found once. */
const bounds = new WeakMap<Pixels, readonly [number, number, number, number]>();
function boundsOf(picture: Pixels): readonly [number, number, number, number] {
  let found = bounds.get(picture);
  if (!found) bounds.set(picture, (found = drawnBounds(picture.width, picture.height, picture.pixels) ?? [0, 0, 0, 0]));
  return found;
}

/** A picture's drawn part, trimmed of its clear margin, as a canvas of its own pixels. */
function trimmed(picture: Pixels): { canvas: OffscreenCanvas; width: number; height: number } | null {
  const [west, north, width, height] = boundsOf(picture);
  if (width === 0) return null;
  const canvas = new OffscreenCanvas(width, height);
  const image = new ImageData(new Uint8ClampedArray(picture.pixels), picture.width);
  canvas.getContext('2d')?.putImageData(image, -west, -north, west, north, width, height);
  return { canvas, width, height };
}

/** `own` grown by `whole` pixels each, kept square. */
function grownBy(own: OffscreenCanvas, whole: number): OffscreenCanvas {
  const grown = new OffscreenCanvas(own.width * whole, own.height * whole);
  const context = grown.getContext('2d');
  if (context) {
    context.imageSmoothingEnabled = false;
    context.drawImage(own, 0, 0, grown.width, grown.height);
  }
  return grown;
}

/** The box a picture is fitted in (`pictureNode`) to stand whole within `width` by `height`: its longer side as long as
 *  its shorter one lets it be. */
export function boxWithin(picture: Pixels, width: number, height: number): number {
  const [, , across, down] = boundsOf(picture);
  if (across === 0 || down === 0) return Math.max(0, Math.min(width, height));
  const longest = Math.max(across, down);
  return Math.max(0, Math.floor(Math.min((width * longest) / across, (height * longest) / down)));
}

/** A picture in a box `box` CSS pixels a side, its clear margin trimmed and fitted as Enhanced Plus fits its icons
 *  (`fitIcon`), never past `cap` to a pixel of its own; an icon long and thin is laid on the box's diagonal, as a
 *  weapon is, unless capped or drawn upright. Drawn at the screen's own pixels: grown by whole pixels, then smoothed
 *  down once only where it must be; one larger than its box (a large picture) shrunk to it by an area average
 *  instead. */
export function pictureNode(picture: Pixels, box: number, ratio: number, cap?: number): Node {
  const [, , width, height] = boundsOf(picture);
  const key = `${nameOf(picture)} ${box} ${ratio} ${cap ?? 'icon'}`;
  const laid = cap === undefined && !picture.upright ? diagonalFit(width, height, box, ratio) : null;
  if (laid)
    return {
      width: box,
      height: box,
      picture: {
        key,
        source: {
          draw: (context, across, down) => {
            const own = trimmed(picture);
            if (!own) return;
            const shrinks = laid.scale < 1;
            const [long, short] = [own.width * laid.scale, own.height * laid.scale];
            const grown = shrinks
              ? shrunkCanvas(own.canvas, Math.max(1, Math.round(long)), Math.max(1, Math.round(short)), picture.snap)
              : grownBy(own.canvas, laid.grown);
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = 'high';
            context.translate(across / 2, down / 2);
            context.rotate(laid.turn);
            context.drawImage(grown, -long / 2, -short / 2, long, short);
          },
        },
      },
    };
  const fit = fitIcon(width, height, box, ratio, cap);
  if (!fit) return { width: box, height: box };
  return {
    width: Math.ceil(fit.shownWidth),
    height: Math.ceil(fit.shownHeight),
    picture: {
      key,
      source: {
        draw: (context, across, down) => {
          const own = trimmed(picture);
          if (!own) return;
          const shrinks = fit.width < own.width || fit.height < own.height;
          const grown = shrinks
            ? shrunkCanvas(own.canvas, fit.width, fit.height, picture.snap)
            : grownBy(own.canvas, fit.grown);
          context.imageSmoothingEnabled = fit.smooth && !shrinks;
          context.imageSmoothingQuality = 'high';
          // Set on whole device pixels, so a pixel grown whole stays square.
          const [left, top] = [Math.floor((across - fit.width) / 2), Math.floor((down - fit.height) / 2)];
          context.drawImage(grown, left, top, fit.width, fit.height);
        },
      },
    },
  };
}

/** An item drawn small: its own picture, or, while it is drawn or where the forge draws nothing of it, its name's
 *  initials in its rarity's lit tone, as Enhanced Plus shows a piece without art. */
export function itemIconNode(picture: Pixels | null, name: string, box: number, sizes: Sizes, rarity: number): Node {
  if (picture) return pictureNode(picture, box, sizes.ratio);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase();
  return words(initials, 2, RARITIES[rarity]?.lit ?? INK.word);
}

/** A tile's glow: its rarity's light sunk inside it from below, brighter under the pointer. */
function glow(rgb: string, lit: boolean): Node['picture'] {
  return {
    key: `glow ${rgb} ${lit}`,
    source: {
      draw: (context, width, height) => {
        const light = context.createRadialGradient(width / 2, height * 1.15, 0, width / 2, height * 1.15, height * 0.9);
        light.addColorStop(0, rgba(rgb, lit ? 0.4 : 0.3));
        light.addColorStop(1, rgba(rgb, 0));
        context.fillStyle = light;
        context.fillRect(0, 0, width, height);
        const inner = context.createRadialGradient(
          width / 2,
          height / 2,
          width * 0.3,
          width / 2,
          height / 2,
          width * 0.75,
        );
        inner.addColorStop(0, rgba(rgb, 0));
        inner.addColorStop(1, rgba(rgb, lit ? 0.32 : 0.2));
        context.fillStyle = inner;
        context.fillRect(0, 0, width, height);
      },
    },
  };
}

/** A gilded frame's corner, where its gold catches the light, stepped as the kit's bevels are. */
const GILDED_CORNER: Node = {
  width: 'grow',
  height: 'grow',
  float: { to: 'parent', clipped: true },
  picture: {
    key: 'gilded corner',
    source: {
      draw: (context, width) => {
        const step = width / 64;
        for (const [reach, colour] of [
          [12, 'rgba(255,232,160,0.25)'],
          [6, 'rgba(255,244,200,0.55)'],
        ] as const) {
          context.fillStyle = colour;
          context.beginPath();
          context.moveTo(0, 0);
          context.lineTo(reach * step * 1.42, 0);
          context.lineTo(0, reach * step * 1.42);
          context.fill();
        }
      },
    },
  },
};

/** How a tile stands: at rest, lit under the pointer or the keys' focus, open (its flyout shown), or vacant. */
export type TileState = 'rest' | 'lit' | 'open';

/** A tile's colours where a rarity's are not used: its lit and shaded edges, its colour lit, and its glow's
 *  channels. */
export interface TileTone {
  readonly lit: string;
  readonly shade: string;
  readonly colour: string;
  readonly rgb: string;
}

/** A tile of `size` pixels a side: the well, the bevel in its rarity (or gilded, or brass while open), its glow, and
 *  `content` in its middle; `marks` stand over it (an item's element, gauge or count). */
export function tileNode(
  size: number,
  rarity: number | null,
  state: TileState,
  content: readonly Child[],
  more: Partial<Node> & {
    readonly gilded?: boolean;
    readonly marks?: readonly Child[];
    readonly faded?: number;
    /** Toned in these colours in place of the rarity's, as the Arts tone a tile in their element. */
    readonly toned?: TileTone;
  } = {},
): Node {
  const { gilded = false, marks = [], faded = 1, toned, ...node } = more;
  const found = toned ?? (rarity === null ? undefined : RARITIES[rarity]);
  const rgb = toned?.rgb ?? rarityRgb(rarity);
  const lit = state === 'lit';
  const bevel: [string, string, string, string] =
    state === 'open'
      ? [INK.brassLit, INK.brass, INK.brass, INK.brassLit]
      : gilded
        ? ['#fbe3a0', '#a8741f', '#a8741f', '#fbe3a0']
        : lit
          ? [
              found?.colour ?? INK.brassLit,
              found?.colour ?? INK.brassLit,
              found?.colour ?? INK.brassLit,
              found?.colour ?? INK.brassLit,
            ]
          : toned
            ? [toned.lit, toned.shade, toned.shade, toned.lit]
            : rarityEdges(rarity);
  return {
    width: size,
    height: size,
    padding: 2,
    alignX: 'center',
    alignY: 'center',
    fill: lit ? INK.wellLit : INK.well,
    picture: glow(rgb, lit || state === 'open'),
    draw: edged(bevel, 2, INK.outline, faded),
    ...(faded < 1 && { opacity: faded }),
    ...node,
    children: [
      {
        width: 'grow',
        height: 'grow',
        float: { to: 'parent', clipped: true },
        outline: { width: 1, colour: rgba(rgb, lit ? 0.45 : 0.3) },
      },
      ...content,
      gilded && GILDED_CORNER,
      ...marks,
    ],
  };
}

/** What an item's icon shows of it beyond its picture: a weapon's element as a glyph in its corner; and, after
 *  Destiny 1, a gauge along its foot that fills as its nodes are bought, until, fully upgraded, its frame is gilded
 *  and the gauge goes. */
export function itemMarks(item: GearItem): { readonly marks: Child[]; readonly gilded: boolean } {
  const element = elementNode(item.element, 16);
  const share = upgraded(item);
  const gilded = fullyUpgraded(item);
  const marks: Child[] = [
    element && { ...element, float: { to: 'parent', clipped: true, anchor: [1, 0], at: [1, 0], x: -3, y: 3 } },
  ];
  if (share !== null && !gilded)
    marks.push({
      width: 'grow',
      height: 3,
      fill: 'rgba(5,6,8,0.85)',
      float: { to: 'parent', clipped: true, anchor: [0, 1], at: [0, 1] },
      children: [{ width: `${Math.round(share * 100)}%`, height: 'grow', fill: INK.gain }],
    });
  return { marks, gilded };
}

/** What a tile is called aloud: its name, then its rarity and what it is. */
export function tileLabel(name: string, rarity: number | null, what = ''): string {
  const tier = rarity === null ? '' : (RARITIES[rarity]?.name ?? '');
  const said = [tier, what].filter(Boolean).join(' ');
  return said ? `${name}, ${said}` : name;
}

/** The largest side up to `side` px at which a sign stands whole: a multiple of 48 from 48 up, else of 24. */
export const wholeSide = (side: number): number =>
  side >= FINE_CELLS
    ? Math.floor(side / FINE_CELLS) * FINE_CELLS
    : SIGN_CELLS * Math.max(1, Math.floor(side / SIGN_CELLS));

/** An emblem in its shape at `cells` across (in the small drawing's cells), drawn `width` by `height` pixels: a height
 *  a whole multiple of 48 shows the fine drawing, any other the small one, so a caller keeps it whole by asking for a
 *  height a whole multiple of 24. */
export function emblemNode(emblem: Emblem, shape: Shape, cells: number, width: number, height: number): Node {
  // A sign asked for at any size stands at the most whole size it holds, the fine drawing from 48 px up.
  if (shape === 'sign') [width, height] = Array(2).fill(wholeSide(height)) as [number, number];
  // The fine drawing where the height holds its 48 cells whole, else the small one; each shown at a whole multiple.
  const size = height % FINE_CELLS === 0 ? FINE_CELLS : SIGN_CELLS;
  // One that moves shows the frame of the moment; each frame is its own picture, laid in the atlas once and kept.
  const frame = emblemFrame(emblem, performance.now() / 1000, motionReduced());
  return {
    width,
    height,
    picture: {
      key: `emblem ${emblem.id} ${shape} ${cells} ${size} ${frame}`,
      source: { pixels: () => new Uint8Array(emblemPixels(emblem, shape, cells, size, frame).buffer) },
      pixel: { width: (Math.max(SIGN_CELLS, Math.round(cells)) * size) / SIGN_CELLS, height: size },
    },
  };
}

/** An emblem's nameplate behind a row `height` pixels tall, run on as its band at whole cells and the colour it ends
 *  in filling on past it; `children` stand over it from `inset` pixels in, in a column. */
export function plateNode(
  emblem: Emblem,
  height: number,
  inset: number,
  children: readonly Child[],
  more: Partial<Node> = {},
): Node {
  const size = height % FINE_CELLS === 0 ? FINE_CELLS : SIGN_CELLS;
  // The band's end, drawn once an emblem and size: drawing it is the whole band's work, every row every frame.
  const key = `${emblem.id} ${size}`;
  const end = PLATE_ENDS.get(key) ?? plateEnd(emblem, size);
  PLATE_ENDS.set(key, end);
  return {
    width: 'grow',
    height,
    clip: true,
    fill: end,
    children: [
      emblemNode(emblem, 'band', BAND_CELLS, (BAND_CELLS * height) / SIGN_CELLS, height),
      // Past the band, its last column drawn on across the rest, so its fall from top to foot runs on with no seam.
      {
        width: 'grow',
        height,
        picture: {
          key: `plate end ${key}`,
          source: { pixels: () => lastColumn(emblem, size) },
          pixel: { width: 1, height: size },
        },
      },
      {
        width: 'grow',
        height: 'grow',
        float: { to: 'parent', clipped: true },
        direction: 'column',
        alignY: 'center',
        gap: 4,
        padding: [0, 0, 0, inset],
        ...more,
        children,
      },
    ],
  };
}

/** A band's last column of pixels, `size` high, still (its first frame). */
function lastColumn(emblem: Emblem, size: 24 | 48): Uint8Array {
  const width = (BAND_CELLS * size) / SIGN_CELLS;
  const pixels = emblemPixels(emblem, 'band', BAND_CELLS, size);
  const column = new Uint8Array(size * 4);
  for (let y = 0; y < size; y++)
    column.set(pixels.subarray((y * width + width - 1) * 4, (y * width + width) * 4), y * 4);
  return column;
}

/** Each emblem's plate end at each drawing size, as `plateNode` first drew it. */
const PLATE_ENDS = new Map<string, string>();

/** The keys' focus: white. */
export const FOCUS = '#f2efe6';

/** The keys' focus round a press `width` by `height`: a white ring 2 px out, clear of the press's own edges. */
export function focusRing(width: number, height: number): Node {
  return {
    width: width + 8,
    height: height + 8,
    float: { to: 'parent', clipped: true, x: -4, y: -4 },
    outline: { width: 2, colour: FOCUS },
  };
}

/** A press in the kit's `role` with its words, and with `key`, the key that does it too, on a keycap: none on a phone,
 *  whose finger presses the press itself. */
export function pressNode(
  id: string,
  said: string,
  role: 'button' | 'primary' | 'warn' = 'button',
  key = '',
  size = 1,
  more: Partial<Node> = {},
): Node {
  return {
    id,
    press: true,
    role,
    label: said,
    padding: [9, 16],
    gap: 8,
    alignY: 'center',
    ...more,
    children: [words(said, size), key !== '' && !PHONE.on && keycap(key, size), ...(more.children ?? [])],
  };
}
