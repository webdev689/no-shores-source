// The menu's hover card, floated beside the press it describes, kept on the screen and clear of the footer: the menu's
// and Inspect's.
import type { Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';

/** The hover card beside what it describes, kept on the screen and above the footer, whose keys stay readable. */
export function cardFloat(
  ui: Interface,
  card: { readonly beside: string; readonly content: () => Node },
  width: number,
  view: { readonly width: number; readonly height: number },
): Node | null {
  const near = ui.boxOf(card.beside);
  if (!near) return null;
  const gap = 10;
  // As last laid, so a card only as wide as its words stands as near as a full one.
  const height = ui.boxOf('gear-card')?.height ?? 0;
  const wide = ui.boxOf('gear-card')?.width ?? width;
  const right = near.x + near.width + gap;
  const left = right + wide + gap > view.width ? near.x - gap - wide : right;
  const floor = ui.boxOf('gear-foot')?.y ?? view.height;
  const top = Math.min(Math.max(gap, near.y), floor - height - gap);
  return {
    id: 'gear-card',
    // Measured once laid, it shows from the next frame, where it fits.
    opacity: height > 0 ? 1 : 0,
    // Where it must cover what it describes, the pointer stays on that, or the card would go and come each frame.
    through: true,
    float: { to: 'screen', x: Math.max(gap, left), y: Math.max(gap, top), z: 40 },
    children: [card.content()],
  };
}
