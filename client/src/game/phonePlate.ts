// A phone's plate: a worded action by the right thumb (the use prompt, the gate's and the deck's offers, the helm's
// and the sea fight's buttons) drawn as the discs are, dark glass in a brass rim, its ends round as theirs, one
// height, so the thumb's controls read as one set on foot and at sea. Lit (brass light in its glass) for the action
// offered first; its rim traced in brass as far as a hold has gone.
import { PHONE } from '../player/phone.ts';
import { TONES } from '../plus/tones.ts';
import type { Child, Node, Picture } from '../ui/node.ts';
import { DISC, type DiscLook } from './phoneDiscs.ts';

/** A plate's height, CSS px, and Large's. */
export const PLATE_TALL = 44;
export const PLATE_TALL_LARGE = 52;

/** A plate's height: Large's where chosen (`PHONE.large`) and `large` allows it. */
export const plateTall = (large: boolean = PHONE.large): number => (large ? PLATE_TALL_LARGE : PLATE_TALL);

/** The plate's picture, drawn at the size it is laid, in `look` as the discs are (`DiscLook`): glass, a dark keyline
 *  outside the brass rim so it reads on a bright ground, the glass darker and the rim lit while a finger is on it, a
 *  lit inner edge while held; lit (`lit`, offered first) a brass light in its glass; a hold's `share` traced round
 *  it. */
export function platePicture(lit: boolean, share: number | null = null, look: DiscLook = 'rest'): Picture {
  const steps = share === null ? -1 : Math.round(share * 24);
  const down = look === 'pressed' || look === 'held';
  return {
    key: `phone plate ${lit} ${steps} ${down ? look : 'rest'}`,
    source: {
      draw: (context, across, tall) => {
        const line = Math.max(2, Math.round(tall / 22));
        const pill = (inset: number) => {
          const radius = tall / 2 - inset;
          context.beginPath();
          context.moveTo(tall / 2, inset);
          context.lineTo(across - tall / 2, inset);
          context.arc(across - tall / 2, tall / 2, radius, -Math.PI / 2, Math.PI / 2);
          context.lineTo(tall / 2, tall - inset);
          context.arc(tall / 2, tall / 2, radius, Math.PI / 2, (Math.PI * 3) / 2);
          context.closePath();
        };
        const stroke = (inset: number, wide: number, colour: string) => {
          pill(inset);
          context.lineWidth = wide;
          context.strokeStyle = colour;
          context.stroke();
        };
        pill(line * 2);
        context.fillStyle = down ? DISC.glassDown : DISC.glass;
        context.fill();
        if (lit) {
          context.fillStyle = 'rgba(243,207,134,0.2)';
          context.fill();
        }
        stroke(line, line, DISC.keyline);
        stroke(line * 2, line, down || lit ? DISC.rimLit : DISC.rim);
        if (look === 'held') stroke(line * 3.5, line, DISC.innerLit);
        if (steps <= 0) return;
        // The hold's progress round the rim, as the Ship's disc traces its own.
        context.save();
        context.beginPath();
        context.moveTo(across / 2, tall / 2);
        context.arc(across / 2, tall / 2, across + tall, -Math.PI / 2, -Math.PI / 2 + (steps / 24) * Math.PI * 2);
        context.closePath();
        context.clip();
        stroke(line * 2, line * 2, TONES.brassHi);
        context.restore();
      },
    },
  };
}

/** `node` on a plate drawn as `picture`, over its whole box: a node's picture is drawn inside its padding, so the
 *  padding, the gap and the children stand on a node within. */
export function onPlate(node: Node, picture: Picture): Node {
  const { padding, gap, direction, children, text, ...outer } = node;
  const inner: Node = { padding, gap, direction, alignX: outer.alignX, alignY: 'center', text, children };
  return { ...outer, alignY: 'center', picture, children: [inner] };
}

/** A plate `tall` high holding `children` across its middle, `width` wide (its words' own where none); lit where
 *  offered first, a hold's `share` traced round it. */
export function plateNode(
  children: readonly Child[],
  tall: number,
  look: {
    readonly width?: number;
    readonly lit?: boolean;
    readonly share?: number | null;
    readonly look?: DiscLook;
  } = {},
): Node {
  const plate: Node = {
    ...(look.width !== undefined && { width: look.width }),
    minHeight: tall,
    alignX: 'center',
    gap: 8,
    padding: [6, 14],
    children: [...children],
  };
  return onPlate(plate, platePicture(look.lit ?? false, look.share ?? null, look.look));
}
