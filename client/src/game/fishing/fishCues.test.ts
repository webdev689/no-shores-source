import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type ActView, actView } from './fishAct.ts';
import { cuesOf } from './fishCues.ts';
import { caughtNotice, waterWeapon } from './fishNews.ts';

const view = (phase: number, set: Record<number, number> = {}): ActView => {
  const act = new Float64Array(47);
  act[0] = phase;
  for (const [index, value] of Object.entries(set)) act[Number(index)] = value;
  return actView(act);
};
const last = () => ({ ratchet: -1, strain: -1 });

test('the rod sounds as the line leaves it, lands, is nibbled, bitten, reeled, strained, slips the hook and lands a fish', () => {
  assert.deepEqual(cuesOf(view(0), view(1), null, 0, last()), ['cast']);
  assert.deepEqual(cuesOf(view(1), view(2), null, 0, last()), ['plop']);
  assert.deepEqual(cuesOf(view(2), view(2, { 16: 0.6 }), null, 0, last()), ['nibble']);
  assert.deepEqual(cuesOf(view(2), view(3), null, 0, last()), ['bite']);
  const kept = last();
  assert.deepEqual(cuesOf(view(4), view(4, { 30: 1, 32: 0.8 }), null, 1, kept), ['ratchet', 'strain']);
  assert.deepEqual(cuesOf(view(4), view(4, { 30: 1, 32: 0.8 }), null, 1.05, kept), [], 'not again so soon');
  const slipped = { words: 'The hook slipped', fish: null, size: null, record: false, weapon: false };
  assert.deepEqual(cuesOf(view(4), null, slipped, 2, last()), ['slip']);
  const fish = { words: 'Copper Bream', fish: 5, size: '41 cm', record: false, weapon: false };
  assert.deepEqual(cuesOf(view(4), null, fish, 2, last()), ['landed']);
});

test("a fish's notice carries its own picture and says a record", () => {
  const notice = caughtNotice({ words: 'Trophy Storm Marlin', fish: 18, size: '4.9 m', record: true, weapon: false });
  assert.equal(notice.title, 'Trophy Storm Marlin');
  assert.equal(notice.line, '4.9 m. Your biggest yet.');
  assert.ok(notice.icon?.svg.startsWith('<svg') && notice.icon.svg.includes('<rect'));
});

test('a weapon from the water is named by the newest piece the water gave', () => {
  const gear = {
    items: [
      { id: 3, kind: 2, source: 7 },
      { id: 9, kind: 4, source: 0 },
    ],
  } as never;
  assert.equal(waterWeapon(gear), 'sword');
  assert.equal(waterWeapon(null), 'weapon');
});
