// What a phone draws where the gesture finger lands, so each gesture is seen to be heard and told apart at a glance: a
// tap's thin quick ring, widening as it fades over a quarter second; a swipe's bright streak along its way, edged dark
// so it shows on grass and sand, fading as quickly; and on foot and in a sea fight a hold's heavier brass ring that
// fills from its middle as the guard rises or the guns come to bear, standing while it is held. Under reduced motion
// each stands at its full size and only fades. Each is one picture drawn once at a fixed size and scaled, so no size
// makes a new one.
import type { Context } from '../player/binds.ts';
import { motionReduced } from '../plus/kit.ts';
import { TONES } from '../plus/tones.ts';
import type { Spot, TouchRead, Way } from '../player/touch.ts';
import type { Node, Picture } from '../ui/node.ts';

/** How long a tap's ring and a swipe's streak last, seconds; a tap ring's side as it lands and as it fades, a swipe's
 *  streak's length and a hold's ring's side, CSS px; how long a hold's ring takes to rise. */
export const GESTURE = { tapS: 0.25, swipeS: 0.22, tapFrom: 26, tapTo: 46, streak: 64, hold: 64, riseS: 0.12 } as const;
/** How strong each mark stands as it is made. */
const STRONG = 0.85;
/** The marks' colours: the tap's pale line, the hold's brass and its fill, the swipe's head, and the dark edge under
 *  each line. */
export const MARK_INK = {
  pale: '#f4e8c8',
  hold: TONES.brassHi,
  fill: 'rgba(243,207,134,0.35)',
  streak: '#fffaf0',
  edge: 'rgba(0,0,0,0.6)',
} as const;
/** How many texels a mark's picture is drawn at, across. */
const TEXELS = 128;

/** A mark made at `at` (seconds): a tap's where it lifted, or a swipe's from where it began and its way (x right, y
 *  up). */
interface Made {
  readonly kind: 'tap' | 'swipe';
  readonly spot: Spot;
  readonly way: Way;
  readonly at: number;
}

/** A ring drawn once and scaled: its line `share` of its side wide, `colour` over the dark edge. */
const ringPicture = (key: string, share: number, colour: string): Picture => ({
  key,
  pixel: { width: TEXELS, height: TEXELS },
  source: {
    draw: (context, width, height) => {
      const line = width * share;
      context.beginPath();
      context.arc(width / 2, height / 2, width / 2 - line * 1.5, 0, Math.PI * 2);
      context.lineWidth = line * 2.5;
      context.strokeStyle = MARK_INK.edge;
      context.stroke();
      context.lineWidth = line;
      context.strokeStyle = colour;
      context.stroke();
    },
  },
});

const TAP = ringPicture('phone tap ring', 0.06, MARK_INK.pale);
const HOLD = ringPicture('phone hold ring', 0.08, MARK_INK.hold);
/** The hold's fill, a disc drawn once and scaled up from the middle as the guard rises. */
const HOLD_FILL: Picture = {
  key: 'phone hold ring fill',
  pixel: { width: TEXELS, height: TEXELS },
  source: {
    draw: (context, width, height) => {
      context.beginPath();
      context.arc(width / 2, height / 2, width / 2, 0, Math.PI * 2);
      context.fillStyle = MARK_INK.fill;
      context.fill();
    },
  },
};
/** A streak, pointing right, thin at its tail and full at its head, edged dark. */
const STREAK: Picture = {
  key: 'phone swipe',
  pixel: { width: TEXELS, height: TEXELS / 4 },
  source: {
    draw: (context, width, height) => {
      const middle = height / 2;
      context.beginPath();
      context.moveTo(width * 0.03, middle);
      context.lineTo(width * 0.88, middle * 0.35);
      context.lineTo(width * 0.97, middle);
      context.lineTo(width * 0.88, middle * 1.65);
      context.closePath();
      const lit = context.createLinearGradient(0, 0, width, 0);
      lit.addColorStop(0, 'rgba(255,250,240,0)');
      lit.addColorStop(0.45, MARK_INK.streak);
      lit.addColorStop(1, MARK_INK.streak);
      context.lineWidth = Math.max(2, height * 0.12);
      context.strokeStyle = MARK_INK.edge;
      context.stroke();
      context.fillStyle = lit;
      context.fill();
    },
  },
};

/** The gesture finger's marks, kept from frame to frame. */
export class GestureMarks {
  private made: Made[] = [];
  /** Where a hold's ring stands and when it began, while one is held on foot. */
  private hold: { readonly spot: Spot; readonly at: number } | null = null;
  private now = 0;

  /** This frame's touches `read` at `now` (seconds) where the player plays (`where`): none drawn where nothing of the
   *  game's is played. */
  frame(read: TouchRead, where: Context | null, now: number): void {
    this.now = now;
    this.made = this.made.filter((mark) => now - mark.at < (mark.kind === 'tap' ? GESTURE.tapS : GESTURE.swipeS));
    if (where === null || where === 'menu' || where === 'dead' || where === 'talk') {
      [this.made, this.hold] = [[], null];
      return;
    }
    if (read.tap) this.made.push({ kind: 'tap', spot: read.tap, way: { x: 0, y: 0 }, at: now });
    const begun = read.from ?? read.lifted;
    if (read.swipe && begun) this.made.push({ kind: 'swipe', spot: begun, way: read.swipe, at: now });
    // A hold's ring on foot (the guard) and in a sea fight (the guns brought to bear), where the finger holds.
    if ((where === 'foot' || where === 'fight') && read.holding && read.from)
      this.hold ??= { spot: read.from, at: now };
    else this.hold = null;
  }

  /** The marks as nodes over a view `inward` interface pixels to a CSS pixel. */
  nodes(inward = 1): Node[] {
    const still = motionReduced();
    const marks: Node[] = this.made.map((mark) => {
      const age = this.now - mark.at;
      if (mark.kind === 'tap') {
        const share = Math.min(1, age / GESTURE.tapS);
        const grown = still ? 1 : share;
        const side = Math.round((GESTURE.tapFrom + (GESTURE.tapTo - GESTURE.tapFrom) * grown) * inward);
        return markNode(TAP, side, side, mark.spot, inward, STRONG * (1 - share));
      }
      const share = Math.min(1, age / GESTURE.swipeS);
      const length = Math.round(GESTURE.streak * inward);
      // Its middle half a streak along the way from where it began; turned as the way goes, the screen's y down.
      const middle = {
        x: mark.spot.x + (mark.way.x * GESTURE.streak) / 2,
        y: mark.spot.y - (mark.way.y * GESTURE.streak) / 2,
      };
      const turn = (Math.atan2(-mark.way.y, mark.way.x) * 180) / Math.PI;
      return markNode(STREAK, length, Math.round(16 * inward), middle, inward, 1 - share, turn);
    });
    if (this.hold) {
      const rise = still ? 1 : Math.min(1, (this.now - this.hold.at) / GESTURE.riseS);
      const side = Math.round(GESTURE.hold * inward);
      const filled = Math.max(1, Math.round(side * rise * 0.8));
      marks.push(
        markNode(HOLD_FILL, filled, filled, this.hold.spot, inward, STRONG),
        markNode(HOLD, side, side, this.hold.spot, inward, STRONG),
      );
    }
    return marks;
  }
}

/** `picture` laid `width` by `height` centred on `spot` (CSS px), `strength` opaque, turned `turn` degrees; it takes
 *  no finger. */
function markNode(
  picture: Picture,
  width: number,
  height: number,
  spot: Spot,
  inward: number,
  strength: number,
  turn = 0,
): Node {
  return {
    width,
    height,
    through: true,
    opacity: Math.max(0, strength),
    picture: turn ? { ...picture, turn } : picture,
    float: { to: 'screen', anchor: [0.5, 0.5], x: Math.round(spot.x * inward), y: Math.round(spot.y * inward), z: 1 },
  };
}
