// The heads-up display's small drawn parts, shared by its pieces: the kit's header, footer, rule and rail bands (which
// `ui/paint.ts` leaves to the parts that draw them), a key on its keycap, words over the world, a press of the display,
// and a value that eases to each new one it is set to, as a CSS transition does.
import { edged } from '../combat/barDraw.ts';
import { iconNode, isMouse } from './keyIcons.ts';
import { padIconNode } from './padIcons.ts';
import { boundCap } from './controls.ts';
import { TONES } from '../plus/tones.ts';
import type { Drawing, Node, Text } from '../ui/node.ts';
import { colourOf } from '../ui/quads.ts';
import type { Interface } from '../ui/ui.ts';

/** Several drawings, one after another. */
export const drawings =
  (...all: readonly (Drawing | null | undefined | false)[]): Drawing =>
  (ui, box, scale, clip, shown) => {
    for (const one of all) if (one) one(ui, box, scale, clip, shown);
  };

/** Fills a strip of the box: `top` CSS pixels down, `height` tall (negative tops count from the foot). */
export const strip =
  (top: number, height: number, colour: string, fade = 1): Drawing =>
  (ui, box, scale, clip, shown) => {
    const [red, green, blue, alpha] = colourOf(colour);
    const y = top >= 0 ? box.y + top * scale : box.y + box.height + top * scale;
    const tone = [red, green, blue, alpha * fade * shown] as const;
    ui.quads.add({ x: box.x, y, width: box.width, height: height * scale }, tone, clip);
  };

/** The kit's header band: a faint lit ground, an outline along its foot and a groove under that. */
export const header = (fade = 1): Partial<Node> => ({
  fill: 'rgba(255,255,255,0.035)',
  draw: drawings(strip(0, 1, 'rgba(255,255,255,0.05)', fade), strip(-1, 1, TONES.outline, fade)),
});

/** The kit's rule along a foot: a dark line, the groove's light under it left to the next part's top. */
export const ruleUnder = (fade = 1): Drawing => strip(-1, 1, 'rgba(5,6,8,0.6)', fade);

/** The kit's footer band: a shaded ground under an outline with a groove under it. */
export const footer = (): Partial<Node> => ({
  fill: 'rgba(0,0,0,0.2)',
  draw: drawings(strip(0, 1, TONES.outline), strip(1, 1, TONES.groove)),
});

/** The kit's rail: an upright engraved down the left, a dark line with a lit one inside it. */
export const rail = (): Drawing =>
  drawings(edged(['', '', '', 'rgba(5,6,8,0.75)']), (ui, box, scale, clip, shown) =>
    ui.quads.add({ ...box, x: box.x + scale, width: scale }, [163 / 255, 152 / 255, 128 / 255, 0.13 * shown], clip),
  );

/** Words as the display writes them over the world: its ink, a hard shadow a step down and right. */
export const said = (words: string, more: Omit<Text, 'words'> = {}): Node => ({
  text: { words, colour: TONES.ink, edge: 'shadow', edgeColour: '#000', ...more },
});

/** The pad's button `name` drawn (`padIcons.ts`), its icon at `icon` (`padIconNode`'s size) beside words at `size`:
 *  two pressed together side by side with a plus between them, one held with the word after it. */
export function padCap(name: string, size: number, icon = size): Node {
  const held = name.endsWith(' hold');
  const button = held ? name.slice(0, -' hold'.length) : name;
  const words = (text: string): Node => ({ text: { words: text, size, colour: TONES.ink, edge: 'halo', wrap: false } });
  const parts = button
    .split('+')
    .flatMap((one, place) => [...(place > 0 ? [words('+')] : []), padIconNode(one, icon) ?? words(one)]);
  if (parts.length === 1 && !held) return parts[0] ?? words(button);
  return { gap: 2 * size, alignY: 'center', children: [...parts, ...(held ? [words('hold')] : [])] };
}

/** A key on its keycap, its words at `size`: square and bevelled as the kit's stone is, its foot deeper; an arrow key
 *  drawn on its cap, the mouse's button drawn as the mouse and the pad's as the pad's, with no cap. */
export function keycap(key: string, size = 1): Node {
  if (key.startsWith('pad:')) return padCap(key.slice('pad:'.length), size);
  const icon = iconNode(key, size);
  if (icon && isMouse(key)) return icon;
  return {
    minWidth: 30,
    padding: [2, 6, 4, 6],
    fill: '#16181d',
    alignX: 'center',
    alignY: 'center',
    draw: edged(['#6d6252', '#231e18', '#231e18', '#6d6252'], [1, 1, 2, 1]),
    children: [icon ?? { text: { words: key, size, colour: '#efe8d6', wrap: false } }],
  };
}

/** The cap of the key or button that moves a line of the dialogue box on, as the player last played: the prompt to
 *  continue's (`dialogue.ts`). */
export const continueCap = (): Node | null => {
  const cap = boundCap('continue');
  return cap === '' ? null : keycap(cap);
};

/** A key that is no word as it stands on a bar's keycap, each texel `texel` pixels: the mouse with its button lit in
 *  brass, an arrow, or the pad's button (`pad:` before its name), as the key strip draws them; null for a key the cap
 *  writes in words. */
export function capFace(key: string, texel: number): Node | null {
  if (key.startsWith('pad:')) return padIconNode(key.slice('pad:'.length), texel, true);
  return iconNode(key, texel, true);
}

/** A press of the display, in its role, its words at `size`: once pressed it lets go of focus, so Space or Enter, which
 *  the game itself answers, never presses it again. */
export function hudPress(
  ui: Interface,
  id: string,
  words: string,
  run: () => void,
  more: {
    readonly role?: 'button' | 'primary';
    readonly disabled?: boolean;
    readonly size?: number;
  } & Partial<Node> = {},
): Node {
  const { role = 'button', disabled = false, size = 1, ...rest } = more;
  if (ui.clicked(id) && !disabled) {
    ui.focusOn(null);
    run();
  }
  return {
    id,
    press: true,
    role,
    disabled,
    label: words,
    padding: [9, 16],
    alignY: 'center',
    ...rest,
    // The page ran a press's spaces together; its label keeps them as written.
    children: [{ text: { words: words.replace(/ +/g, ' '), size, edge: 'shadow', edgeColour: '#000', wrap: false } }],
  };
}

/** A value that eases to each new value it is set to over `seconds`, as a CSS transition does from wherever it
 *  stood. */
export class Tween {
  private from: number;
  private to: number;
  private since = Number.NEGATIVE_INFINITY;
  private readonly seconds: number;
  private length: number;
  private readonly ease: (share: number) => number;

  constructor(value: number, seconds: number, ease: (share: number) => number) {
    [this.from, this.to, this.seconds, this.length, this.ease] = [value, value, seconds, seconds, ease];
  }

  /** Sets where it goes, from where it stands `now` (seconds), taking `seconds` (its own unless said). */
  set(value: number, now: number, seconds = this.seconds): void {
    if (value === this.to) return;
    this.from = this.value(now);
    this.to = value;
    this.since = now;
    this.length = seconds;
  }

  /** Where it stands `now`; still, it stands at once where it goes. */
  value(now: number, still = false): number {
    if (still) return this.to;
    const share = Math.min(1, Math.max(0, (now - this.since) / this.length));
    return this.from + (this.to - this.from) * this.ease(share);
  }
}
