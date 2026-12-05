// The course's life-skill nodes as their acts work them and the page draws them (`courseShown.ts`): a tree as tall
// as an island's, a boulder, a patch of five plants and a pond, each on the flat ground at 0 m where the course lays
// it (`course.ts`). The room stands each as a pile of its resource; the page gives it its whole size here.
import type { ActGround } from '../game/footAct.ts';
import { patchAround } from '../game/isleNature.ts';
import type { Vec3 } from '../game/skills/contact.ts';
import { type NodeLook, SKILLS } from '../game/skills/nodeShapes.ts';

/** The course's nodes' sizes, metres: a tree's trunk's half-width and its height, the boulder's half-width and its
 *  middle's height, each plant's height, and how far the pond's water reaches from its middle. */
export const COURSE_SIZES = { trunk: 0.3, tree: 8, rock: 0.9, rockMiddle: 0.6, plant: 0.9, pond: 2 } as const;
/** The tree's leaves' colour, as an island's broadleaf bakes it. */
const LEAVES = [0.26, 0.42, 0.2] as const;

/** A node of the course: its number in the room, where it stands and the skill that works it. */
export interface CourseNode {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly skill: (typeof SKILLS)[number];
}

/** The course's nodes, numbered as the room numbers them: by their place in the course's list. */
export const courseNodes = (
  laid: readonly { readonly x: number; readonly y: number; readonly skill: string }[],
): readonly CourseNode[] =>
  laid.map(({ x, y, skill }, index) => ({ index, x, y, skill: SKILLS.find((each) => each === skill) ?? 'fishing' }));

/** `node` as its act works it, a rock struck from the side of `from` (where the player starts). */
export function courseLook(node: CourseNode, from: readonly [number, number]): NodeLook {
  const { index, x, y, skill } = node;
  const look = { index, skill, heights: [] as number[], leaves: null, face: null };
  if (skill === 'forestry') {
    const shape = { kind: 'tree', foot: [x, y, 0], radius: COURSE_SIZES.trunk, height: COURSE_SIZES.tree } as const;
    return { ...look, shape, heights: [COURSE_SIZES.tree], leaves: LEAVES };
  }
  if (skill === 'quarrying') {
    const away = Math.hypot(from[0] - x, from[1] - y) || 1;
    const face: Vec3 = [(from[0] - x) / away, (from[1] - y) / away, 0];
    const middle: Vec3 = [x, y, COURSE_SIZES.rockMiddle];
    return { ...look, shape: { kind: 'rock', middle, radius: COURSE_SIZES.rock }, face };
  }
  if (skill === 'gathering') {
    const plants = patchAround([x, y], index).map((spot): Vec3 => [...spot, 0]);
    return { ...look, shape: { kind: 'patch', plants }, heights: plants.map(() => COURSE_SIZES.plant) };
  }
  return { ...look, shape: null };
}

/** The course as the act works on it: each node by its look, those spent for the player worked out, the ground flat
 *  at 0 m. */
export function courseGround(nodes: readonly CourseNode[], from: readonly [number, number]): ActGround {
  const lookOf = (index: number) => {
    const node = nodes.find((each) => each.index === index);
    return node ? [courseLook(node, from)] : [];
  };
  return {
    look: (node) => lookOf(node.index)[0] ?? courseLook({ ...node, skill: SKILLS[node.skill] ?? 'fishing' }, from),
    spent: (spent) => spent.flatMap(lookOf),
    floor: () => 0,
  };
}
