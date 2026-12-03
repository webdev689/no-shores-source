// On a phone the notices, the quest tracker and, held upright, the place's name stand in one column at the right
// (`railOf`), one under another, so none covers another on a small view: held upright in the right half, clear of
// the stick's zone, and under the compass's column wherever that reaches across it, as it last stood. Laid for the
// left hand it stands at the left, its pieces to the left.
import { vitalsDepth } from '../combat/hudLayout.ts';
import { arcOf, railOf } from '../player/phoneLayout.ts';
import type { Child, Laid, Node } from '../ui/node.ts';
import type { Box } from '../ui/quads.ts';
import type { Interface } from '../ui/ui.ts';

/** The compass's column's pieces, a sea fight's hostile card and guns' row under it, a raid's call under them, a
 *  phone's company plates at the left, and the gap kept under them. */
const COLUMN = [
  'fight-compass',
  'hud:compass',
  'fight-banner',
  'fight-boss',
  'fight-target',
  'fight-card',
  'fight-ship',
  'fight-call',
  'hud:company',
] as const;
const GAP = 8;

/** How far down the compass's column reaches, as it last stood: its lowest piece's foot, 0 with none. */
export function columnBottom(ui: Interface): number {
  return Math.max(0, ...COLUMN.map((id) => ui.boxOf(id)).map((box) => (box ? box.y + box.height : 0)));
}

/** Each piece's height as it was last laid, by its name, for each interface: what a piece not laid now would take. */
const heights = new WeakMap<Interface, Map<string, number>>();

/** What stands under the rail that it never reaches down over, by id: the weapons and the use prompt. */
const FLOOR = ['fight-arms', 'hud:prompt'] as const;
/** The least room the rail's last piece stands in, cut at its foot, CSS px: a tracker's quest name and task. */
const TRACKER_HEAD = 72;

/** `pieces` (each by its name, laid as it would float alone) in the rail of a view `ui` sizes, in their order, the
 *  first giving way first where they would reach down over the arc, the weapons or the use prompt, so the rail never
 *  covers them; none with none to show. */
export function railNode(ui: Interface, pieces: readonly (readonly [string, Child])[]): Node | null {
  const { width, height } = ui.size;
  const rail = railOf(width, height);
  const left = rail.left ? rail.right : width - rail.right - rail.width;
  const across = (box: Box | null): box is Box => !!box && box.x < left + rail.width && box.x + box.width > left;
  // Under any piece of the compass's column that reaches across the rail, as the column last stood.
  const under = COLUMN.map((id) => ui.boxOf(id)).filter(across);
  // At the left, under the vitals and their buffs' row, however few they show now.
  const vitals = rail.left ? vitalsDepth(false) + GAP : 0;
  const top = Math.max(rail.top, vitals, ...under.map((box) => box.y + box.height + GAP));
  const floors = FLOOR.map((id) => ui.boxOf(id)).filter(across);
  const most = Math.min(arcOf(width, height).box.y, ...floors.map((box) => box.y)) - GAP - top;
  const known = heights.get(ui) ?? new Map<string, number>();
  heights.set(ui, known);
  const shown = pieces.filter((each): each is readonly [string, Node] => !!each[1]);
  for (const [name] of shown) {
    const laid = ui.boxOf(`hud:rail-${name}`);
    if (laid) known.set(name, laid.height);
  }
  // Too tall for its room, the first piece gives way, then the next (the place's name, then the notices); the last,
  // the tracker, stands while its head (its quest's name and task) fits, cut at the rail's foot, as on a phone held
  // sideways with a notch.
  const reach = (from: number) =>
    shown.slice(from).reduce((sum, [name], index) => sum + (known.get(name) ?? 0) + (index > 0 ? GAP : 0), 0);
  const gives = (from: number) => reach(from) > most && (from < shown.length - 1 || most < TRACKER_HEAD);
  let from = 0;
  while (from < shown.length && gives(from)) from += 1;
  const kept: Node[] = [];
  for (const [name, piece] of shown.slice(from)) {
    const sized = typeof piece.width === 'number' ? { width: Math.min(piece.width, rail.width) } : {};
    // Each laid in the column, not floating alone, and taking no finger but where it is pressed (the tracker, folded
    // and opened at a tap).
    const inner: Node = { ...piece, ...sized, maxWidth: rail.width };
    delete (inner as { float?: unknown }).float;
    const through = !inner.press;
    kept.push({ id: `hud:rail-${name}`, alignX: rail.left ? 'start' : 'end', through, children: [inner] });
  }
  if (kept.length === 0) return null;
  // A last piece cut at the rail's foot is cut under its last whole line of words, as it was laid last frame.
  const cut = reach(from) > most ? wholeLines(ui, `hud:rail-${shown.at(-1)?.[0]}`, top + most) - top : most;
  return {
    id: 'hud:rail',
    direction: 'column',
    alignX: rail.left ? 'start' : 'end',
    gap: GAP,
    width: rail.width + 6,
    maxHeight: Math.max(0, cut + 6),
    clip: true,
    // Room for the tracker's frame, which stands a little past its box.
    padding: 3,
    float: rail.left
      ? { to: 'screen', x: rail.right - 3, y: top - 3 }
      : { to: 'screen', at: [1, 0], anchor: [1, 0], x: 3 - rail.right, y: top - 3 },
    children: kept,
  };
}

/** How far down the words of the piece `id` laid last frame reach without passing `foot`: the foot of its last whole
 *  line there, or `foot` where none was laid. */
function wholeLines(ui: Interface, id: string, foot: number): number {
  const piece = ui.laid.find((each) => each.node.id === id);
  if (!piece) return foot;
  const inside = (each: Laid) => {
    for (let up = each.parent; up; up = up.parent) if (up === piece) return true;
    return false;
  };
  const feet = ui.laid
    .filter((each) => each.node.text && inside(each))
    .map((each) => each.box.y + each.box.height)
    .filter((bottom) => bottom <= foot);
  return feet.length > 0 ? Math.max(...feet) : foot;
}
