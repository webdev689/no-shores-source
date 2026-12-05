import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BrokenCourse, type LaidBox } from './brokenCourse.ts';
import type { Block } from './movementRules.ts';

const block = (minX: number): Block => ({ minX, minY: 0, maxX: minX + 1, maxY: 1, top: 1, bottom: 0 });
const box = ({ minX, minY, maxX, maxY, top, bottom }: Block): LaidBox => [minX, minY, maxX, maxY, top, bottom];

test('a course is handed on without what lies broken, in its own order, and forgotten for another ground', () => {
  const sent: (readonly Block[])[] = [];
  const course = new BrokenCourse((blocks) => sent.push(blocks));
  const [one, two, three] = [block(0), block(2), block(4)];
  course.setCourse([one, two, three]);
  course.setBreakables([[box(two)], [box(three)]]);
  course.setBroken([0b01]);
  assert.deepEqual(sent.at(-1), [one, three], 'the first broken');
  course.setBroken([0b01]);
  assert.equal(sent.length, 2, 'nothing handed on again for the same bits');
  course.setBroken([0b00]);
  assert.deepEqual(sent.at(-1), [one, two, three], 'stood again where it was');
  // Into a dungeon: its own course, its own bits, which never lay the course before over it.
  course.forget();
  course.setBroken([0b11]);
  assert.equal(sent.length, 3, 'a dungeon snapshot hands on no course from before');
});
