// The fades that say a phone's window holds more than it shows: at the foot of what scrolls up and down where more runs
// on below, and at its head once scrolled; at either end of a row that scrolls across where more runs on that way.
// Each is laid from where the scrolled node and what it holds stood last frame, so it lags a frame behind a scroll. And
// a strip turned to the press chosen in it.
import type { Child } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { colourOf } from '../ui/quads.ts';
import { INK } from './gearNodes.ts';

/** How deep a fade runs into what scrolls, px, and in how many steps. */
export const FADE_PX = 24;
const STEPS = 6;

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
    // In held steps, as the interface's bands fade: the window's ground deepening toward the edge.
    draw: (ui, box, scale, clip, fade) => {
      const [red, green, blue] = colourOf(INK.ground);
      for (let step = 0; step < STEPS; step++) {
        const share = (step + 1) / STEPS;
        const deep = far ? share : 1 - share + 1 / STEPS;
        const band = across
          ? { x: box.x + (step * box.width) / STEPS, y: box.y, width: box.width / STEPS, height: box.height }
          : { x: box.x, y: box.y + (step * box.height) / STEPS, width: box.width, height: box.height / STEPS };
        ui.quads.add(band, [red, green, blue, deep * fade], clip);
      }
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

/** Each strip's tab last brought whole into view, and the strip's width as then laid. */
const turned = new Map<string, { shows: string; wide: number }>();

/** Turns the row `strip` that scrolls across to the press `chosen` as it is chosen, until it stands whole in view (the
 *  strip's own width settling as the page is laid), and again where the strip is laid at another width; the finger
 *  scrolls it freely between. */
export function turnStrip(ui: Interface, strip: string, chosen: string | null): void {
  const [room, picked] = [ui.boxOf(strip), chosen ? ui.boxOf(chosen) : null];
  const was = turned.get(strip);
  const now = !room || !was || was.wide !== room.width ? { shows: '', wide: room?.width ?? 0 } : was;
  turned.set(strip, now);
  if (!chosen || chosen === now.shows || !room || !picked) return;
  const [before, after] = [room.x - picked.x, picked.x + picked.width - (room.x + room.width)];
  if (before > 0 || after > 0) ui.scrollBy(strip, before > 0 ? -before : after);
  else now.shows = chosen;
}
