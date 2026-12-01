// On a phone the notices, the quest tracker and, held upright, the place's name stand in one column at the right
// (`railOf`), one under another, so none covers another on a small view: held upright in the right half, clear of
// the stick's zone, and under the compass's column wherever that reaches across it, as it last stood.
import { arcOf, railOf } from '../player/phoneLayout.ts';
import type { Child, Node } from '../ui/node.ts';
import type { Box } from '../ui/quads.ts';
import type { Interface } from '../ui/ui.ts';

/** The compass's column's pieces, and the gap kept under them. */
const COLUMN = ['fight-compass', 'fight-banner', 'fight-boss', 'fight-target'] as const;
const GAP = 8;

/** How far down the compass's column reaches, as it last stood: its lowest piece's foot, 0 with none. */
export function columnBottom(ui: Interface): number {
  return Math.max(0, ...COLUMN.map((id) => ui.boxOf(id)).map((box) => (box ? box.y + box.height : 0)));
}

/** Each piece's height as it was last laid, by its name, for each interface: what a piece not laid now would take. */
const heights = new WeakMap<Interface, Map<string, number>>();

/** What stands under the rail that it never reaches down over, by id: the weapons and the use prompt. */
const FLOOR = ['fight-arms', 'hud:prompt'] as const;

/** `pieces` (each by its name, laid as it would float alone) in the rail of a view `ui` sizes, in their order; a piece
 *  that would reach down over the arc, the weapons or the use prompt is left out, and those after it, so the rail
 *  never covers them; none with none to show. */
export function railNode(ui: Interface, pieces: readonly (readonly [string, Child])[]): Node | null {
  const { width, height } = ui.size;
  const rail = railOf(width, height);
  const left = width - rail.right - rail.width;
  const across = (box: Box | null): box is Box => !!box && box.x < width - rail.right && box.x + box.width > left;
  // Under any piece of the compass's column that reaches across the rail, as the column last stood.
  const under = COLUMN.map((id) => ui.boxOf(id)).filter(across);
  const top = Math.max(rail.top, ...under.map((box) => box.y + box.height + GAP));
  const floors = FLOOR.map((id) => ui.boxOf(id)).filter(across);
  const most = Math.min(arcOf(width, height).box.y, ...floors.map((box) => box.y)) - GAP - top;
  const known = heights.get(ui) ?? new Map<string, number>();
  heights.set(ui, known);
  let reach = 0;
  const kept: Node[] = [];
  for (const [name, piece] of pieces) {
    if (!piece) continue;
    const laid = ui.boxOf(`hud:rail-${name}`);
    if (laid) known.set(name, laid.height);
    reach += (known.get(name) ?? 0) + (kept.length > 0 ? GAP : 0);
    if (reach > most) break;
    const sized = typeof piece.width === 'number' ? { width: Math.min(piece.width, rail.width) } : {};
    // Each laid in the column, not floating alone.
    const inner: Node = { ...piece, ...sized, maxWidth: rail.width };
    delete (inner as { float?: unknown }).float;
    kept.push({ id: `hud:rail-${name}`, alignX: 'end', through: true, children: [inner] });
  }
  if (kept.length === 0) return null;
  return {
    id: 'hud:rail',
    direction: 'column',
    alignX: 'end',
    gap: GAP,
    width: rail.width + 6,
    maxHeight: Math.max(0, most + 6),
    clip: true,
    // Room for the tracker's frame, which stands a little past its box.
    padding: 3,
    through: true,
    float: { to: 'screen', at: [1, 0], anchor: [1, 0], x: 3 - rail.right, y: top - 3 },
    children: kept,
  };
}
