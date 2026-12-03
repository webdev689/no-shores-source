// A life skill's act drawn round the crosshair, as the HUD's own pieces are (no HTML): the chop's ring closing on the
// brass band about its notch, lit while a chop would cut clean; the vein's five points where they stand on the view,
// the glinting one in brass; the reap's ring filling as Use is held, gone to blood once bruised. Under it the act's
// progress as a bar, its verb, and its cue: Clean after a clean blow, Bruised once the reap is.
import { paintBox } from '../../combat/barDraw.ts';
import { FILLS, TONES } from '../../plus/tones.ts';
import type { Drawing, Node } from '../../ui/node.ts';
import type { ShownAct } from './skillAct.ts';

/** The meter's id where it stands, over the crosshair. */
export const ACT_METER_ID = 'hud:act';
/** The verb each act is named by under the crosshair. */
export const ACT_VERBS = { chop: 'Chop', glint: 'Strike', reap: 'Reap' } as const;
/** The notch's radius, the reap's ring's, and how many dots draw a whole ring, each this size; CSS pixels. */
const NOTCH = 20;
const REAP_RADIUS = 26;
const DOTS = 32;
const DOT = 3;
/** The glinting point's mark, and every other point's. */
const GLINT_MARK = 10;
const POINT_MARK = 4;
/** The progress bar: how far below the crosshair its top stands, its width and its height. */
const BAR_BELOW = 70;
const BAR_WIDTH = 72;
const BAR_HEIGHT = 6;
/** Half the meter's width and height: room for the ring at its largest, the points, the bar and the words. */
const HALF_WIDTH = 110;
const HALF_HEIGHT = 112;
/** The faint ring a hold fills, and a point not glinting. */
const FAINT = 'rgba(239,232,214,0.35)';

/** The view's lens, for where a point on the vein stands: its vertical field (radians) and its height, CSS pixels. */
export interface Lens {
  readonly fov: number;
  readonly height: number;
}

type Spot = readonly [number, number];
/** A spot rounded to whole pixels, never a negative zero. */
const pixelSpot = (x: number, y: number): Spot => [Math.round(x) + 0, Math.round(y) + 0];

/** What the meter draws, CSS pixels about the crosshair (x right, y down). */
export type ActShape =
  | { readonly kind: 'chop'; readonly ring: number; readonly band: number; readonly lit: boolean; readonly bar: number }
  | { readonly kind: 'glint'; readonly points: readonly Spot[]; readonly glint: Spot | null; readonly bar: number }
  | { readonly kind: 'reap'; readonly progress: number; readonly bruised: boolean };

/** Where a bearing off the crosshair (degrees right and up) stands on the view, through `lens`. */
export function onView(yaw: number, pitch: number, lens: Lens): Spot {
  const focal = lens.height / 2 / Math.tan(lens.fov / 2);
  const along = (degrees: number) => Math.tan((Math.max(-80, Math.min(80, degrees)) * Math.PI) / 180) * focal;
  return pixelSpot(along(yaw), -along(pitch));
}

/** The meter's shape for an act as it stands. */
export function actShape(act: ShownAct, lens: Lens): ActShape {
  if (act.kind === 'chop') {
    return { kind: 'chop', ring: act.ring * NOTCH, band: 2 * act.band * NOTCH, lit: act.inBand, bar: act.progress };
  }
  if (act.kind === 'glint') {
    const points = act.points.map((point) => onView(point.yaw, point.pitch, lens));
    return { kind: 'glint', points, glint: points[act.glint] ?? null, bar: act.progress };
  }
  return { kind: 'reap', progress: act.progress, bruised: act.bruised };
}

/** The dots of a ring `radius` about the middle, from its top clockwise, `share` of the way round. */
export function ringDots(radius: number, share = 1): Spot[] {
  const count = Math.round(DOTS * Math.max(0, Math.min(1, share)));
  return Array.from({ length: count }, (_unused, step) => {
    const turn = (2 * Math.PI * step) / DOTS;
    return pixelSpot(Math.sin(turn) * radius, -Math.cos(turn) * radius);
  });
}

/** The meter's drawing over its box, whose middle is the crosshair. */
export const actDrawing =
  (shape: ActShape): Drawing =>
  (ui, box, scale, clip, shown) => {
    const pen = { ui, box, scale, clip, fade: shown };
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const square = ([x, y]: Spot, size: number, colour: string) =>
      paintBox(
        pen,
        {
          x: middle.x + (x - size / 2) * scale,
          y: middle.y + (y - size / 2) * scale,
          width: size * scale,
          height: size * scale,
        },
        colour,
      );
    // Each dot ringed dark, so it reads over a bright sky as over a dark wood.
    const dot = (spot: Spot, size: number, colour: string) => {
      square(spot, size + 2, TONES.outline);
      square(spot, size, colour);
    };
    const bar = (share: number) => {
      const [left, top] = [middle.x - (BAR_WIDTH / 2) * scale, middle.y + BAR_BELOW * scale];
      const [width, height] = [BAR_WIDTH * scale, BAR_HEIGHT * scale];
      paintBox(
        pen,
        { x: left - scale, y: top - scale, width: width + 2 * scale, height: height + 2 * scale },
        TONES.outline,
      );
      paintBox(pen, { x: left, y: top, width, height }, TONES.groundTrack);
      paintBox(pen, { x: left, y: top, width: width * Math.max(0, Math.min(1, share)), height }, TONES.brassHi);
    };
    if (shape.kind === 'chop') {
      for (const spot of ringDots(NOTCH)) dot(spot, Math.max(DOT, Math.round(shape.band)), TONES.brassLo);
      for (const spot of ringDots(shape.ring)) dot(spot, DOT, shape.lit ? TONES.brassHi : TONES.ink);
      return bar(shape.bar);
    }
    if (shape.kind === 'glint') {
      for (const spot of shape.points) if (spot !== shape.glint) dot(spot, POINT_MARK, FAINT);
      if (shape.glint) {
        dot(shape.glint, GLINT_MARK, TONES.brass);
        square(shape.glint, GLINT_MARK / 2, TONES.brassHi);
      }
      return bar(shape.bar);
    }
    for (const spot of ringDots(REAP_RADIUS)) dot(spot, DOT, FAINT);
    for (const spot of ringDots(REAP_RADIUS, shape.progress)) dot(spot, DOT, shape.bruised ? FILLS.red : TONES.brassHi);
  };

/** A word under the meter, in the HUD's ink or a cue's colour. */
const said = (words: string, colour: string): Node => ({
  text: { words, colour, edge: 'shadow', edgeColour: TONES.outline, wrap: false },
});

/** The act's meter over the crosshair, its verb and cue under it; none with no act. */
export function actNode(act: ShownAct | null, lens: Lens): Node | null {
  if (!act) return null;
  const cue = act.cue && said(act.cue, act.cue === 'Clean' ? TONES.brassHi : FILLS.red);
  return {
    id: ACT_METER_ID,
    through: true,
    width: 2 * HALF_WIDTH,
    height: 2 * HALF_HEIGHT,
    direction: 'column',
    alignX: 'center',
    alignY: 'end',
    gap: 2,
    float: { to: 'screen', at: [0.5, 0.5], anchor: [0.5, 0.5] },
    draw: actDrawing(actShape(act, lens)),
    children: [said(ACT_VERBS[act.kind], TONES.ink), cue],
  };
}
