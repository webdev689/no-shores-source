// A node's ground for a body on foot: its window of the land and its city's boxes, cut once and stood under the
// movement rules and the fight's, and the node's file written from them for a room in the page.
import type { CombatRules } from '../rules/combatRules.ts';
import type { Block } from '../rules/movementRules.ts';
import type { FootContext } from './foot.ts';
import type { Rect } from './nodes.ts';
import type { NodeInfo } from './worldData.ts';
import { type Opened, stand } from './footPlace.ts';
import { BrokenCourse } from '../rules/brokenCourse.ts';
import { seenBreakables } from './dungeonLayout.ts';
import { crossingOpensSeen } from './dungeonCrossings.ts';

/** Cuts a node's window of the land over the rect, and its city's boxes there, and stands the movement rules and the
 *  fight's on them as its room stands its bodies. Answers the boxes and the window's text. */
export async function standOn(
  context: Pick<FootContext, 'land' | 'movement'>,
  combat: CombatRules,
  rect: Rect,
): Promise<{ boxes: readonly Block[]; ground: string }> {
  const [ground, boxes] = await Promise.all([context.land.window(rect), context.land.boxes(rect)]);
  for (const course of [context.movement, combat]) {
    course.setCourse(boxes);
    course.setBreakables?.([]);
  }
  if (!context.movement.setGround(ground) || !combat.setGround(ground))
    throw new Error('the ground of this place did not load');
  return { boxes, ground };
}

/** Stands the movement rules and the fight's on a grid of heights (a struck ship's deck, a sea island's ground) with a
 *  place's boxes, and the player at the node's first spawn, facing `facing`. */
export function standOnGrid(
  context: FootContext,
  combat: CombatRules,
  node: NodeInfo,
  grid: readonly number[],
  { boxes, facing }: { readonly boxes: readonly Block[]; readonly facing: number },
): void {
  const { movement } = context;
  movement.setCourse(boxes);
  combat.setCourse(boxes);
  if (!movement.setHeights(grid) || !combat.setHeights(grid)) throw new Error('the ground did not load');
  const [x, y] = node.spawns[0] ?? node.centre;
  stand(context, x, y, facing, false);
}

/** A place's boxes as the camera and the crosshair meet them, handed to `send` less each breakable the room's bits say
 *  lies smashed (`setBroken`): a dungeon's props and vessels (its walls lie flat in place); and with each Crossing's
 *  section and floats once they say it is worked. */
export function seenCourse(opened: Opened, node: NodeInfo, send: (blocks: readonly Block[]) => void): BrokenCourse {
  const course = new BrokenCourse(send);
  const layout = opened.dungeon?.layout;
  if (layout) course.setBreakables(seenBreakables(layout), crossingOpensSeen(layout));
  course.setCourse(opened.boxes);
  return course;
}

/** A node's file as the bake writes it, for a room in the page: its section and window rect, the window of the land
 *  cut there, its boxes, the places its layout names and its paths, so the room judges a quest's reach as the servers'
 *  rooms do, and a hub town's ride's end into its forest. */
export function nodeText(node: NodeInfo, rect: Rect, ground: string, boxes: readonly Block[]): string {
  const box = boxes.map((block) => [block.minX, block.minY, block.maxX, block.maxY, block.top, block.bottom]);
  const { id, kind, continent, ring, spawns, places = [], paths = [], forest } = node;
  const ride = forest ? `,"forest":${JSON.stringify(forest)}` : '';
  return `{"id":${JSON.stringify(id)},"kind":${JSON.stringify(kind)},"continent":${JSON.stringify(continent)},"ring":${JSON.stringify(ring)},"spawns":${JSON.stringify(spawns)},"bounds":${JSON.stringify(rect)},"boxes":${JSON.stringify(box)},"places":${JSON.stringify(places)},"paths":${JSON.stringify(paths)},"ground":${ground}${ride}}`;
}
