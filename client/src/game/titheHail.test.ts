import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readFromRoom } from '../network/messages.ts';
import type { SeenHail } from '../network/seaHarbour.ts';
import { FISH } from './fishing/fishWords.ts';
import { stormTitheLine } from './stormWords.ts';
import { TitheHail, countName, hailWords, paidWords, tenthLines } from './titheHail.ts';

const HAILED = new URL('../../../target/tithe/hailed_snapshot.bin', import.meta.url);

test('the hail the room sends names its ship and each count its tenth would take, as the card says them', async () => {
  const bytes = await readFile(HAILED).catch(() => {
    throw new Error('run `cargo test -p room-wasm` first: it writes target/tithe/hailed_snapshot.bin');
  });
  const read = readFromRoom(new Uint8Array(bytes));
  assert.equal(read?.kind, 'snapshot');
  if (read?.kind !== 'snapshot') return;
  const hail = read.hail;
  assert.ok(hail, 'the snapshot carries the hail');
  assert.equal(hail.ship, 1000, 'the ship the room placed');
  assert.deepEqual(tenthLines(hail.takes), ['123 Aurem', '4 Timber', `5 ${FISH[2]?.name}`]);
  assert.ok(hail.left > 29.9 && hail.left <= 30);
  assert.equal(hailWords('Tithe Brig', hail.left).left, '30 s to answer');
});

test('every count the tenth may take has a name', () => {
  assert.equal(countName(1, 1), 'Armor Fragments');
  assert.equal(countName(2, 0), 'Weapon Essence');
  assert.equal(countName(3, 0), 'Fruit of Dagon');
  assert.equal(countName(6, 3), 'Heartwood');
  assert.equal(paidWords([35, 9, 0, 0, 123, 6, 3, 1]), 'The Tithe took 123 Aurem, 1 Heartwood. They let you go.');
  assert.equal(paidWords([35, 9]), 'The Tithe took nothing. They let you go.');
});

/** A sea hailed as `hail` says, sailing or not, which hears what is asked. */
function sea(hail: SeenHail | null, sailing = true) {
  const asked: string[] = [];
  const stopped: number[] = [];
  const passage = { sailing, stop: () => stopped.push(1) };
  const hostiles = [{ id: 1, faction: 1, hull: 1 }];
  return { asked, stopped, sea: { sighted: { hail, hostiles, ask: (ask: string) => asked.push(ask) }, passage } };
}

test('a hail sounds its horn and stops the voyage once, and is answered once', () => {
  const hail: SeenHail = { ship: 1, takes: [[0, 0, 12]], left: 21.4 };
  let horns = 0;
  const card = new TitheHail(() => (horns += 1));
  const { sea: hailed, asked, stopped } = sea(hail);
  card.frame(hailed);
  card.frame(hailed);
  assert.equal(horns, 1);
  assert.equal(stopped.length, 1, 'stopped so nothing the page set sails on by itself');
  assert.equal(card.standing, hail);
  card.answer(hailed, true);
  card.answer(hailed, false);
  assert.deepEqual(asked, ['pay-tenth'], 'one answer');
  assert.equal(card.standing, null, 'the card stands no more');
  card.frame(sea(null).sea);
  card.frame(sea({ ...hail, ship: 2 }).sea);
  assert.equal(horns, 2, 'another ship hails');
});

test('refusing asks the sea to refuse, and the sea’s word on the tenth, a chase and its end reads plainly', () => {
  const card = new TitheHail(() => undefined);
  const { sea: hailed, asked } = sea({ ship: 4, takes: [], left: 3 });
  card.frame(hailed);
  card.answer(hailed, false);
  assert.deepEqual(asked, ['refuse-tenth']);
  assert.equal(stormTitheLine([37, 5, 4]), 'You run. The Tithe ship gives chase.');
  assert.equal(stormTitheLine([36, 5]), 'The Tithe ship gives up the chase.');
  assert.equal(stormTitheLine([34, 5, 4]), null, 'a hail is the card’s');
});

test('the sea’s word on its storms: one sighted and which way, sailing in and out, a strike and a chart', () => {
  assert.equal(stormTitheLine([38, 10, 6, 14]), 'A storm to the west.');
  assert.equal(stormTitheLine([39, 10, 1]), 'You sail into the storm.');
  assert.equal(stormTitheLine([39, 10, 0]), 'You come out of the storm.');
  assert.equal(stormTitheLine([40, 10, 0, 0.06, 0.1]), 'Lightning strikes the ship.');
  assert.equal(stormTitheLine([40, 10, 1]), 'A chart, wrapped in the wrack.');
});
