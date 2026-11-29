import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Person } from '../network/accounts.ts';
import { fakeInterface, wordsIn } from '../ui/uiForTests.ts';
import type { Row } from './rosterRows.ts';
import { rowNode } from './rosterTab.ts';

const person = (more: Partial<Person> = {}): Person => ({
  name: 'Bo',
  tag: 'SALT',
  emblem: 'plain_sail',
  level: 12,
  place: null,
  ...more,
});
const row = (who: Person): Row => ({
  key: who.name,
  person: who,
  words: 'Overlook',
  dim: false,
  leads: false,
  actions: [],
});

test('a Roster row shows the title its player wears beside their name and tag; none worn shows nothing', () => {
  const { ui } = fakeInterface(1280, 720);
  assert.deepEqual(wordsIn(rowNode(ui, row(person({ title: 'fathomless' })), false, 400)).slice(0, 3), [
    'Bo',
    '[SALT]',
    'FATHOMLESS',
  ]);
  assert.ok(!wordsIn(rowNode(ui, row(person({ title: null })), false, 400)).includes('FATHOMLESS'));
});
