// Each node's shape as its act works it, from the world as it is drawn. An island's tree is the plant the islands stand
// in its place (`isleNature.ts`): its trunk's foot, half its width and its height as its baked form draws it. Its rock
// is its module, by the module's size; its shrub the patch of plants laid round its place. A pile, a dungeon's vein or
// a passage's has only its picture standing on the floor: a rock or a patch that size there, or a tree as tall.
import resources from '../../../../content/gear/resources.json' with { type: 'json' };
import { roleOf, sizeOf } from '../../islands/isleModules.ts';
import { groundHeight } from '../../islands/isleGround.ts';
import { type IslePlacement, type IsleShown, gridOf } from '../../islands/islePlan.ts';
import type { GearNode } from '../../network/gearMessages.ts';
import { castOf } from '../../nature/cast.ts';
import { formsOf } from '../../nature/flora.ts';
import { firstForms, plantedLook, plantedSeed } from '../../nature/scatter.ts';
import { PATCH, isleKindOf, patchAround, patchFoot } from '../isleNature.ts';
import { NODE_WIDTH_M } from '../nodeCards.ts';
import type { NodeShape, Vec3 } from './contact.ts';
import type { Skill } from './skillAct.ts';

/** Each life skill by the number the room gives it. */
export const SKILLS: readonly (Skill | 'fishing')[] = ['forestry', 'quarrying', 'gathering', 'fishing'];
/** How wide a pile whose resource names no width stands, metres: one unit of the forge's span. */
const PILE_M = 1.2;
/** Half a trunk's width where its climate grows no tree to draw it by, metres. */
const BARE_TRUNK_M = 0.3;
/** How far under its place's ground a plant's foot is sunk, as the plants stand them (`scatter.ts` `plantOf`). */
const FOOT_SUNK_M = 0.1;

type Colour = readonly [number, number, number];

/** A node as it is worked and drawn: its number in the room, its skill, its shape (none for a fishing), each plant's
 *  height as drawn (a tree's one, a patch's in its order), its leaves' colour as baked, and the way a rock is
 *  struck from (along the ground, toward the island's middle, where the room stands its gatherer). `pictured`, a
 *  pile's: the forge's picture shows it worked and spent, so no tree of it falls, breaks or stands a stump or a cut. */
export interface NodeLook {
  readonly index: number;
  readonly skill: Skill | 'fishing';
  readonly shape: NodeShape | null;
  readonly heights: readonly number[];
  readonly leaves: Colour | null;
  readonly face: Vec3 | null;
  readonly pictured?: boolean;
}

/** A plant of an island's as the plants draw it: its kind, width and height (null where its form is unbaked) and its
 *  leaves' colour. */
function drawnPlant(
  isle: IsleShown,
  role: string,
  placement: IslePlacement,
  spot: readonly [number, number],
  scale: number,
) {
  const cast = castOf(isle.climate);
  const kind = isleKindOf(cast, role, placement);
  if (!kind) return null;
  const look = plantedLook(kind, plantedSeed(spot, kind.layer), scale);
  const form = formsOf(cast, isle.climate)[(firstForms(cast)[cast.kinds.indexOf(kind)] ?? 0) + look.form];
  return { kind, width: look.width, height: form ? form.top * look.height : null, leaves: form?.canopy ?? null };
}

/** How far the ground round a trunk `radius` wide at `spot` (the island's own metres) stands over its `foot` at the
 *  highest, metres: its uphill side on a slope, from which a stump is cut (`workShown.ts`). */
function riseRound(isle: IsleShown, [x, y]: readonly [number, number], radius: number, foot: number): number {
  if (isle.heights.length < 5) return 0;
  const grid = gridOf(isle.heights);
  const round = Array.from({ length: 8 }, (_unused, step) => (step * Math.PI) / 4).map(
    (bearing) => groundHeight(grid, x + radius * Math.cos(bearing), y + radius * Math.sin(bearing)) ?? foot,
  );
  return Math.max(0, ...round.map((ground) => ground - foot));
}

/** The node an island's plan lists `node`th, as its act works it; null past the list. */
export function isleNodeLook(isle: IsleShown, node: number): NodeLook | null {
  const [index, growth] = isle.plan.nodes?.[node] ?? [];
  const placement = index === undefined ? undefined : isle.plan.placements[index];
  if (!placement || growth === undefined) return null;
  const [module, x, y, z, , scale, lift] = placement;
  const world = [x + isle.at[0], y + isle.at[1]] as const;
  const size = sizeOf(module) ?? [1, 1, 1];
  const look = { index: node, face: null, leaves: null };
  if (growth === 0) {
    const plant = drawnPlant(isle, roleOf(module) ?? 'tree', placement, world, scale);
    const height = plant?.height ?? (size[2] ?? 1) * scale;
    const radius = plant ? plant.kind.footM * plant.width : BARE_TRUNK_M;
    const foot = z - FOOT_SUNK_M;
    const rise = riseRound(isle, [x, y], radius, foot);
    const shape: NodeShape = { kind: 'tree', foot: [...world, foot], radius, height, rise };
    return { ...look, skill: 'forestry', shape, heights: [height], leaves: plant?.leaves ?? null };
  }
  if (growth === 1) {
    const [width = 1, depth = 1, tall = 1] = size.map((each) => each * scale);
    const middle: Vec3 = [...world, z + (tall * lift) / 2];
    const toward = [isle.at[0] - world[0], isle.at[1] - world[1]];
    const apart = Math.hypot(toward[0], toward[1]) || 1;
    const face: Vec3 = [toward[0] / apart, toward[1] / apart, 0];
    return {
      ...look,
      skill: 'quarrying',
      shape: { kind: 'rock', middle, radius: Math.max(width, depth) / 2, floor: z },
      heights: [],
      face,
    };
  }
  const plants = patchAround(world, node).map((spot): Vec3 => [...spot, patchFoot(isle, spot, z)]);
  const heights = plants.map(
    (spot) =>
      drawnPlant(isle, roleOf(module) ?? 'shrub', placement, [spot[0], spot[1]], scale * PATCH.scale)?.height ?? 0,
  );
  return { ...look, skill: 'gathering', shape: { kind: 'patch', plants }, heights };
}

/** A pile's node, or a dungeon's vein: the size of its picture, standing on the floor at its place. */
function pileLook(node: GearNode, floor: number): NodeLook {
  const skill = SKILLS[node.skill] ?? 'fishing';
  const resource = resources.resources[node.picture ?? -1]?.id ?? '';
  const width = NODE_WIDTH_M[resource] ?? PILE_M;
  const look = { index: node.index, skill, heights: [width], leaves: null, face: null, pictured: true };
  if (skill === 'quarrying')
    return { ...look, shape: { kind: 'rock', middle: [node.x, node.y, floor + width / 2], radius: width / 2, floor } };
  if (skill === 'gathering') {
    const plants = patchAround([node.x, node.y], node.index).map((spot): Vec3 => [...spot, floor]);
    return { ...look, shape: { kind: 'patch', plants }, heights: plants.map(() => width / 2) };
  }
  if (skill === 'forestry')
    return { ...look, shape: { kind: 'tree', foot: [node.x, node.y, floor], radius: width / 4, height: width } };
  return { ...look, shape: null };
}

/** A node the room stands for the player, as its act works it: an island's piece where it is one of `isle`'s, else
 *  its picture on the floor (`floor` there). */
export function nodeLookOf(node: GearNode, isle: IsleShown | null, floor: (x: number, y: number) => number): NodeLook {
  const listed =
    node.placement === undefined ? -1 : (isle?.plan.nodes?.findIndex(([placed]) => placed === node.placement) ?? -1);
  const found = isle && listed >= 0 ? isleNodeLook(isle, listed) : null;
  return found ? { ...found, index: node.index } : pileLook(node, floor(node.x, node.y));
}
