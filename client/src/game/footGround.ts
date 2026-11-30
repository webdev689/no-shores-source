// A node's ground for a body on foot: its window of the land and its city's boxes, cut once and stood under the
// movement rules and the fight's, and the node's file written from them for a room in the page.
import type { CombatRules } from '../rules/combatRules.ts';
import type { Block } from '../rules/movementRules.ts';
import type { FootContext } from './foot.ts';
import type { Rect } from './nodes.ts';
import type { NodeInfo } from './worldData.ts';
import type { LaidBreakable } from '../laidBreakable.ts';

/** Cuts a node's window of the land over the rect, and its city's boxes there, and stands the movement rules and the
 *  fight's on them as its room stands its bodies, a patrol's breakables among them standing until its room's word
 *  breaks one. Answers the boxes and the window's text. */
export async function standOn(
  context: Pick<FootContext, 'land' | 'movement'>,
  combat: CombatRules,
  rect: Rect,
  breakables: readonly LaidBreakable[] = [],
): Promise<{ boxes: readonly Block[]; ground: string }> {
  const [ground, boxes] = await Promise.all([context.land.window(rect), context.land.boxes(rect)]);
  const sets = breakables.map((each) => each.boxes);
  for (const course of [context.movement, combat]) {
    course.setCourse(boxes);
    course.setBreakables?.(sets);
  }
  if (!context.movement.setGround(ground) || !combat.setGround(ground))
    throw new Error('the ground of this place did not load');
  return { boxes, ground };
}

/** A node's file as the bake writes it, for a room in the page: its section, its resource places, its foes' sites and
 *  window rect, the window of the land cut there, its boxes, the places its layout names and its runs' ways in, so the
 *  room judges a quest's reach and stands its foes as the servers' rooms do, and where it fights its public events (the
 *  land's `grounds`, JSON; `null` for none). */
export function nodeText(
  node: NodeInfo,
  rect: Rect,
  ground: string,
  boxes: readonly Block[],
  grounds = 'null',
): string {
  const box = boxes.map((block) => [block.minX, block.minY, block.maxX, block.maxY, block.top, block.bottom]);
  const {
    id,
    kind,
    continent,
    ring,
    spawns,
    places = [],
    headings = {},
    doors = [],
    foes = [],
    paths = [],
    chests = [],
    holderProps = [],
    landings = [],
    beacons = [],
    breakables = [],
  } = node;
  const resources = (node.resources ?? []).map((site) => site.at);
  const fought = grounds === 'null' ? '' : `,"grounds":${grounds}`;
  const finds = `"chests":${JSON.stringify(chests)},"props":${JSON.stringify(holderProps)},"breakables":${JSON.stringify(breakables)}`;
  return `{"id":${JSON.stringify(id)},"kind":${JSON.stringify(kind)},"continent":${JSON.stringify(continent)},"ring":${JSON.stringify(ring)},"spawns":${JSON.stringify(spawns)},"landings":${JSON.stringify(landings)},"beacons":${JSON.stringify(beacons)},"resources":${JSON.stringify(resources)},"foes":${JSON.stringify(foes)},${finds},"bounds":${JSON.stringify(rect)},"boxes":${JSON.stringify(box)},"places":${JSON.stringify(places)},"headings":${JSON.stringify(headings)},"doors":${JSON.stringify(doors)},"paths":${JSON.stringify(paths)},"ground":${ground}${fought}}`;
}
