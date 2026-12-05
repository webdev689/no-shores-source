// A life skill's act drawn round the crosshair, as the HUD's own pieces are (no HTML). The tools work on the world
// itself, so the marks only say what the hands are doing: a ring about the crosshair, faint while the look is on the
// work and lit in brass while a blow now would land in the cut or the crack; a flash as each blow lands, brass in it,
// pale elsewhere on the work and dim at the air; the count as pips under it, a reap's gone to blood once bruised; and
// one line of hint under them, gone once it has stood a while.
import { paintBox } from '../../combat/barDraw.ts';
import { FILLS, TONES } from '../../plus/tones.ts';
import type { Drawing, Node } from '../../ui/node.ts';
import { FLASH_S, type ShownAct } from './skillAct.ts';

/** The meter's id where it stands, over the crosshair. */
export const ACT_METER_ID = 'hud:act';
/** The aim's ring's radius, and how many dots draw a whole ring, each this size; CSS pixels. */
const RING = 12;
const DOTS = 32;
const DOT = 3;
/** A flash's ring grows from this share of the aim's ring to this one as it fades. */
const FLASH_FROM = 0.4;
const FLASH_TO = 1.4;
/** The pips: each this size, this far apart, their middles this far below the crosshair; CSS pixels. */
const PIP = 6;
const PIP_GAP = 4;
const PIPS_BELOW = 23;
/** Half the meter's width and height: room for the ring, the pips and the hint under them. */
const HALF_WIDTH = 110;
const HALF_HEIGHT = 48;
/** The ring while the look is on the work, and a flash at the air. */
const FAINT = 'rgba(233,228,217,0.45)';
const DIM = 'rgba(200,200,200,0.5)';

type Spot = readonly [number, number];
/** A spot rounded to whole pixels, never a negative zero. */
const pixelSpot = (x: number, y: number): Spot => [Math.round(x) + 0, Math.round(y) + 0];

/** What the meter draws, CSS pixels about the crosshair (x right, y down): the aim's ring, its colour and its dots'
 *  size (none off the work, or for a reap), the pips each in its colour, and a flash's ring, how far faded. */
export interface ActShape {
  readonly ring: { readonly colour: string; readonly dot: number } | null;
  readonly pips: readonly { readonly at: Spot; readonly colour: string }[];
  readonly flash: { readonly radius: number; readonly fade: number; readonly colour: string } | null;
}

/** The meter's shape for an act as it stands. */
export function actShape(act: ShownAct): ActShape {
  const ring =
    act.kind === 'reap' || act.ring === 'off'
      ? null
      : act.ring === 'in'
        ? { colour: TONES.brassHi, dot: DOT }
        : { colour: FAINT, dot: DOT - 1 };
  const litColour = act.kind === 'reap' && act.bruised ? FILLS.red : TONES.brass;
  const width = act.pips * PIP + (act.pips - 1) * PIP_GAP;
  const pips = Array.from({ length: act.pips }, (_unused, pip) => ({
    at: pixelSpot(-width / 2 + PIP / 2 + pip * (PIP + PIP_GAP), PIPS_BELOW),
    colour: pip < act.lit ? litColour : TONES.groundTrack,
  }));
  const share = act.flash ? Math.max(0, Math.min(1, act.flash.age / FLASH_S)) : 1;
  const flashColour = { clean: TONES.brassHi, plain: TONES.ink, miss: DIM };
  const flash = act.flash && {
    radius: RING * (FLASH_FROM + (FLASH_TO - FLASH_FROM) * share),
    fade: 1 - share,
    colour: flashColour[act.flash.tone],
  };
  return { ring, pips, flash };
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
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const square = ([x, y]: Spot, size: number, colour: string, fade = 1) =>
      paintBox(
        { ui, box, scale, clip, fade: shown * fade },
        {
          x: middle.x + (x - size / 2) * scale,
          y: middle.y + (y - size / 2) * scale,
          width: size * scale,
          height: size * scale,
        },
        colour,
      );
    // Each mark ringed dark, so it reads over a bright sky as over a dark wood.
    const dot = (spot: Spot, size: number, colour: string, fade = 1) => {
      square(spot, size + 2, TONES.outline, fade);
      square(spot, size, colour, fade);
    };
    const ring = shape.ring;
    if (ring) for (const spot of ringDots(RING)) dot(spot, ring.dot, ring.colour);
    const flash = shape.flash;
    if (flash) for (const spot of ringDots(flash.radius)) dot(spot, DOT, flash.colour, flash.fade);
    for (const pip of shape.pips) dot(pip.at, PIP, pip.colour);
  };

/** The act's marks over the crosshair, its hint under them; none with no act. */
export function actNode(act: ShownAct | null): Node | null {
  if (!act) return null;
  const hint: Node | null = act.hint
    ? { text: { words: act.hint, colour: TONES.ink, edge: 'shadow', edgeColour: TONES.outline, wrap: false } }
    : null;
  return {
    id: ACT_METER_ID,
    through: true,
    width: 2 * HALF_WIDTH,
    height: 2 * HALF_HEIGHT,
    direction: 'column',
    alignX: 'center',
    alignY: 'end',
    float: { to: 'screen', at: [0.5, 0.5], anchor: [0.5, 0.5] },
    draw: actDrawing(actShape(act)),
    children: [hint],
  };
}
