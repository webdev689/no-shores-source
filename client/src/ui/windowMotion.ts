// Windows unfold and fold, as Enhanced Plus's do. A window (a node marked `modal`, or one that `unfolds`) opens from a
// seam across its middle in whole steps, lit bright at first, while it and the world dimmed behind it fade in; once it
// goes, an afterimage of it as last drawn folds back to the seam over the game and takes no pointer, since what the
// input is read against is what was laid, never what is drawn. With motion reduced, only a short fade is left.
import { motionReduced } from '../plus/kit.ts';
import { type DrawState, drawLaid, type Moved } from './drawLaid.ts';
import { easeIn, easeOut } from './ease.ts';
import { meet } from './layout.ts';
import type { Laid } from './node.ts';
import type { Box } from './quads.ts';
import type { UiRenderer } from './uiRenderer.ts';

/** How long a window takes to unfold and to fold and in how many steps, and how long it fades with motion reduced. */
export const MOTION = {
  openS: 0.24,
  openSteps: 8,
  dimS: 0.18,
  shutS: 0.18,
  shutSteps: 6,
  stillOpenS: 0.12,
  stillShutS: 0.1,
} as const;
/** How far past its box the seam opens, CSS pixels, so the frame's bevel and shadow unfold with the window. */
const REACH = 24;

/** A window drawn this frame or last: its own entries, the world's dimming behind it, its box. */
interface Shown {
  readonly entries: readonly Laid[];
  readonly scrims: readonly Laid[];
  readonly box: Box;
}

const stepped = (share: number, steps: number) => Math.min(1, Math.floor(share * steps + 1e-9) / steps);
/** The value `share` of the way along keys of [share, value], straight between them. */
const along = (keys: readonly (readonly [number, number])[], share: number): number => {
  const after = Math.max(
    1,
    keys.findIndex(([key]) => key >= share),
  );
  const [from, low] = keys[after - 1] ?? [0, 1];
  const [to, high] = keys[after] ?? [1, 1];
  return low + ((high - low) * (share - from)) / (to - from);
};
const OPEN_BRIGHT = [
  [0, 1.9],
  [0.35, 1.25],
  [1, 1],
] as const;
const SHUT_BRIGHT = [
  [0, 1],
  [0.45, 1.3],
  [1, 1.9],
] as const;
const SHUT_FADE = [
  [0, 1],
  [0.45, 1],
  [1, 0.2],
] as const;

/** `box` cut to the band `open` of the way from its middle to its whole, `REACH` past it on each side. */
const band = (box: Box, open: number): Box => {
  const inset = box.height / 2 + (-REACH - box.height / 2) * open;
  return {
    x: box.x - REACH,
    y: box.y + inset,
    width: box.width + 2 * REACH,
    height: Math.max(0, box.height - 2 * inset),
  };
};

const isWindow = (each: Laid): boolean => !!each.node.id && !!(each.node.modal || each.node.unfolds);
const isScrim = (each: Laid | null): each is Laid => !!each && !!each.node.solid && !!each.node.fill;

/** Each window laid, by id: its entries (all it holds but the windows inside it, which are their own) and its scrim,
 *  the solid fill that holds it or stands beside it over the screen. */
function windowsOf(laid: readonly Laid[]): Map<string, Shown> {
  const shown = new Map<string, { entries: Laid[]; scrims: Laid[]; box: Box }>();
  if (!laid.some(isWindow)) return shown;
  const owner = new Map<Laid, Laid | null>();
  const ownerOf = (each: Laid | null): Laid | null => {
    if (!each) return null;
    if (!owner.has(each)) owner.set(each, isWindow(each) ? each : ownerOf(each.parent));
    return owner.get(each) ?? null;
  };
  for (const each of laid) {
    const window = ownerOf(each);
    const id = window?.node.id;
    if (!window || !id) continue;
    if (!shown.has(id)) {
      const beside = laid.filter((other) => other.parent === window.parent && other.node.float?.to === 'screen');
      const scrims = [window.parent, ...beside].filter((other) => isScrim(other) && other !== window) as Laid[];
      shown.set(id, { entries: [], scrims, box: window.box });
    }
    shown.get(id)?.entries.push(each);
  }
  return shown;
}

/** The windows' motion across frames: when each opened, and the afterimages of those gone. */
export class WindowMotion {
  private opened = new Map<string, number>();
  private last = new Map<string, Shown>();
  private readonly gone = new Map<string, Shown & { readonly since: number }>();

  /** Draws `laid` as `drawLaid` does, each window unfolding or folding as it opens or goes. */
  draw(ui: UiRenderer, laid: readonly Laid[], scale: number, state: DrawState): void {
    const [now, still] = [state.clock, motionReduced()];
    const shown = windowsOf(laid);
    const opened = new Map<string, number>();
    for (const id of shown.keys()) opened.set(id, this.opened.get(id) ?? now);
    for (const [id, was] of this.last) if (!shown.has(id)) this.gone.set(id, { ...was, since: now });
    for (const id of shown.keys()) this.gone.delete(id);
    [this.opened, this.last] = [opened, shown];
    const moved = new Map<Laid, Moved>();
    const move = (each: Laid, fade: number, open: number | null, bright: number, box: Box) =>
      moved.set(each, {
        clip: open === null ? each.clip : meet(each.clip, band(box, open)),
        fade: each.fade * fade,
        bright,
      });
    for (const [id, window] of shown) {
      const age = now - (opened.get(id) ?? now);
      const dim = easeOut(age / (still ? MOTION.stillOpenS : MOTION.dimS));
      if (dim >= 1 && (still || age >= MOTION.openS)) continue;
      const open = still ? null : stepped(age / MOTION.openS, MOTION.openSteps);
      for (const each of window.entries)
        move(each, dim, open, open === null ? 1 : along(OPEN_BRIGHT, open), window.box);
      for (const each of window.scrims) move(each, dim, null, 1, window.box);
    }
    const ghosts: Laid[] = [];
    for (const [id, window] of this.gone) {
      const age = now - window.since;
      const long = still ? MOTION.stillShutS : MOTION.shutS;
      if (age >= long) {
        this.gone.delete(id);
        continue;
      }
      const shut = stepped(age / long, MOTION.shutSteps);
      const fade = (1 - easeIn(age / long)) * (still ? 1 : along(SHUT_FADE, shut));
      for (const each of window.entries)
        move(each, fade, still ? null : 1 - shut, still ? 1 : along(SHUT_BRIGHT, shut), window.box);
      for (const each of window.scrims) move(each, fade, null, 1, window.box);
      ghosts.push(...window.scrims, ...window.entries);
    }
    // Afterimages stand at their own depth, over what is laid there now.
    const drawn = ghosts.length ? [...laid, ...ghosts].sort((one, two) => one.z - two.z) : laid;
    drawLaid(ui, drawn, scale, { ...state, motion: moved.size ? (each) => moved.get(each) : undefined });
  }
}
