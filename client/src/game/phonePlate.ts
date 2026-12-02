// A phone's plate: a worded action by the right thumb (the use prompt, the gate's and the deck's offers, the helm's
// and the sea fight's buttons) drawn as the discs are, dark glass in a brass rim, its ends round as theirs, one
// height, so the thumb's controls read as one set on foot and at sea. Lit (brass light in its glass) for the action
// offered first; its rim traced in brass as far as a hold has gone.
import { PHONE } from '../player/phone.ts';
import { TONES } from '../plus/tones.ts';
import type { Child, Node, Picture } from '../ui/node.ts';

/** A plate's height, CSS px, and Large's. */
export const PLATE_TALL = 44;
export const PLATE_TALL_LARGE = 52;

/** A plate's height: Large's where chosen (`PHONE.large`) and `large` allows it. */
export const plateTall = (large: boolean = PHONE.large): number => (large ? PLATE_TALL_LARGE : PLATE_TALL);

/** The plate's picture, drawn at the size it is laid: glass, rim (bright where `lit`), and a hold's `share` traced
 *  round it from its top's middle. */
export function platePicture(lit: boolean, share: number | null = null): Picture {
  const steps = share === null ? -1 : Math.round(share * 24);
  return {
    key: `phone plate ${lit} ${steps}`,
    source: {
      draw: (context, across, down) => {
        const line = Math.max(2, Math.round(down / 22));
        const radius = down / 2 - line;
        const pill = () => {
          context.beginPath();
          context.moveTo(down / 2, line);
          context.lineTo(across - down / 2, line);
          context.arc(across - down / 2, down / 2, radius, -Math.PI / 2, Math.PI / 2);
          context.lineTo(down / 2, down - line);
          context.arc(down / 2, down / 2, radius, Math.PI / 2, (Math.PI * 3) / 2);
          context.closePath();
        };
        pill();
        context.fillStyle = lit ? 'rgba(52,40,20,0.78)' : 'rgba(8,9,12,0.62)';
        context.fill();
        context.lineWidth = line;
        context.strokeStyle = lit ? TONES.brassHi : TONES.brass;
        context.stroke();
        if (steps <= 0) return;
        // The hold's progress round the rim, as the Ship's disc traces its own.
        context.save();
        context.beginPath();
        context.moveTo(across / 2, down / 2);
        context.arc(across / 2, down / 2, across + down, -Math.PI / 2, -Math.PI / 2 + (steps / 24) * Math.PI * 2);
        context.closePath();
        context.clip();
        pill();
        context.lineWidth = line * 2;
        context.strokeStyle = TONES.brassHi;
        context.stroke();
        context.restore();
      },
    },
  };
}

/** A plate `tall` high holding `children` across its middle, `width` wide (its words' own where none); lit where
 *  offered first, a hold's `share` traced round it. */
export function plateNode(
  children: readonly Child[],
  tall: number,
  look: { readonly width?: number; readonly lit?: boolean; readonly share?: number | null } = {},
): Node {
  return {
    ...(look.width !== undefined && { width: look.width }),
    minHeight: tall,
    alignX: 'center',
    alignY: 'center',
    gap: 8,
    padding: [6, Math.round(tall / 2) - 4],
    picture: platePicture(look.lit ?? false, look.share ?? null),
    children: [...children],
  };
}
