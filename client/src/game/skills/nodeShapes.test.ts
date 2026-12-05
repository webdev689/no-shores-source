import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MODULE_NAMES } from '../../islands/isleModules.ts';
import type { IslePlan, IsleShown } from '../../islands/islePlan.ts';
import { castOf } from '../../nature/cast.ts';
import { formsOf } from '../../nature/flora.ts';
import { firstForms, plantedLook, plantedSeed } from '../../nature/scatter.ts';
import { PATCH, islePlantings, patchAround } from '../isleNature.ts';
import { SKILLS as SHELF } from '../gearCards.ts';
import { NODE_WIDTH_M } from '../nodeCards.ts';
import { SKILLS, isleNodeLook, nodeLookOf } from './nodeShapes.ts';

const moduleOf = (name: string) => MODULE_NAMES.indexOf(name);
/** A woodland island with a tree, a boulder (half again as tall) and a shrub, each a node in that order. */
const ISLE: IsleShown = {
  id: 1,
  at: [1000, 2000],
  climate: 'woodland',
  plan: {
    placements: [
      [moduleOf('temperate.tree.a'), 10, 0, 3, 0, 1, 1],
      [moduleOf('temperate.boulder.b'), -5, 4, 2, 0.5, 1.2, 1.5],
      [moduleOf('temperate.shrub.a'), 0, 8, 1, 0, 1, 1],
    ],
    nodes: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
  } as unknown as IslePlan,
  heights: new Float64Array(),
};

test("an island's tree is worked as the plant drawn in its place: its trunk's foot, width and height as drawn", () => {
  const tree = isleNodeLook(ISLE, 0);
  assert.equal(tree?.skill, 'forestry');
  assert.equal(tree?.shape?.kind, 'tree');
  if (tree?.shape?.kind !== 'tree') return;
  const planted = [...(islePlantings([ISLE]).get('woodland')?.values() ?? [])].flat();
  const drawn = planted.find((plant) => plant.at[0] === 1010 && plant.at[1] === 2000);
  const cast = castOf('woodland');
  const kind = cast.kinds.find((each) => each.name === drawn?.kind);
  assert.ok(drawn && kind, 'the islands stand a plant there');
  const look = plantedLook(kind, plantedSeed(drawn.at, kind.layer), drawn.scale);
  const form = formsOf(cast, 'woodland')[(firstForms(cast)[cast.kinds.indexOf(kind)] ?? 0) + look.form];
  assert.ok(form, 'its form is baked');
  assert.deepEqual(tree.shape.foot, [1010, 2000, 2.9], 'its foot sunk as the plants sink it');
  assert.equal(tree.shape.radius, kind.footM * look.width, "its trunk's half-width");
  assert.equal(tree.shape.height, form.top * look.height, 'as tall as drawn');
  assert.ok(tree.shape.height > 2 && tree.shape.radius > 0.05 && tree.shape.radius < 2, 'a tree of a size');
  assert.deepEqual(tree.leaves, form.canopy ?? null, 'its leaves as baked');
});

test('a tree on a slope tells how far its ground rises round its trunk, so its stump is cut from the uphill side', () => {
  // The ground rising half a metre a metre eastward, through the tree's place 10 m east at 3 m.
  const [west, north, cell, columns, rows] = [0, -10, 1, 20, 20];
  const ground = Array.from({ length: columns * rows }, (_unused, sample) => 3 + 0.5 * ((sample % columns) + 0.5 - 10));
  const sloped: IsleShown = { ...ISLE, heights: new Float64Array([west, north, cell, columns, rows, ...ground]) };
  const tree = isleNodeLook(sloped, 0)?.shape;
  assert.equal(tree?.kind, 'tree');
  if (tree?.kind !== 'tree') return;
  assert.ok(Math.abs((tree.rise ?? NaN) - (0.1 + 0.5 * tree.radius)) < 1e-9, `its uphill edge: ${tree.rise}`);
  const flat = isleNodeLook(ISLE, 0)?.shape;
  assert.equal(flat?.kind === 'tree' ? flat.rise : NaN, 0, 'none where the island sends no ground');
});

test("an island's rock is worked by its module's size, struck from the island's middle", () => {
  const rock = isleNodeLook(ISLE, 1);
  assert.equal(rock?.skill, 'quarrying');
  // temperate.boulder.b is 3.5 by 3 by 2.4 metres, here grown 1.2 times and lifted half again.
  assert.deepEqual(rock?.shape, {
    kind: 'rock',
    middle: [995, 2004, 2 + (2.4 * 1.2 * 1.5) / 2],
    radius: 2.1,
    floor: 2,
  });
  const apart = Math.hypot(5, 4);
  assert.deepEqual(rock?.face, [5 / apart, -4 / apart, 0]);
});

test("an island's shrub is worked as the patch of plants laid round it, the same patch it is drawn as", () => {
  const patch = isleNodeLook(ISLE, 2);
  assert.equal(patch?.skill, 'gathering');
  const round = patchAround([1000, 2008], 2);
  assert.deepEqual(patch?.shape, { kind: 'patch', plants: round.map(([x, y]) => [x, y, 1]) });
  assert.equal(patch?.heights.length, PATCH.plants);
  assert.ok(
    patch?.heights.every((height) => height > 0),
    'each plant as tall as drawn',
  );
  const planted = [...(islePlantings([ISLE]).get('woodland')?.values() ?? [])].flat();
  for (const [x, y] of round)
    assert.ok(
      planted.some((plant) => plant.at[0] === x && plant.at[1] === y),
      'a plant drawn at each',
    );
  assert.equal(isleNodeLook(ISLE, 3), null, 'none past the list');
});

test("a node the room stands is the island's piece by its placement, else its picture on the floor", () => {
  const floor = () => 3;
  const onIsle = nodeLookOf({ index: 11, x: 0, y: 0, z: 3, skill: 1, placement: 1 }, ISLE, floor);
  assert.equal(onIsle.index, 11, 'numbered as the room numbers it');
  assert.deepEqual(onIsle.shape, isleNodeLook(ISLE, 1)?.shape);
  const width = NODE_WIDTH_M.cairn_iron ?? 0;
  const pile = (skill: number) => nodeLookOf({ index: 7, x: 5, y: 6, z: 3, skill, picture: 1 }, null, floor);
  assert.deepEqual(
    pile(1).shape,
    { kind: 'rock', middle: [5, 6, 3 + width / 2], radius: width / 2, floor: 3 },
    'a vein',
  );
  assert.deepEqual(pile(0).shape, { kind: 'tree', foot: [5, 6, 3], radius: width / 4, height: width });
  assert.deepEqual(
    pile(2).shape,
    { kind: 'patch', plants: patchAround([5, 6], 7).map(([x, y]) => [x, y, 3]) },
    'a patch round the picture',
  );
  assert.equal(pile(3).shape, null, 'a fishing has none');
  assert.deepEqual(SKILLS, ['forestry', 'quarrying', 'gathering', 'fishing']);
  assert.deepEqual(
    SHELF.map(({ name }) => name.toLowerCase()),
    SKILLS,
    "the Skills shelf in the room's order",
  );
});
