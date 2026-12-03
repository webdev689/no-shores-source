// The reel meter, drawn round the crosshair as the HUD's own pieces are (no HTML): while the float waits, a float
// bobbing under the crosshair that dips at each nibble; at the bite, "Strike!" over a ring; in the fight, an arc over
// the crosshair spanning the water the fish runs across, the catch zone about the look in brass and the fish's mark
// on it, lit while the look holds it, with the line's strain filling red on the left under the crosshair and the
// fish's tiring filling green on the right. The zone is as wide as the angler's Fishing makes it. The wind is the use
// prompt's keycap ring (`footFishing.ts`).
import { TONES } from '../../plus/tones.ts';
import { paintBox } from '../../combat/barDraw.ts';
import type { Drawing, Node } from '../../ui/node.ts';
import { type ActView, SPREAD_DEG } from './fishAct.ts';

/** The meter's id where it stands, over the crosshair. */
export const METER_ID = 'hud:reel';
/** The arc's radius about the crosshair and how wide it opens either way, degrees on the screen: the water's 28
 *  either way of the cast drawn twice as wide so a dart reads. CSS pixels. */
const RADIUS = 74;
const OPENS_DEG = 2 * SPREAD_DEG;
/** The dots the arc is drawn in, their size, and the fish's mark's. */
const DOTS = 29;
const DOT = 6;
const MARK = 16;
/** The bars under the crosshair: how far below it, each's width and height, and the gap between them; and the icon by
 *  each, the line's by the strain and the fish's by the tiring, its size and gap from its bar. */
const BARS_BELOW = 48;
const BAR_WIDTH = 80;
const BAR_HEIGHT = 10;
const BARS_GAP = 24;
const ICON = 12;
const ICON_GAP = 5;
/** Half the meter's width: a bar, its icon and their gaps either side of the crosshair. */
const HALF_WIDTH = BARS_GAP / 2 + BAR_WIDTH + ICON_GAP + ICON + 4;
/** The float's size, its quill's length and its bob's depth at a full nibble, CSS pixels. */
const FLOAT = 14;
const QUILL = 6;
const DIP = 8;

/** What the meter shows, laid in CSS pixels about the crosshair (x right, y down). */
export type MeterShape =
  | { readonly kind: 'float'; readonly dip: number }
  | { readonly kind: 'strike' }
  | {
      readonly kind: 'fight';
      readonly dots: readonly (readonly [number, number])[];
      readonly zone: readonly (readonly [number, number])[];
      readonly fish: readonly [number, number];
      readonly onFish: boolean;
      readonly strain: number;
      readonly tiring: number;
    }
  | { readonly kind: 'reel'; readonly tiring: number };

/** A point on the arc at `degrees` from its top, CSS pixels from the crosshair. */
const onArc = (degrees: number): [number, number] => {
  const turn = (degrees * Math.PI) / 180;
  return [Math.round(Math.sin(turn) * RADIUS), Math.round(-Math.cos(turn) * RADIUS)];
};

/** The meter for an act, or none: nothing while the rod is drawn back or the line flies, or once it has ended. */
export function meterOf(view: ActView): MeterShape | null {
  if (view.phase === 'wait') return { kind: 'float', dip: Math.max(0, Math.min(1, view.nibble)) };
  if (view.phase === 'tug') return { kind: 'strike' };
  if (view.phase !== 'haul') return null;
  if (!view.fighting) return { kind: 'reel', tiring: view.fill };
  const scale = OPENS_DEG / SPREAD_DEG;
  const dots = Array.from({ length: DOTS }, (_unused, step) => onArc(-OPENS_DEG + (2 * OPENS_DEG * step) / (DOTS - 1)));
  const zone = Array.from({ length: 5 }, (_unused, step) => onArc(((step - 2) / 2) * view.zone * scale));
  const bearing = Math.max(-OPENS_DEG, Math.min(OPENS_DEG, (view.fishDeg - view.look) * scale));
  return {
    kind: 'fight',
    dots,
    zone,
    fish: onArc(bearing),
    onFish: view.onFish,
    strain: view.tension,
    tiring: view.fill,
  };
}

/** A square `size` across about (x, y) CSS pixels from the box's middle. */
const square = (middle: { x: number; y: number }, scale: number, [x, y]: readonly [number, number], size: number) => ({
  x: middle.x + (x - size / 2) * scale,
  y: middle.y + (y - size / 2) * scale,
  width: size * scale,
  height: size * scale,
});

/** A bar `share` full in `colour` over its dark track, its left edge `x` and top `y` CSS pixels from the middle. */
function bar(
  pen: Parameters<typeof paintBox>[0],
  middle: { x: number; y: number },
  corner: [number, number],
  share: number,
  colour: string,
) {
  const { scale } = pen;
  const box = {
    x: middle.x + corner[0] * scale,
    y: middle.y + corner[1] * scale,
    width: BAR_WIDTH * scale,
    height: BAR_HEIGHT * scale,
  };
  paintBox(
    pen,
    { x: box.x - scale, y: box.y - scale, width: box.width + 2 * scale, height: box.height + 2 * scale },
    TONES.outline,
  );
  paintBox(pen, box, TONES.groundTrack);
  paintBox(pen, { ...box, width: box.width * Math.max(0, Math.min(1, share)) }, colour);
}

/** The meter's drawing over its box, whose middle is the crosshair. */
export const meterDrawing =
  (shape: MeterShape): Drawing =>
  (ui, box, scale, clip, shown) => {
    const pen = { ui, box, scale, clip, fade: shown };
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    // Each dot ringed light, so it reads over the night sea as over the day's.
    const dot = (spot: readonly [number, number], size: number, colour: string) => {
      paintBox(pen, square(middle, scale, spot, size + 4), TONES.outline);
      paintBox(pen, square(middle, scale, spot, size + 2), TONES.word);
      paintBox(pen, square(middle, scale, spot, size), colour);
    };
    // A round blob `size` across about `spot`: a square with its corners cut, as a pixel circle is.
    const round = ([x, y]: readonly [number, number], size: number, colour: string) => {
      const cut = Math.max(1, Math.round(size / 4));
      const block = (across: number, down: number, width: number, height: number) =>
        paintBox(
          pen,
          {
            x: middle.x + (x + across) * scale,
            y: middle.y + (y + down) * scale,
            width: width * scale,
            height: height * scale,
          },
          colour,
        );
      block(-size / 2 + cut, -size / 2, size - 2 * cut, size);
      block(-size / 2, -size / 2 + cut, size, size - 2 * cut);
    };
    if (shape.kind === 'float') {
      // A float as the world's is: a round white body under a crimson cap, its dark quill standing from it, dipping
      // at each nibble.
      const y = 30 + shape.dip * DIP;
      round([0, y], FLOAT + 4, TONES.outline);
      round([0, y], FLOAT, TONES.word);
      round([0, y - FLOAT / 4], FLOAT / 2 + 2, '#e0584a');
      const quill = square(middle, scale, [0, y - FLOAT / 2 - QUILL / 2], QUILL);
      paintBox(pen, { ...quill, x: quill.x + ((QUILL - 2) / 2) * scale, width: 2 * scale }, TONES.outline);
      return;
    }
    // The line's icon, a hook on its line, by the strain; the fish's, a fish and its tail, by the tiring.
    const icon = ([x, y]: readonly [number, number], which: 'line' | 'fish') => {
      const block = (across: number, down: number, width: number, height: number) =>
        paintBox(
          pen,
          {
            x: middle.x + (x + across) * scale,
            y: middle.y + (y + down) * scale,
            width: width * scale,
            height: height * scale,
          },
          TONES.word,
        );
      if (which === 'line') {
        block(ICON / 2 - 1, 0, 2, ICON - 3);
        block(2, ICON - 3, ICON / 2 - 1, 2);
        block(1, ICON - 6, 2, 4);
        return;
      }
      round([x + ICON / 2 - 2, y + ICON / 2], ICON - 3, TONES.word);
      block(ICON - 3, ICON / 2 - 3, 3, 6);
    };
    if (shape.kind === 'strike') {
      for (let step = 0; step < DOTS; step++) dot(onArc(-180 + (360 * step) / DOTS), DOT, TONES.brassHi);
      return;
    }
    const tiring = shape.tiring;
    const iconY = BARS_BELOW + BAR_HEIGHT / 2 - ICON / 2;
    if (shape.kind === 'reel') {
      bar(pen, middle, [-BAR_WIDTH / 2, BARS_BELOW], tiring, '#4fae4a');
      icon([BAR_WIDTH / 2 + ICON_GAP, iconY], 'fish');
      return;
    }
    for (const spot of shape.dots) dot(spot, DOT, 'rgba(239,232,214,0.45)');
    for (const spot of shape.zone) dot(spot, DOT + 2, TONES.brassHi);
    dot(shape.fish, MARK, shape.onFish ? TONES.brassHi : '#9fd4ff');
    bar(pen, middle, [-BAR_WIDTH - BARS_GAP / 2, BARS_BELOW], shape.strain, shape.strain > 0.7 ? '#e0584a' : '#e07a2a');
    bar(pen, middle, [BARS_GAP / 2, BARS_BELOW], tiring, '#4fae4a');
    icon([-BARS_GAP / 2 - BAR_WIDTH - ICON_GAP - ICON, iconY], 'line');
    icon([BARS_GAP / 2 + BAR_WIDTH + ICON_GAP, iconY], 'fish');
  };

/** The reel meter over the crosshair for the player's line, or none. */
export function meterNode(view: ActView | null): Node | null {
  const shape = view && meterOf(view);
  if (!shape) return null;
  const strike = shape.kind === 'strike';
  return {
    id: METER_ID,
    through: true,
    width: 2 * Math.max(RADIUS + 20, HALF_WIDTH),
    height: 2 * RADIUS + 40,
    alignX: 'center',
    alignY: 'center',
    float: { to: 'screen', at: [0.5, 0.5], anchor: [0.5, 0.5] },
    draw: meterDrawing(shape),
    children: strike
      ? [
          {
            text: { words: 'Strike!', colour: TONES.brassHi, edge: 'shadow', edgeColour: '#000', size: 2, wrap: false },
          },
        ]
      : [],
  };
}
