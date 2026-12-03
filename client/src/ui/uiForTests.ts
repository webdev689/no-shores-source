// An interface over a renderer that lays quads and measures words with a face of square glyphs, and nothing else: for
// tests of what a screen builds, presses and lays, without a GPU.
import { glyphDrawn } from './glyphs.ts';
import { layout } from './layout.ts';
import type { Child, Laid, Node } from './node.ts';
import { QuadList } from './quads.ts';
import { type Face, widthOf } from './text.ts';
import { Interface, type UiEvent } from './ui.ts';
import type { UiRenderer } from './uiRenderer.ts';

const block = glyphDrawn({ rows: ['##', '##'], advance: 600 });
export const FAKE_FACE: Face = { glyph: () => block };

/** An interface `width` by `height` CSS pixels, at a scale of 1, that draws nothing. */
export function fakeInterface(
  width = 1280,
  height = 720,
): { ui: Interface; step: (root: Node | (() => Node), events?: UiEvent[], seconds?: number) => void } {
  const renderer = {
    face: FAKE_FACE,
    quads: new QuadList(),
    tileTexels: () => null,
    glyphTexels: () => null,
    picture: () => undefined,
    measure: (words: string, size: number) => widthOf(FAKE_FACE, words, size),
  } as unknown as UiRenderer;
  const ui = new Interface(renderer);
  ui.speak = () => undefined;
  /** A frame as the game runs one: the events heard, then the tree built (when `root` builds it) and drawn. */
  const step = (root: Node | (() => Node), events: UiEvent[] = [], seconds = 1 / 60) => {
    ui.frame({ width, height, scale: 1 }, events, seconds);
    ui.draw(typeof root === 'function' ? root() : root);
  };
  // A first frame, so the view's size is known to what builds before it draws.
  ui.frame({ width, height, scale: 1 }, [], 0);
  return { ui, step };
}

/** `root` laid over a view `width` by `height`. */
export const laidOf = (root: Node, width = 1280, height = 720): Laid[] =>
  layout(root, { x: 0, y: 0, width, height }, { face: FAKE_FACE, scrollOf: () => 0 });

/** The words of every laid node, joined, in drawing order. */
export const wordsOf = (laid: readonly Laid[]): string[] =>
  laid.flatMap((each) => {
    const words = each.node.text?.words;
    if (words === undefined) return [];
    return [typeof words === 'string' ? words : words.map((span) => span.words).join('')];
  });

/** The laid node with `id`. */
export const laidWith = (laid: readonly Laid[], id: string): Laid | undefined =>
  laid.find((each) => each.node.id === id);

/** Every node of a tree as built, before it is laid. */
export const nodesOf = (node: Child): Node[] => (node ? [node, ...(node.children ?? []).flatMap(nodesOf)] : []);

/** The words of every node of a tree as built, in order. */
export const wordsIn = (node: Child): string[] =>
  nodesOf(node).flatMap((each) => {
    const words = each.text?.words;
    if (words === undefined) return [];
    return [typeof words === 'string' ? words : words.map((span) => span.words).join('')];
  });

/** The node of a tree as built with `id`. */
export const byId = (node: Child, id: string): Node | undefined => nodesOf(node).find((each) => each.id === id);

/** What a phone gets wrong in `laid` over a view `width` by `height`: a press less than `thumbs` across or down, or
 *  anything shown past the view's edges outside a list that scrolls. Each named by its id or its words. */
export function phoneMisfits(laid: readonly Laid[], width: number, height: number, thumbs = 44): string[] {
  const scrolled = (each: Laid | null): boolean => (each ? Boolean(each.node.scroll) || scrolled(each.parent) : false);
  const inStrip = (each: Laid | null): boolean =>
    each ? each.node.scroll === 'across' || inStrip(each.parent) : false;
  const named = (each: Laid) => each.node.id ?? wordsOf([each])[0] ?? '(unnamed)';
  const found: string[] = [];
  for (const each of laid) {
    const { x, y, width: across, height: down } = each.box;
    if (across <= 0 || down <= 0) continue;
    const press = Boolean((each.node.press || each.node.field || each.node.focusable) && each.node.id);
    if (press && !each.node.disabled && (across < thumbs || down < thumbs))
      found.push(`${named(each)} is ${across} by ${down}`);
    const shown = press || each.node.text || each.node.picture || each.node.fill || each.node.role;
    // A list scrolls up and down, so what stands past the view's foot is reached; past its sides it is not, but in a
    // row that scrolls across.
    const sideways = (x < -0.5 || x + across > width + 0.5) && !inStrip(each.parent);
    const past = sideways || (!scrolled(each.parent) && (y < -0.5 || y + down > height + 0.5));
    if (shown && past) found.push(`${named(each)} stands past the view`);
  }
  return found;
}
