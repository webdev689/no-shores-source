// The pictures of a phone's round controls, drawn in the worker at a fixed size: a round button's disc in each of its
// looks, the thumb stick's ring and a lesson's ring, each edged so it reads over a bright world as over a dark one.
import { TONES } from '../plus/tones.ts';
import type { Picture } from '../ui/node.ts';

/** How a round button stands: at rest; pressed, a finger on it; held, a hold button a finger keeps down (an Art, the
 *  drink, the way back to the ship); unable, as it cannot act now. */
export type DiscLook = 'rest' | 'pressed' | 'held' | 'unable';

/** The round buttons' colours: dark glass in a brass rim, a dark keyline outside the rim so its edge reads on a bright
 *  ground as the rim reads on a dark one; pressed or held, the glass darker and the rim lit; held, a lit inner edge. */
export const DISC = {
  glass: 'rgba(8,9,12,0.62)',
  glassDown: 'rgba(4,5,7,0.82)',
  keyline: 'rgba(5,6,8,0.9)',
  rim: '#d9a75a',
  rimLit: TONES.brassHi,
  innerLit: 'rgba(243,207,134,0.7)',
} as const;

/** A disc `side` CSS pixels across in `look`, its rim traced in brass `share` of the way round from the top (a hold's
 *  progress) where one is held. */
export function disc(side: number, look: DiscLook, share: number | null = null): Picture {
  const steps = share === null ? -1 : Math.round(share * 24);
  const down = look === 'pressed' || look === 'held';
  return {
    key: `phone disc ${side} ${down ? look : 'rest'} ${steps}`,
    pixel: { width: side * 2, height: side * 2 },
    source: {
      draw: (context, width, height) => {
        const line = Math.max(2, Math.round(width / 28));
        const radius = width / 2 - line * 2;
        const ring = (radiusAt: number, wide: number, colour: string, from = 0, to = Math.PI * 2) => {
          context.beginPath();
          context.arc(width / 2, height / 2, radiusAt, from, to);
          context.lineWidth = wide;
          context.strokeStyle = colour;
          context.stroke();
        };
        context.beginPath();
        context.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
        context.fillStyle = down ? DISC.glassDown : DISC.glass;
        context.fill();
        ring(radius + line, line, DISC.keyline);
        ring(radius, line, down ? DISC.rimLit : DISC.rim);
        if (look === 'held') ring(radius - line, Math.max(1, line / 2), DISC.innerLit);
        if (steps > 0) ring(radius, line * 2, TONES.brassHi, -Math.PI / 2, -Math.PI / 2 + (steps / 24) * Math.PI * 2);
      },
    },
  };
}

/** The stick's ring's line, pale on the dark, over a dark keyline so it reads on snow, sand and sky too. */
export const STICK_RING = { glass: 'rgba(8,9,12,0.28)', line: 'rgba(239,232,214,0.7)', keyline: 'rgba(5,6,8,0.75)' };

/** A ring `side` across, its line light on the dark over a dark keyline: the stick's. */
export function ringPicture(side: number): Picture {
  return {
    key: `phone stick ring ${side}`,
    pixel: { width: side * 2, height: side * 2 },
    source: {
      draw: (context, width, height) => {
        const line = Math.max(2, Math.round(width / 40));
        context.beginPath();
        context.arc(width / 2, height / 2, width / 2 - line * 1.5, 0, Math.PI * 2);
        context.fillStyle = STICK_RING.glass;
        context.fill();
        context.lineWidth = line * 3;
        context.strokeStyle = STICK_RING.keyline;
        context.stroke();
        context.lineWidth = line;
        context.strokeStyle = STICK_RING.line;
        context.stroke();
      },
    },
  };
}

/** A lesson's ring's line, its glow and the dark keyline under it, so it reads on the wreck's sand. */
export const TAUGHT_RING = { glow: 'rgba(232,196,120,0.25)', line: TONES.brassHi, keyline: 'rgba(5,6,8,0.8)' };

/** A lesson's ring `side` across: a bright brass line on a dark keyline with a soft glow, laid round the button a step
 *  asks for. */
export function taughtPicture(side: number): Picture {
  return {
    key: `phone taught ${side}`,
    pixel: { width: side * 2, height: side * 2 },
    source: {
      draw: (context, width, height) => {
        const line = Math.max(3, Math.round(width / 22));
        context.beginPath();
        context.arc(width / 2, height / 2, width / 2 - line * 1.5, 0, Math.PI * 2);
        context.lineWidth = line * 3;
        context.strokeStyle = TAUGHT_RING.glow;
        context.stroke();
        context.lineWidth = line * 2;
        context.strokeStyle = TAUGHT_RING.keyline;
        context.stroke();
        context.lineWidth = line;
        context.strokeStyle = TAUGHT_RING.line;
        context.stroke();
      },
    },
  };
}
