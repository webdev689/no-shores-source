import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARKS_LIFT_M, MARK_FLOATS } from '../../combat/marks.ts';
import type { Vec3 } from './contact.ts';
import type { NodeLook } from './nodeShapes.ts';
import { PLANT_SUNK_M } from './reapAct.ts';
import { ACT_SOUNDS, type ActStep, type SkillAct, type WorkShown } from './skillAct.ts';
import { DEBRIS, FALL, fallAngle } from './treeFall.ts';
import { SPENT_STUMP_M, type WorkFrame, WorkScene, leanedPoint } from './workShown.ts';

const close = (actual: readonly number[], expected: readonly number[], what: string) =>
  assert.ok(
    actual.every((value, axis) => Math.abs(value - (expected[axis] ?? NaN)) < 1e-9),
    `${what}: ${actual} against ${expected}`,
  );

const TREE: NodeLook = {
  index: 3,
  skill: 'forestry',
  shape: { kind: 'tree', foot: [10, 0, 2], radius: 0.3, height: 8 },
  heights: [8],
  leaves: [0.2, 0.5, 0.1],
  face: null,
};
const ROCK: NodeLook = {
  index: 4,
  skill: 'quarrying',
  shape: { kind: 'rock', middle: [0, 10, 1], radius: 1 },
  heights: [],
  leaves: null,
  face: [0, -1, 0],
};
const PATCH: NodeLook = {
  index: 5,
  skill: 'gathering',
  shape: { kind: 'patch', plants: [0, 1, 2].map((east): Vec3 => [east, 20, 0]) },
  heights: [0.8, 0.9, 1],
  leaves: null,
  face: null,
};
const EYE: Vec3 = [0, 0, 1.6];
/** A stump's top as the marks lay it: three rings, each twelve triangles. */
const STUMP_TOP_FLOATS = 3 * 12 * 3 * MARK_FLOATS;

const frame = (changes: Partial<WorkFrame>): WorkFrame => ({
  now: 0,
  act: null,
  look: null,
  step: null,
  spent: [],
  standing: new Set(),
  eye: EYE,
  feet: [0, 0, 0],
  ...changes,
});

/** An act standing in for one worked: its skill, its work and its middle. */
const actOf = (look: NodeLook, work: WorkShown, middle: Vec3 = [0, 0, 0]) =>
  ({ skill: look.skill, work, middle }) as unknown as SkillAct;

test("a worked plant turns about its foot as the plants' shader turns it, and sinks", () => {
  const top: Vec3 = [0, 0, 8];
  close(leanedPoint(top, [1, 0], 0), top, 'upright, as it stands');
  const lying = leanedPoint(top, [1, 0], fallAngle(FALL.seconds));
  close(lying, [8 * Math.sin(FALL.lie), 0, 8 * Math.cos(FALL.lie)], 'felled, it lies along its way');
  close(
    leanedPoint(top, [0, -1], fallAngle(FALL.seconds / 2)),
    [0, -8 * Math.sin(FALL.lie / 4), 8 * Math.cos(FALL.lie / 4)],
    'halfway through its fall, a quarter of the way down',
  );
  close(leanedPoint([0, 1, 0], [1, 0], 1), [0, 1, 0], 'its foot across the way stays where it is');
  close(leanedPoint([0, 0, 1], [1, 0], 0, 2), [0, 0, -1], 'sunk');
});

test('a spent node stands worked out until the room stands it again: a stump, a rock cracked through, a patch reaped', () => {
  const scene = new WorkScene();
  const drawn = scene.frame(frame({ spent: [TREE, ROCK, PATCH] }));
  assert.deepEqual(drawn.worked[0], { at: [10, 0], way: [0, -1], lean: 0, stump: SPENT_STUMP_M, sunk: 0 });
  assert.deepEqual(
    drawn.worked.slice(1).map((plant) => [plant.at, plant.sunk]),
    PATCH.heights.map((height, plant) => [[plant, 20], height + PLANT_SUNK_M]),
    'each plant under the ground by its height and a metre',
  );
  assert.equal(drawn.cracked.length, 1);
  assert.deepEqual([drawn.cracked[0]?.share, drawn.cracked[0]?.face], [1, ROCK.face], 'cracked through, from its face');
  assert.deepEqual(scene.frame(frame({})).worked, [], 'none spent, all whole');
});

test("a stump's top covers its cut trunk: rings at the cut's height, as far round as the bark and a little past", () => {
  const drawn = new WorkScene().frame(frame({ spent: [TREE] }));
  const corners = Array.from({ length: drawn.marks.length / MARK_FLOATS }, (_unused, corner) =>
    drawn.marks.slice(corner * MARK_FLOATS, corner * MARK_FLOATS + 3),
  );
  assert.equal(drawn.marks.length, STUMP_TOP_FLOATS, 'three rings of twelve sides');
  const [footX, footY, footZ] = TREE.shape?.kind === 'tree' ? TREE.shape.foot : [0, 0, 0];
  const top = footZ + SPENT_STUMP_M - MARKS_LIFT_M;
  for (const [x = 0, y = 0, z = 0] of corners) {
    assert.ok(z > top && z < top + 0.01, `at the cut, lowered by the marks' lift: ${z}`);
    assert.ok(Math.hypot(x - footX, y - footY) <= 0.3 * 1.08 + 1e-9, 'no farther than the rim');
  }
  const reach = Math.max(...corners.map(([x = 0, y = 0]) => Math.hypot(x - footX, y - footY)));
  assert.ok(reach > 0.3, 'past the bark, so no ground shows at its edge');
});

test("a rock's crack is its own by where it stands: the same number on two islands cracks two ways", () => {
  const elsewhere: NodeLook = { ...ROCK, shape: { kind: 'rock', middle: [40, -7, 1], radius: 1 } };
  const seeds = [ROCK, elsewhere].map((look) => new WorkScene().frame(frame({ spent: [look] })).cracked[0]?.seed);
  assert.equal(seeds.length, 2);
  assert.notEqual(seeds[0], seeds[1]);
});

test('a spent stump stands its height over the ground at its uphill side, not over its foot', () => {
  const sloped: NodeLook = { ...TREE, shape: { kind: 'tree', foot: [10, 0, 2], radius: 0.3, height: 8, rise: 0.4 } };
  const drawn = new WorkScene().frame(frame({ spent: [sloped] }));
  assert.equal(drawn.worked[0]?.stump, 0.4 + SPENT_STUMP_M);
  const tops = Array.from(
    { length: drawn.marks.length / MARK_FLOATS },
    (_unused, corner) => drawn.marks[corner * MARK_FLOATS + 2] ?? NaN,
  );
  assert.ok(
    tops.every((z) => z > 2 + 0.4 + SPENT_STUMP_M - MARKS_LIFT_M),
    'its top at the cut',
  );
});

test('a felled tree falls about its root, breaks where it strikes into pieces that lie and go, and leaves its stump', () => {
  const scene = new WorkScene();
  const felled: WorkShown = { kind: 'tree', cut: null, shudder: null, felled: { way: [1, 0], since: 0 } };
  const atTime = (now: number, standing = new Set<number>()) =>
    scene.frame(frame({ now, act: actOf(TREE, felled), look: TREE, standing }));
  assert.equal(atTime(10).worked[0]?.lean, 0, 'upright as it begins');
  const falling = atTime(10 + FALL.seconds / 2).worked[0];
  assert.deepEqual([falling?.way, falling?.lean], [[1, 0], fallAngle(FALL.seconds / 2)]);
  const struck = atTime(10 + FALL.seconds + 0.01);
  assert.equal(struck.worked[0]?.stump, SPENT_STUMP_M, 'its stump stands');
  assert.ok(struck.marks.length > 0 && struck.marks.length % MARK_FLOATS === 0, 'its pieces fly');
  const lying = atTime(10 + FALL.seconds + DEBRIS.lieS + DEBRIS.sinkS + 3);
  assert.ok(lying.marks.length > 0 && lying.marks.length < struck.marks.length, 'its logs lie on after the rest');
  const gone = atTime(10 + FALL.seconds + DEBRIS.logLieS + DEBRIS.sinkS + 3);
  assert.equal(gone.marks.length, STUMP_TOP_FLOATS, "every piece gone in time, its stump's top left");
  assert.equal(gone.worked[0]?.stump, SPENT_STUMP_M, 'its stump stays');
  const again = scene.frame(frame({ now: 100, standing: new Set([3]) }));
  assert.deepEqual(again.worked, [], 'stood again for the player, it is whole');
});

test("a pile felled is the forge's picture: no tree falls, breaks or leaves a stump or a cut over it", () => {
  const pile: NodeLook = { ...TREE, pictured: true };
  const scene = new WorkScene();
  const cut = { at: [10, 0.3, 3] as Vec3, height: 3, bearing: 0, depth: 0.5 };
  const chopping: WorkShown = { kind: 'tree', cut, shudder: null, felled: null };
  const worked = scene.frame(frame({ now: 0, act: actOf(pile, chopping), look: pile }));
  assert.deepEqual([worked.worked, worked.marks], [[], []], 'no cut drawn on it');
  const felled: WorkShown = { kind: 'tree', cut, shudder: null, felled: { way: [1, 0], since: 0 } };
  for (const now of [10, 10 + FALL.seconds / 2, 10 + FALL.seconds + 0.01]) {
    const drawn = scene.frame(frame({ now, act: actOf(pile, felled), look: pile }));
    assert.deepEqual([drawn.worked, drawn.marks], [[], []], `nothing drawn of a fall at ${now} s`);
  }
  const spent = scene.frame(frame({ now: 100, spent: [pile] }));
  assert.deepEqual([spent.worked, spent.marks], [[], []], 'spent, its picture shows it');
});

test("a felled tree's logs lie round and whole on the ground under them, apart along its line", () => {
  const scene = new WorkScene();
  const felled: WorkShown = { kind: 'tree', cut: null, shudder: null, felled: { way: [1, 0], since: 0 } };
  const atTime = (now: number) => scene.frame(frame({ now, act: actOf(TREE, felled), look: TREE, floor: () => 3 }));
  atTime(10);
  // Past the stump's top, laid first: only the logs lie on.
  const marks = atTime(10 + FALL.seconds + DEBRIS.lieS + DEBRIS.sinkS + 3).marks.slice(STUMP_TOP_FLOATS);
  const heights = Array.from(
    { length: marks.length / MARK_FLOATS },
    (_unused, corner) => marks[corner * MARK_FLOATS + 2] ?? 0,
  );
  const lowest = Math.min(...heights);
  assert.ok(lowest >= 3 - MARKS_LIFT_M - 1e-9, `no log under the ground: ${lowest}`);
  assert.ok(lowest < 3 - MARKS_LIFT_M + 0.02, `nor over it: ${lowest}`);
});

test("a blow's beats are heard where it landed and throw its chips; a crack and a reap answer as they go", () => {
  const scene = new WorkScene();
  const struck = { at: [0, 9, 1] as Vec3, floor: 0, chips: 5, clean: true };
  const step = { beats: ['land', 'clean'], struck } as unknown as ActStep;
  const crack: WorkShown = { kind: 'rock', crack: 0.5, seed: 0.25, broken: false, face: null };
  const drawn = scene.frame(frame({ now: 1, act: actOf(ROCK, crack), look: ROCK, step }));
  assert.deepEqual(drawn.heard, [{ cue: ACT_SOUNDS.quarrying.clean, at: struck.at }], 'a blow in the crack, alone');
  const plain = { beats: ['land'], struck: { ...struck, clean: false } } as unknown as ActStep;
  assert.deepEqual(
    new WorkScene().frame(frame({ now: 1, act: actOf(ROCK, crack), look: ROCK, step: plain })).heard,
    [{ cue: ACT_SOUNDS.quarrying.land, at: struck.at }],
    'a plain blow its own',
  );
  assert.ok(drawn.marks.length >= 5 * MARK_FLOATS, 'five chips');
  assert.deepEqual(drawn.cracked, [{ middle: [0, 10, 1], radius: 1, face: [0, -1, 0], share: 0.5, seed: 0.25 }]);
  const broken: WorkShown = { kind: 'rock', crack: 1, seed: 0.25, broken: true, face: [1, 0, 0] };
  const east = scene.frame(frame({ now: 1.5, act: actOf(ROCK, broken), look: ROCK }));
  assert.deepEqual(east.cracked[0]?.face, [1, 0, 0], 'struck from the east, it cracks from the east');
  assert.deepEqual(scene.frame(frame({ now: 1.6, spent: [ROCK] })).cracked[0]?.face, [1, 0, 0], 'and lies so, spent');
  scene.frame(frame({ now: 1.7, standing: new Set([ROCK.index]) }));
  assert.deepEqual(
    scene.frame(frame({ now: 1.8, spent: [ROCK] })).cracked[0]?.face,
    [0, -1, 0],
    'stood again: its own',
  );
  const reaped: WorkShown = { kind: 'patch', down: [2, 0] };
  const reaping = scene.frame(frame({ now: 2, act: actOf(PATCH, reaped), look: PATCH }));
  assert.deepEqual(
    reaping.worked.map((plant) => plant.at),
    [
      [2, 20],
      [0, 20],
    ],
    'the plants cut go under, in the order cut',
  );
});
