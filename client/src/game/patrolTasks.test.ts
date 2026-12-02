import assert from 'node:assert/strict';
import { test } from 'node:test';
import { state } from '../network/gearForTests.ts';
import type { GearAsk } from '../network/gearMessages.ts';
import { BEACON_OFFER_M, PatrolNews, TASK_WORDS, beaconUse, patrolTracked } from './patrolTasks.ts';

const beacons = [
  { number: 0, x: 10, y: 0 },
  { number: 1, x: 200, y: 0 },
];

test('E at a patrol beacon within reach takes a task there, another where one is held, and nowhere else', () => {
  const asked: GearAsk[] = [];
  const ask = (each: GearAsk) => void asked.push(each);
  const gear = state({ beacons, patrol: null });
  assert.equal(beaconUse(10 + BEACON_OFFER_M + 0.5, 0, gear, ask), null, 'past its reach');
  const use = beaconUse(200, 1, gear, ask);
  assert.equal(use?.words, 'Take a patrol');
  assert.deepEqual(use?.at, [200, 0], "the beacon's place, where a phone's tap uses it");
  use?.run();
  assert.deepEqual(asked, [{ kind: 98, node: 1 }], 'the beacon by its number');
  const holding = state({ beacons, patrol: { task: 0, count: 3, target: 12 } });
  assert.equal(beaconUse(10, 0, holding, ask)?.words, 'Take another patrol');
  assert.equal(beaconUse(10, 0, state({}), ask), null, 'a zone with no patrol beacons');
});

test('the tracker shows the task held and its count, and a toast says each one done with what it paid', () => {
  assert.equal(patrolTracked(state({ patrol: null })), null);
  assert.deepEqual(patrolTracked(state({ patrol: { task: 1, count: 0, target: 1 } })), {
    name: 'Patrol',
    task: TASK_WORDS[1],
    steps: [{ text: 'Fell an Elite or stronger', count: '0/1' }],
  });
  const news = new PatrolNews();
  assert.deepEqual(news.hear(state({ patrolsDone: 2, bountyXp: 1200, bountyAurem: 72 })), [], 'not on first sight');
  assert.deepEqual(news.hear(state({ patrolsDone: 2, bountyXp: 1200, bountyAurem: 72 })), []);
  assert.deepEqual(news.hear(state({ patrolsDone: 3, bountyXp: 1200, bountyAurem: 72 })), [
    'Patrol done: 400 XP, 24 Aurem',
  ]);
});
