// What a phone draws where the gesture finger lands, so each gesture is seen to be heard: a tap's small ring, widening
// as it fades over a quarter second; a swipe's short streak along its way, fading as quickly; and on foot and in a sea
// fight a hold's ring as the guard rises or the guns come to bear, standing while it is held. Light and quick, lines only, so a foe under one still shows.
import type { Context } from '../player/binds.ts';
import type { Spot, TouchRead, Way } from '../player/touch.ts';
import type { Node } from '../ui/node.ts';

/** How long a tap's ring and a swipe's streak last, seconds; a tap ring's side as it lands and as it fades, a swipe's
 *  streak's length and a hold's ring's side, CSS px; how long a hold's ring takes to rise. */
export const GESTURE = { tapS: 0.25, swipeS: 0.22, tapFrom: 26, tapTo: 46, streak: 64, hold: 64, riseS: 0.12 } as const;
/** How strong each mark stands as it is made. */
const STRONG = 0.85;
const PALE = '#f4e8c8';

/** A mark made at `at` (seconds): a tap's where it lifted, or a swipe's from where it began and its way (x right, y
 *  up). */
interface Made {
  readonly kind: 'tap' | 'swipe';
  readonly spot: Spot;
  readonly way: Way;
  readonly at: number;
}

const svgOf = (width: number, height: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;

/** A thin ring `side` across, its line pale over a dark edge. */
const ringSvg = (side: number) =>
  svgOf(
    side,
    side,
    `<circle cx="${side / 2}" cy="${side / 2}" r="${side / 2 - 3}" fill="none" stroke="rgba(0,0,0,0.45)" stroke-width="4"/>` +
      `<circle cx="${side / 2}" cy="${side / 2}" r="${side / 2 - 3}" fill="none" stroke="${PALE}" stroke-width="2"/>`,
  );

/** A streak `length` long, pointing right, thin at its tail and full at its head. */
const streakSvg = (length: number) =>
  svgOf(
    length,
    12,
    `<defs><linearGradient id="g"><stop offset="0" stop-color="${PALE}" stop-opacity="0"/>` +
      `<stop offset="1" stop-color="${PALE}" stop-opacity="1"/></linearGradient></defs>` +
      `<path d="M2 6 L${length - 6} 2.5 L${length - 2} 6 L${length - 6} 9.5 Z" fill="url(#g)"/>`,
  );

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
    const marks: Node[] = this.made.map((mark) => {
      const age = this.now - mark.at;
      if (mark.kind === 'tap') {
        const share = Math.min(1, age / GESTURE.tapS);
        const side = Math.round((GESTURE.tapFrom + (GESTURE.tapTo - GESTURE.tapFrom) * share) * inward);
        return markNode('phone tap ring', ringSvg(side), side, side, mark.spot, inward, STRONG * (1 - share));
      }
      const share = Math.min(1, age / GESTURE.swipeS);
      const length = Math.round(GESTURE.streak * inward);
      // Its middle half a streak along the way from where it began; turned as the way goes, the screen's y down.
      const middle = {
        x: mark.spot.x + (mark.way.x * GESTURE.streak) / 2,
        y: mark.spot.y - (mark.way.y * GESTURE.streak) / 2,
      };
      const turn = (Math.atan2(-mark.way.y, mark.way.x) * 180) / Math.PI;
      return markNode(
        'phone swipe',
        streakSvg(length),
        length,
        12 * inward,
        middle,
        inward,
        STRONG * (1 - share),
        turn,
      );
    });
    if (this.hold) {
      const rise = Math.min(1, (this.now - this.hold.at) / GESTURE.riseS);
      const side = Math.round(GESTURE.hold * (0.6 + 0.4 * rise) * inward);
      marks.push(markNode('phone hold ring', ringSvg(side), side, side, this.hold.spot, inward, STRONG * 0.8));
    }
    return marks;
  }
}

/** A picture `width` by `height` centred on `spot` (CSS px), `strength` opaque, turned `turn` degrees; it takes no
 *  finger. */
function markNode(
  key: string,
  svg: string,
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
    picture: { key: `${key} ${width}`, source: { svg }, ...(turn ? { turn } : {}) },
    float: { to: 'screen', anchor: [0.5, 0.5], x: Math.round(spot.x * inward), y: Math.round(spot.y * inward), z: 1 },
  };
}
