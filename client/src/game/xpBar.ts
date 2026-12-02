// The XP bar along the very foot of the view: very thin and gold, the whole width, no words and no figures. A near-
// black track a little seen through; the fill a gold running from brass to pale gold along it, a lighter line along
// its top, faint notches at each tenth, a soft bright point at its leading edge and a slow light passing along it.
// A gain eases the fill on and glows the stretch just gained; a level runs it to its end, flashes it and starts it
// again from the new share. The character's on land, the ship's at sea, in the same gold.
import { PHONE } from '../player/phone.ts';
import { faded, type Pen, paintBox, span } from '../combat/barDraw.ts';
import { TONES } from '../plus/tones.ts';
import type { Node, Picture } from '../ui/node.ts';
import type { Box } from '../ui/quads.ts';

/** How tall the bar stands at 1080 pixels of view, and at least. */
const TALL = { at1080: 3, least: 2 } as const;
/** How long the fill eases to a new share, the gain's glow fades and a level's flash lasts, seconds. */
const EASE_S = 0.6;
const GLOW_S = 1;
const FLASH_S = 0.45;
/** The passing light: how often it passes, how long it takes along the fill, and how wide it is, CSS pixels. */
const PASS_EVERY_S = 8;
const PASS_S = 1.8;
const PASS_WIDE = 140;

/** The bar's height in a view `height` CSS pixels tall, as the interface scales. */
export const barTall = (height: number): number => Math.max(TALL.least, Math.round((TALL.at1080 * height) / 1080));

/** The fill's gold along the whole bar, from brass to pale gold. */
const FILL: Picture = {
  key: 'xp bar fill',
  source: {
    draw: (pen, width, height) => {
      const gold = pen.createLinearGradient(0, 0, width, 0);
      gold.addColorStop(0, TONES.brass);
      gold.addColorStop(0.5, TONES.brassHi);
      gold.addColorStop(1, '#f8e7b6');
      pen.fillStyle = gold;
      pen.fillRect(0, 0, width, height);
    },
  },
};
/** The leading point: a soft light rising from the bar's foot at its leading edge, all of it on the screen. */
const POINT: Picture = {
  key: 'xp bar point',
  source: {
    draw: (pen, width, height) => {
      const light = pen.createRadialGradient(width / 2, width, 0, width / 2, width, width / 2);
      light.addColorStop(0, 'rgba(255,248,224,0.95)');
      light.addColorStop(0.35, 'rgba(255,240,200,0.45)');
      light.addColorStop(1, 'rgba(255,240,200,0)');
      pen.setTransform(1, 0, 0, height / width, 0, 0);
      pen.fillStyle = light;
      pen.fillRect(0, 0, width, width);
    },
  },
};
/** The passing light: soft, bright in its middle. */
const PASSING: Picture = {
  key: 'xp bar passing',
  source: {
    draw: (pen, width, height) => {
      const light = pen.createRadialGradient(width / 2, width / 2, 0, width / 2, width / 2, width / 2);
      light.addColorStop(0, 'rgba(255,248,224,0.5)');
      light.addColorStop(1, 'rgba(255,248,224,0)');
      pen.setTransform(1, 0, 0, height / width, 0, 0);
      pen.fillStyle = light;
      pen.fillRect(0, 0, width, width);
    },
  },
};

/** Where two boxes overlap; none where they do not. */
function overlap(one: Box, other: Box): Box | null {
  const [left, top] = [Math.max(one.x, other.x), Math.max(one.y, other.y)];
  const right = Math.min(one.x + one.width, other.x + other.width);
  const bottom = Math.min(one.y + one.height, other.y + other.height);
  return right > left && bottom > top ? { x: left, y: top, width: right - left, height: bottom - top } : null;
}

/** The bar kept across frames: whose it is, the share drawn and the one it eases to, the stretch glowing, and a
 *  level's run: the fill runs to its end, flashes there across the whole bar, then starts again from the share after
 *  (none for a bar that then stands full). */
export class XpBar {
  private kind: string | null = null;
  private target = 0;
  private ease = { from: 0, to: 0, age: EASE_S };
  private glow = { from: 0, to: 0, age: GLOW_S };
  private flashAge = FLASH_S;
  private run: 'none' | 'running' | 'flashing' = 'none';
  private after = 0;
  private still = false;
  private time = 0;

  /** The share drawn now, 0 to 1. */
  get share(): number {
    const { from, to, age } = this.ease;
    const done = Math.min(1, age / EASE_S);
    return from + (to - from) * (1 - (1 - done) ** 3);
  }

  /** Hears `kind`'s bar at `share`, `still` where it stands full and unmoving, `rose` on the frame its level rose. */
  set(kind: string, share: number, still: boolean, rose: boolean): void {
    this.still = still;
    if (kind !== this.kind) {
      [this.kind, this.target, this.run] = [kind, share, 'none'];
      this.ease = { from: share, to: share, age: EASE_S };
      this.glow = { from: 0, to: 0, age: GLOW_S };
      return;
    }
    if (rose) {
      if (this.run === 'none') this.towards(1);
      [this.target, this.after] = [share, share];
      this.run = this.run === 'flashing' ? 'flashing' : 'running';
    } else if (this.run !== 'none') [this.target, this.after] = [share, share];
    else if (share !== this.target) {
      if (share > this.target) this.towards(share);
      else this.ease = { from: share, to: share, age: EASE_S };
      this.target = share;
    }
  }

  /** Steps the bar on `seconds`: a fill run to its end flashes and starts again from the share after. */
  frame(seconds: number): void {
    this.time += seconds;
    [this.ease.age, this.glow.age, this.flashAge] = [
      this.ease.age + seconds,
      this.glow.age + seconds,
      this.flashAge + seconds,
    ];
    if (this.run === 'running' && this.ease.age >= EASE_S) [this.run, this.flashAge] = ['flashing', 0];
    else if (this.run === 'flashing' && this.flashAge >= FLASH_S) {
      this.run = 'none';
      // A bar that then stands full (a ship come to its last XP level) stays full; any other starts from nothing.
      if (this.after >= 1) this.ease = { from: 1, to: 1, age: EASE_S };
      else {
        this.ease = { from: 0, to: 0, age: EASE_S };
        this.towards(this.after);
      }
    }
  }

  /** Eases from the share drawn to `share`, the stretch between glowing. */
  private towards(share: number): void {
    const from = this.share;
    this.ease = { from, to: share, age: 0 };
    this.glow = { from, to: share, age: 0 };
  }

  /** The bar across the foot of a view `view` CSS pixels; its passing light held under reduced motion. */
  node(view: { readonly width: number; readonly height: number }, still: boolean): Node {
    const tall = barTall(view.height);
    // A phone's keeps inside the safe area (`PHONE.safe`): under a notch, between rounded corners.
    const { top, left, right } = PHONE.on ? PHONE.safe : { top: 0, left: 0, right: 0 };
    return {
      id: 'xp-bar',
      width: view.width - left - right,
      height: tall,
      through: true,
      label: '',
      // On a phone along the top, so nothing stands under the stick's zone at its foot.
      float: PHONE.on ? { to: 'screen', x: left, y: top } : { to: 'screen', anchor: [0, 1], at: [0, 1] },
      draw: (ui, box, scale, clip, fade) => this.draw({ ui, box, scale, clip, fade }, still),
    };
  }

  private draw(pen: Pen, motionHeld: boolean): void {
    const { box, scale } = pen;
    const share = this.share;
    paintBox(pen, box, 'rgba(6,7,9,0.62)');
    const filled = overlap(span(pen, 0, share), pen.clip);
    const notches = (css: string, from: number, to: number) => {
      for (let tenth = 1; tenth < 10; tenth += 1)
        if (tenth / 10 > from && tenth / 10 < to)
          paintBox(pen, { ...span(pen, tenth / 10, 1), width: Math.max(1, scale) }, css);
    };
    notches('rgba(243,207,134,0.3)', share, 1);
    // A level's flash, across the whole bar, the fill standing at its end.
    const flashing = this.run === 'flashing' ? 1 - this.flashAge / FLASH_S : 0;
    if (!filled) return;
    pen.ui.picture(FILL, box, filled, pen.fade);
    paintBox(pen, { ...filled, height: Math.max(1, Math.round(scale)) }, 'rgba(255,244,214,0.75)');
    notches('rgba(40,26,8,0.6)', 0, share);
    const glowing = 1 - this.glow.age / GLOW_S;
    if (glowing > 0)
      paintBox(pen, span(pen, this.glow.from, Math.min(this.glow.to, share)), faded('#fff6dc', 0.85 * glowing));
    if (flashing > 0) paintBox(pen, box, faded('#fffaf0', 0.7 * flashing));
    if (!motionHeld && !this.still) {
      const passed = (this.time % PASS_EVERY_S) / PASS_S;
      const wide = PASS_WIDE * scale;
      if (passed < 1) {
        const spot = box.x - wide / 2 + (filled.width + wide) * passed;
        pen.ui.picture(PASSING, { x: spot - wide / 2, y: box.y, width: wide, height: box.height }, filled, pen.fade);
      }
    }
    // The leading point, a soft light rising from the bar's foot, unless it stands full.
    if (share < 1) {
      const [wide, high] = [box.height * 14, box.height * 5];
      const spot = {
        x: box.x + box.width * share - wide / 2,
        y: box.y + box.height - high,
        width: wide,
        height: high,
      };
      pen.ui.picture(POINT, spot, pen.clip, pen.fade);
    }
  }
}
