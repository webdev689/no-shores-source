// A forest block's pond as the water draws it: still fresh water, as an island's lake is drawn (`shore.ts`'s field,
// the water's close-up), standing in the bowl the room digs for it (`crates/wilds/src/pond.rs`) and nowhere else.
import { groundHeight } from '../../islands/isleGround.ts';
import { gridOf } from '../../islands/islePlan.ts';
import type { ForestPond } from '../../rules/forestRules.ts';
import type { ShoreField } from '../../water/shore.ts';

/** The field's spacing, metres: the close-up's, fine enough that the waterline lies where the ground meets the
 *  water's level. */
const STEP_M = 0.5;
/** A block's pond as a close-up of still water round it, out to its reach: each sample's ground as the room blends
 *  it, the pond's level everywhere, and how far past the water's edge the sample lies (`stillLevels`, a lake's: its
 *  height above the level). Only its bowl holds water: past the cells round it, where lower ground may lie that it
 *  does not reach, the edge lies a whole level past it, its surface dipped under the sea's, so none stands there. */
export function pondField(pond: ForestPond, heights: Float64Array): ShoreField {
  const grid = gridOf(heights);
  const half = Math.ceil(pond.reach / STEP_M);
  const side = half * 2 + 1;
  const [left, top] = [pond.at[0] - half * STEP_M, pond.at[1] - half * STEP_M];
  // The pond's middle is a corner of its four dug cells; the cells round those (out to half a cell past the next)
  // are all it bends, each over its water.
  const bowl = grid.cell * 1.5;
  const field = {
    left,
    top,
    step: STEP_M,
    width: side,
    height: side,
    heights: new Float32Array(side * side),
    levels: new Float32Array(side * side * 2),
    shore: new Float32Array(side * side * 4),
  };
  for (let row = 0; row < side; row++)
    for (let column = 0; column < side; column++) {
      const [x, y] = [left + column * STEP_M, top + row * STEP_M];
      // Off the block's ground (past a wall's lip), a wall's height over the water: dry.
      const ground = groundHeight(grid, x, y) ?? pond.level + pond.reach;
      const out = Math.max(Math.abs(x - pond.at[0]), Math.abs(y - pond.at[1])) - bowl;
      const above = ground - pond.level;
      const sample = row * side + column;
      field.heights[sample] = ground;
      field.levels.set([pond.level, out > 0 ? Math.max(above, pond.level) : above], sample * 2);
    }
  return field;
}
