import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Aloft, Point, ShotName } from '../rules/fightRules.ts';
import type { Mark } from './effects.ts';
import {
  BALL_DRAWN,
  ballPictures,
  CHAIN_HALF_M,
  GRAPE_OPEN_M,
  GRAPE_OPEN_S,
  GRAPE_PELLETS,
  GRAPE_SHUT_M,
  spinOf,
  SPIN_PER_S,
} from './shotPictures.ts';

const BORE_M = 0.07;
const HERE: Point = [100, 50, 10];
/** An eye astern of the ball and over it, looking along the shot. */
const EYE: Point = [100, 20, 25];

const ball = (shot: ShotName, flown = 0.5, launch: Point = [0, 60, 6]): Aloft => ({
  at: HERE,
  radius: BORE_M,
  shot,
  flown,
  launch,
});
const offOf = (mark: Mark): Point => [mark.x - HERE[0], mark.y - HERE[1], mark.z - HERE[2]];
const lengthOf = (vector: Point) => Math.hypot(...vector);
const near = (actual: number, wanted: number, within = 1e-9) => Math.abs(actual - wanted) <= within;
/** How far a mark's offset lies along the line from the eye to the ball: none, where it is laid across it. */
const alongLook = (mark: Mark) => {
  const look = [HERE[0] - EYE[0], HERE[1] - EYE[1], HERE[2] - EYE[2]] as const;
  const off = offOf(mark);
  return (off[0] * look[0] + off[1] * look[1] + off[2] * look[2]) / lengthOf(look);
};

test('a round shot is one iron ball, drawn twice its size and as large as the ships are drawn', () => {
  const [mark, ...rest] = ballPictures(ball('round'), HERE, EYE, 3);
  assert.equal(rest.length, 0);
  assert.deepEqual([mark?.x, mark?.y, mark?.z, mark?.blend], [...HERE, undefined]);
  assert.ok(near(mark?.radius ?? 0, BORE_M * BALL_DRAWN * 3));
  assert.ok(
    (mark?.colour ?? [1, 1, 1]).every((value) => value < 0.2),
    'dark iron',
  );
});

test("grapeshot is DFO's five small balls in a ring about its line, opening as the bag splits in flight", () => {
  const shut = ballPictures(ball('grape', 0), HERE, EYE);
  const open = ballPictures(ball('grape', GRAPE_OPEN_S * 2), HERE, EYE);
  assert.equal(shut.length, GRAPE_PELLETS);
  const round = BORE_M * BALL_DRAWN;
  assert.ok(
    shut.every((mark) => near(mark.radius, round * 0.42) && !mark.blend),
    'each a small ball',
  );
  assert.ok(
    shut.every((mark) => lengthOf(offOf(mark)) <= GRAPE_SHUT_M + 1e-9),
    'all but together as it leaves',
  );
  const spread = open.map((mark) => lengthOf(offOf(mark)));
  assert.ok(
    spread.every((metres) => metres >= GRAPE_OPEN_M * 0.7 - 1e-9 && metres <= GRAPE_OPEN_M + 1e-9),
    `opened to its ${GRAPE_OPEN_M} m: ${spread.join(', ')}`,
  );
  assert.ok(
    [...shut, ...open].every((mark) => near(alongLook(mark), 0, 1e-9)),
    'laid across the line to the eye',
  );
});

test('chain shot is two halves tumbling across its line with three links between', () => {
  const marks = ballPictures(ball('chain'), HERE, EYE);
  const [one, other, ...links] = marks;
  assert.equal(links.length, 3);
  assert.ok(one && other);
  assert.ok(near(lengthOf(offOf(one)), CHAIN_HALF_M) && near(lengthOf(offOf(other)), CHAIN_HALF_M));
  assert.ok(near(one.x - HERE[0], -(other.x - HERE[0])) && near(one.z - HERE[2], -(other.z - HERE[2])), 'either side');
  const round = BORE_M * BALL_DRAWN;
  assert.ok(near(one.radius, round * 0.8) && links.every((link) => near(link.radius, round * 0.24)));
  assert.ok(
    marks.every((mark) => near(alongLook(mark), 0, 1e-9)),
    'laid across the line to the eye',
  );
  // A tenth of a second on, it has turned SPIN_PER_S a second.
  const [later] = ballPictures(ball('chain', 0.6), HERE, EYE);
  const [first, next] = [offOf(one), offOf(later ?? one)];
  const turned = Math.acos(
    (first[0] * next[0] + first[1] * next[1] + first[2] * next[2]) / (lengthOf(first) * lengthOf(next)),
  );
  assert.ok(near(turned, 0.1 * SPIN_PER_S, 1e-6), `turned ${turned}`);
});

test('heated shot is a red-hot ball in a glow, three fading glows trailing back along its way', () => {
  const launch: Point = [0, 60, 6];
  const flown = 0.5;
  const [hot, glow, ...trail] = ballPictures(ball('heated', flown, launch), HERE, EYE);
  assert.ok(hot && glow);
  assert.equal(hot.blend, undefined);
  assert.ok(hot.colour[0] > 0.5 && hot.colour[1] < 0.3, 'red-hot');
  assert.equal(glow.blend, 'glow');
  assert.equal(trail.length, 3);
  assert.ok(trail.every((mark) => mark.blend === 'glow'));
  const alphas = trail.map((mark) => mark.alpha ?? 0);
  assert.ok(alphas[0]! > alphas[1]! && alphas[1]! > alphas[2]!, 'fading');
  const going: Point = [launch[0], launch[1], launch[2] - 9.81 * flown];
  trail.forEach((mark, index) => {
    const off = offOf(mark);
    assert.ok(near(lengthOf(off), 0.7 * (index + 1), 1e-9));
    const along = (off[0] * going[0] + off[1] * going[1] + off[2] * going[2]) / (lengthOf(off) * lengthOf(going));
    assert.ok(near(along, -1, 1e-9), 'straight back along its way');
  });
});

test("a ball's turn is its own, the same on every machine that draws it", () => {
  const one = spinOf({ flown: 0, launch: [0, 60, 6] });
  assert.equal(one, spinOf({ flown: 0, launch: [0, 60, 6] }));
  assert.notEqual(one, spinOf({ flown: 0, launch: [0.4, 60, 6.1] }), "another gun's ball turned otherwise");
  assert.ok(near(spinOf({ flown: 1, launch: [0, 60, 6] }) - one, SPIN_PER_S));
});

test('a ball seen from straight above is laid across all the same', () => {
  const marks = ballPictures(ball('grape', 2), HERE, [HERE[0], HERE[1], HERE[2] + 50]);
  assert.ok(marks.every((mark) => Number.isFinite(mark.x) && near(mark.z, HERE[2])));
});
