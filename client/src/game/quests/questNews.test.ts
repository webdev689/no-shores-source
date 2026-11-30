import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MISSIONS } from '../missions.ts';
import type { QuestLine } from './questBook.ts';
import { type Kept, ordersBetween } from './questNews.ts';

const [mission] = MISSIONS;
if (!mission) throw new Error('the missions file holds the first mission');

/** A story quest of the test's own: the first mission's last fight cleared, then its boss's. */
const QUESTS: readonly QuestLine[] = [
  {
    id: 'fixture-mission',
    name: 'Fixture mission',
    faction: 0,
    story: true,
    begin: 'fixtureBegin',
    tasks: [mission.fights.at(-1)?.place ?? '', mission.boss.place].map((place, nth) => ({
      id: `fight-${nth}`,
      task: 'Fixture fight',
      goals: [{ kind: 'clear', text: 'Fixture clear', node: `${mission.node}--${mission.id}`, place }],
    })),
  },
];

/** The story's place: on task `task`, its counts `counts`. */
const onTask = (task: number, counts: readonly number[]): Kept => ({
  quest: 1,
  task,
  counts,
  done: [0],
  offered: 0,
  fails: [],
  figures: [],
  pledge: 1,
  aurem: 0,
  earned: [],
  choices: [],
  houseGifts: 0,
});

test('a mission’s boss cleared gives its notice, Thule’s orders, and a fight before it gives none', () => {
  assert.deepEqual(ordersBetween(onTask(0, [0]), onTask(1, [0]), QUESTS), [], 'a fight before the boss gives nothing');
  assert.deepEqual(ordersBetween(onTask(1, [0]), { ...onTask(1, [1]), done: [1] }, QUESTS), [
    { title: mission.orders.title, line: mission.orders.line, icon: null },
  ]);
  assert.deepEqual(ordersBetween(onTask(1, [1]), onTask(1, [1]), QUESTS), [], 'once, as it is met');
  // A latecomer told every clear at once passes both tasks in one word, and is given it too.
  assert.equal(ordersBetween(onTask(0, [0]), { ...onTask(1, [1]), done: [1] }, QUESTS).length, 1);
});
