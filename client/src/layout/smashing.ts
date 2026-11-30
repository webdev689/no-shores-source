// Which of a patrol's light props smash when hit: the forged models of the families the dungeons smash
// (crates/dungeon/src/models.rs `smashed`), the page's copy, checked against the room's (room-numbers.json
// "smashing"). The layout lists every light prop; the bake and the page keep these.
import type { LaidBreakable } from '../laidBreakable.ts';
import type { NodeLayout } from './layouts.ts';

/** Every forged prop that smashes, by its model. */
export const SMASHING: ReadonlySet<number> = new Set([
  41007, 41008, 41022, 41023, 41028, 41050, 41100, 41101, 41102, 41103, 41104, 41105, 41106, 41108, 41111, 41113, 41114,
  41115, 41119, 41125, 41309, 41802, 41803, 41805, 41806, 41810, 41816, 41817, 41818, 41819, 41821, 41822, 41823, 41824,
  41825, 41826, 41827, 41828, 41829, 41830, 41831, 51109,
]);

/** What a patrol's room breaks there, numbered as its snapshot's bits are: its pots, urns and barrels, and its light
 *  props of the families that smash, in the layout's order (crates/bake/src/sites.rs `breakables_of`). Kept for each
 *  layout once. */
export function breakablesOf(layout: Pick<NodeLayout, 'breakables' | 'props'>): readonly LaidBreakable[] {
  const known = kept.get(layout);
  if (known) return known;
  const smashes = (each: LaidBreakable) =>
    each.prop === undefined || SMASHING.has(layout.props[each.prop]?.model ?? -1);
  const found = (layout.breakables ?? []).filter(smashes);
  kept.set(layout, found);
  return found;
}

const kept = new WeakMap<object, readonly LaidBreakable[]>();
