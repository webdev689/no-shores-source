import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wordsIn } from '../../ui/uiForTests.ts';
import {
  athericCardNode,
  athericCards,
  athericFinds,
  athericOffered,
  athericTalkAt,
  lampCold,
} from './athericBounty.ts';

test('Lanternfall’s bounty held on its third step: two done, the third under way with its count, the last to come', () => {
  const [card] = athericCards([{ id: 'lanternfall', step: 2, count: 37, finished: false }]);
  assert.equal(card?.name, 'Lanternfall');
  assert.deepEqual(
    card?.steps.map((step) => [step.state, step.count, step.target]),
    [
      ['done', 1, 1],
      ['done', 5, 5],
      ['under way', 37, 100],
      ['to come', 0, 1],
    ],
  );
  const said = card ? wordsIn(athericCardNode(card)) : [];
  assert.ok(said.includes('37/100'));
  assert.ok(said.includes('3. Defeat 100 foes there with a thunderlock'));
  assert.ok(
    !said.some((line) => line.includes('heavier than it looks')),
    'the find’s words are its moment’s, not the card’s',
  );
});

test('a bounty finished shows every step done; one not held shows no card', () => {
  const [card] = athericCards([{ id: 'lanternfall', step: 0, count: 0, finished: true }]);
  assert.ok(card?.steps.every((step) => step.state === 'done'));
  assert.ok(card && wordsIn(athericCardNode(card)).includes('Lanternfall is yours'));
  assert.deepEqual(athericCards([]), []);
  assert.deepEqual(athericCards(undefined), []);
});

test('the fourth lamp stands cold only for one on Lanternfall’s last step, on Saltmere', () => {
  const last = [{ id: 'lanternfall', step: 3, count: 0, finished: false }];
  assert.equal(lampCold(last, 'continent-1', 4), true);
  assert.equal(lampCold(last, 'continent-1', 3), false, 'another lamp');
  assert.equal(lampCold(last, 'continent-2', 4), false, 'another island');
  assert.equal(lampCold([{ ...last[0]!, step: 2 }], 'continent-1', 4), false, 'an earlier step');
  assert.equal(lampCold([{ ...last[0]!, finished: true }], 'continent-1', 4), false, 'finished');
  assert.equal(lampCold(undefined, 'continent-1', 4), false);
});

test('a keeper’s quest’s card says who gave it and ticks each piece held; a found one names its find', () => {
  const [reef] = athericCards([{ id: 'the_reefwall', step: 0, count: 1, finished: false, pieces: ['reef_iron'] }]);
  assert.equal(reef?.start, 'From the Armorsmith');
  assert.deepEqual(
    reef?.steps[0]?.pieces.map((piece) => [piece.name, piece.held]),
    [
      ['Living Coral', false],
      ['Reef Iron', true],
      ['The Old Boss', false],
    ],
  );
  const said = reef ? wordsIn(athericCardNode(reef)) : [];
  assert.ok(said.includes('ATHERIC QUEST') && said.includes('Reef Iron'));
  assert.ok(!said.includes('1/3'), 'a step of pieces ticks each, with no gauge');
  const [gullwing] = athericCards([{ id: 'gullwing', step: 1, count: 12, finished: false }]);
  assert.equal(gullwing?.start, 'Found: Storm-Split Stave');
  assert.ok(gullwing && wordsIn(athericCardNode(gullwing)).includes('12/150'));
});

test('a find and each piece are told as they come; the cold lantern is told in its passages instead', () => {
  const found = athericFinds([], [{ id: 'gullwing', step: 0, count: 0, finished: false }]);
  assert.deepEqual(found, [
    {
      key: 'atheric-find-gullwing',
      name: 'Storm-Split Stave',
      words: 'Bowwood split by lightning. It hums when the weather turns.',
    },
  ]);
  assert.deepEqual(athericFinds([], [{ id: 'lanternfall', step: 0, count: 0, finished: false }]), []);
  const before = [{ id: 'deepwatch', step: 0, count: 1, finished: false, pieces: ['keepers_lens'] }];
  const after = [{ ...before[0]!, count: 2, pieces: ['keepers_lens', 'drowned_log'] }];
  assert.deepEqual(
    athericFinds(before, after).map((each) => each.name),
    ['The Drowned Log'],
  );
  assert.equal(athericTalkAt(after, 'mage'), false, 'the pieces not all held');
  assert.equal(athericTalkAt([{ ...before[0]!, step: 1 }], 'mage'), true, 'bring them to the Mage');
  assert.equal(athericOffered(undefined, 24, 'mage')?.id, 'deepwatch');
  assert.equal(athericOffered(before, 30, 'mage'), null, 'held');
});
