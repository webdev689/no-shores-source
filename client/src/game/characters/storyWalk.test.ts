import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nodeOfRoom } from '../rooms.ts';
import { beginWalk, endWalk, heardTask, walkOn, walkRoom, walkRun, walking } from './storyWalk.ts';

test('on a walk of the story each place on its way is its test copy at the task last heard, and nothing else is', () => {
  endWalk();
  assert.equal(walkRoom('overlook-social'), null, 'off a walk, the real rooms');
  beginWalk('k3j4h5g6', 0);
  assert.equal(walkRoom('overlook-social'), 'node-overlook-social--story-0--test-k3j4h5g6');
  heardTask(1);
  heardTask(null);
  assert.equal(walkRoom('saltgrass-downs'), 'node-saltgrass-downs--story-1--test-k3j4h5g6', 'at the task heard');
  assert.equal(walkRoom('highwater-fells'), null, 'a place off the story’s way is no copy');
  assert.equal(walkRun('node-saltgrass-downs--mission-1'), 'node-saltgrass-downs--mission-1--story-1--test-k3j4h5g6');
  for (const room of [
    walkRoom('overlook-social'),
    walkRoom('saltgrass-downs'),
    walkRun('node-saltgrass-downs--mission-1'),
  ])
    assert.equal(nodeOfRoom(room ?? '')?.test, true, `${room} is a test room the page reads`);
  assert.equal(nodeOfRoom(walkRun('node-saltgrass-downs--mission-1') ?? '')?.mission, 'mission-1');
  assert.equal(nodeOfRoom(walkRoom('overlook-social') ?? '')?.story, 1);
  endWalk();
  assert.equal(walking(), null);
});

test('leaving a place on the walk goes on along the story’s way: Overlook to the mission’s zone, back, then done', () => {
  beginWalk('k3j4h5g6', 1);
  const wayDown = [{ goal: { node: 'saltgrass-downs', place: 'The cave mouth' } }];
  const orders = [{ goal: { node: 'overlook-social' } }];
  assert.deepEqual(walkOn('overlook-social', wayDown), { node: 'saltgrass-downs', landing: 'Shingle Landing' });
  assert.deepEqual(walkOn('saltgrass-downs', orders), { node: 'overlook-social', landing: null });
  assert.equal(walkOn('overlook-social', orders), null, 'the story done there: the walk is over');
  endWalk();
  assert.equal(walkOn('overlook-social', wayDown), null, 'off a walk, leaving is leaving');
});
