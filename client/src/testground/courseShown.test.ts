import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARK_FLOATS } from '../combat/marks.ts';
import { CHOP } from '../game/skills/chopAct.ts';
import type { WorkDrawn } from '../game/skills/workShown.ts';
import { courseLook } from './courseLooks.ts';
import { type CourseLaid, courseMarks } from './courseShown.ts';

const FROM = [0, 0] as const;
const TREE = courseLook({ index: 0, x: 0, y: -4, skill: 'forestry' }, FROM);
const ROCK = courseLook({ index: 1, x: 6, y: -2, skill: 'quarrying' }, FROM);
const NOTHING: WorkDrawn = { worked: [], cracked: [], marks: [], heard: [] };

/** Each corner laid in `marks`, its place. */
const corners = (marks: readonly number[]) =>
  Array.from({ length: marks.length / MARK_FLOATS }, (_unused, corner) =>
    marks.slice(corner * MARK_FLOATS, corner * MARK_FLOATS + 3),
  );

test('the trunk stands as wide as the axe meets it as high as the axe reaches, and narrows only above', () => {
  if (TREE.shape?.kind !== 'tree') throw new Error('a tree');
  const { foot, radius } = TREE.shape;
  const laid: CourseLaid = { key: '', marks: [] };
  const low = corners(courseMarks([TREE], [], NOTHING, 0, laid)).filter((corner) => (corner[2] ?? 0) <= CHOP.high);
  assert.ok(low.length > 0);
  for (const [east = 0, south = 0] of low)
    assert.ok(Math.abs(Math.hypot(east - foot[0], south - foot[1]) - radius) < 1e-9, `${east}, ${south}`);
});

test('the boulder is as round as the pick meets it: its top as high over its middle as its side is out', () => {
  if (ROCK.shape?.kind !== 'rock') throw new Error('a rock');
  const { middle, radius } = ROCK.shape;
  const tops = corners(courseMarks([ROCK], [], NOTHING, 0, { key: '', marks: [] })).map((corner) => corner[2] ?? 0);
  assert.ok(Math.max(...tops) - middle[2] > radius * 0.85, 'no squashed top');
});

test("the nodes are laid again only as their work changes; the ponds' water moves every frame", () => {
  const laid: CourseLaid = { key: '', marks: [] };
  courseMarks([TREE, ROCK], [], NOTHING, 0, laid);
  const first = laid.marks;
  courseMarks([TREE, ROCK], [], { ...NOTHING }, 1, laid);
  assert.equal(laid.marks, first, 'the same work: kept');
  if (ROCK.shape?.kind !== 'rock') throw new Error('a rock');
  const cracked = [{ ...ROCK.shape, face: [1, 0, 0] as const, share: 0.5, seed: 0.3 }];
  courseMarks([TREE, ROCK], [], { ...NOTHING, cracked }, 2, laid);
  assert.notEqual(laid.marks, first, 'the rock cracked: laid again');
  const pond = { index: 3, x: -6, y: 3, skill: 'fishing' } as const;
  const [still, moved] = [0, 1].map((now) => courseMarks([], [pond], NOTHING, now, laid));
  assert.notDeepEqual(still, moved, 'its sheen goes round');
});
