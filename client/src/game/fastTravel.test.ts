import assert from 'node:assert/strict';
import { test } from 'node:test';
import { state } from '../network/gearForTests.ts';
import type { GearAsk, GearState } from '../network/gearMessages.ts';
import { FIGHTING } from './toShip.ts';
import { TRAVELLED, fastTravel } from './fastTravel.ts';

/** A room that answers each ask with `answer` on its second wait. */
function room(answer: number) {
  let gear: GearState = state({ answered: 7 });
  const asked: GearAsk[] = [];
  let waits = 0;
  const node = { landings: [{ name: 'Shingle Landing' }, { name: 'The Sunken Gate' }, { name: 'Hollow Coven' }] };
  const foot = { fallen: false, node, gear: { gear, ask: (ask: GearAsk) => asked.push(ask) } };
  const wait = () => {
    waits += 1;
    if (waits === 2) {
      gear = { ...gear, answer, answered: gear.answered + 1 };
      foot.gear = { ...foot.gear, gear };
    }
    return Promise.resolve();
  };
  return { foot, wait, asked };
}

test('a fast travel veils the picture while the room moves the player, and says why where it refuses', async () => {
  const yes = room(TRAVELLED);
  const veils: (string | null)[] = [];
  const notes: string[] = [];
  await fastTravel(
    () => yes.foot,
    2,
    { veil: (words) => void veils.push(words) },
    (words) => notes.push(words),
    { wait: yes.wait, drawn: () => true },
  );
  assert.deepEqual(yes.asked, [{ kind: 97, node: 2 }], 'the zone by its number');
  assert.deepEqual(veils, ['Travelling to Hollow Coven', null]);
  assert.equal(notes.length, 0, 'nothing to say');
  const struck = room(FIGHTING);
  veils.length = 0;
  await fastTravel(
    () => struck.foot,
    1,
    { veil: (words) => void veils.push(words) },
    (words) => notes.push(words),
    { wait: struck.wait, drawn: () => true },
  );
  assert.deepEqual(veils, ['Travelling to The Sunken Gate', null], 'lifted at once on a refusal');
  assert.deepEqual(notes, ['You cannot fast travel while fighting.']);
  const fallen = { ...room(TRAVELLED).foot, fallen: true };
  await fastTravel(
    () => fallen,
    1,
    { veil: () => assert.fail('no veil') },
    (words) => notes.push(words),
  );
  assert.equal(notes.at(-1), 'You cannot fast travel while fallen.', 'refused at once, as the room would');
  const before = notes.length;
  await fastTravel(
    () => room(TRAVELLED).foot,
    3,
    { veil: () => assert.fail('no veil') },
    (words) => notes.push(words),
  );
  assert.equal(notes.length, before, 'a zone the node has not goes nowhere');
});

test('a fast travel waits for its own answer and the ground drawn, and leaves a trip begun meanwhile its veil', async () => {
  // Another ask's 100 (a chest out of reach) answers first: no word of this one's, so it waits on for its own.
  const other = room(100);
  const veils: (string | null)[] = [];
  let looks = 0;
  const drawn = () => (looks += 1) > 3;
  const answered = { ...other, wait: () => (looks > 0 ? Promise.resolve() : other.wait()) };
  const travel = fastTravel(() => other.foot, 2, { veil: (words) => void veils.push(words) }, assert.fail, {
    wait: answered.wait,
    drawn,
  });
  await Promise.resolve();
  other.foot.gear = { ...other.foot.gear, gear: { ...other.foot.gear.gear, answer: TRAVELLED, answered: 99 } };
  await travel;
  assert.deepEqual(veils, ['Travelling to Hollow Coven', null], 'travelled on its own answer');
  assert.ok(looks > 3, 'the veil waited for the ground there');
  const yes = room(TRAVELLED);
  veils.length = 0;
  // Who stands on foot: the player setting out, then none, as a gate walked through meanwhile takes them.
  let looked = 0;
  const here = () => (looked++ === 0 ? yes.foot : null);
  await fastTravel(here, 1, { veil: (words) => void veils.push(words) }, assert.fail, {
    wait: yes.wait,
    drawn: () => true,
  });
  assert.deepEqual(veils, ['Travelling to The Sunken Gate'], 'a gate walked through meanwhile keeps its veil');
});
