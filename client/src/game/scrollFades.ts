// The fades that say a phone's window holds more than it shows: at the foot of what scrolls up and down where more runs
// on below, and at its head once scrolled; at either end of a row that scrolls across where more runs on that way.
// Each is laid from where the scrolled node and what it holds stood last frame, so it lags a frame behind a scroll.
import type { Child } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { INK } from './gearNodes.ts';

/** How deep a fade runs into what scrolls, px. */
export const FADE_PX = 24;

/** Which edge a fade stands at. */
type Edge = 'head' | 'foot' | 'start' | 'end';

/** A fade at `edge` of what holds it, the window's ground at the edge and clear inside, taking no finger. */
function fadeNode(id: string, edge: Edge): Child {
  const across = edge === 'start' || edge === 'end';
  const far = edge === 'foot' || edge === 'end';
  return {
    id: `${id}-fade-${edge}`,
    width: across ? FADE_PX : '100%',
    height: across ? '100%' : FADE_PX,
    through: true,
    float: {
      to: 'parent',
      anchor: far ? (across ? [1, 0] : [0, 1]) : [0, 0],
      at: far ? (across ? [1, 0] : [0, 1]) : [0, 0],
    },
    picture: {
      key: `scroll fade ${edge}`,
      source: {
        draw: (drawing, wide, tall) => {
          const [toX, toY] = across ? [wide, 0] : [0, tall];
          const fade = far
            ? drawing.createLinearGradient(0, 0, toX, toY)
            : drawing.createLinearGradient(toX, toY, 0, 0);
          fade.addColorStop(0, 'rgba(14,16,19,0)');
          fade.addColorStop(1, INK.ground);
          drawing.fillStyle = fade;
          drawing.fillRect(0, 0, wide, tall);
        },
      },
    },
  };
}

/** The fades for the node `id` that scrolls, holding `held` (its one child, or for a row its first and last): where
 *  what it holds runs past it on a side, a fade on that side. Floats, to be its siblings' or its own children. */
export function scrollFades(ui: Interface, id: string, held: readonly string[], across = false): Child[] {
  const room = ui.boxOf(id);
  const boxes = held.map((each) => ui.boxOf(each));
  const [first, last] = [boxes[0], boxes[boxes.length - 1]];
  if (!room || !first || !last) return [];
  const [start, end] = across
    ? [room.x - first.x, last.x + last.width - (room.x + room.width)]
    : [room.y - first.y, last.y + last.height - (room.y + room.height)];
  return [start > 1 && fadeNode(id, across ? 'start' : 'head'), end > 1 && fadeNode(id, across ? 'end' : 'foot')];
}
