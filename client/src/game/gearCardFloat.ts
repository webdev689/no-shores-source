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
  const gap = 8;
  // As last laid, so a card only as wide as its words stands as near as a full one.
  const height = ui.boxOf('gear-card')?.height ?? 0;
  const wide = ui.boxOf('gear-card')?.width ?? width;
  const floor = ui.boxOf('gear-foot')?.y ?? view.height;
  const { x, y } = cardPlace(near, { width: wide, height }, { width: view.width, height: floor }, gap);
  return {
    id: 'gear-card',
    // Measured once laid, it shows from the next frame, where it fits.
    opacity: height > 0 ? 1 : 0,
    // Where it must cover what it describes, the pointer stays on that, or the card would go and come each frame.
    through: true,
    float: { to: 'screen', x, y, z: 40 },
    children: [card.content()],
  };
}

/** Where a card `card` big stands beside the box `near` inside `room` (the screen down to the footer): right of it,
 *  else left of it, its top at the box's; where neither side holds it whole, under the box, else over it, so it never
 *  covers what it describes while there is room anywhere. */
export function cardPlace(
  near: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
  card: { readonly width: number; readonly height: number },
  room: { readonly width: number; readonly height: number },
  gap: number,
): { readonly x: number; readonly y: number } {
  const keptY = (top: number) => Math.max(gap, Math.min(top, room.height - card.height - gap));
  const keptX = (left: number) => Math.max(gap, Math.min(left, room.width - card.width - gap));
  const right = near.x + near.width + gap;
  if (right + card.width + gap <= room.width) return { x: right, y: keptY(near.y) };
  const left = near.x - gap - card.width;
  if (left >= gap) return { x: left, y: keptY(near.y) };
  const below = near.y + near.height + gap;
  if (below + card.height + gap <= room.height) return { x: keptX(near.x), y: below };
  const above = near.y - gap - card.height;
  if (above >= gap) return { x: keptX(near.x), y: above };
  return { x: keptX(right), y: keptY(near.y) };
}
