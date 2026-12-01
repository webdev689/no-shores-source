import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_TOUCH, type TouchRead } from './touch.ts';
import { touchActs } from './touchControls.ts';

const read = (more: Partial<TouchRead>): TouchRead => ({ ...NO_TOUCH, ...more });

test('on foot the stick walks as far as it leans, and runs at its rim', () => {
  const acts = touchActs(read({ stick: { x: -0.5, y: 0.8 }, running: true }), 'foot', false);
  assert.equal(acts.amounts.get('forward'), 0.8);
  assert.equal(acts.amounts.get('left'), 0.5);
  assert.ok(!acts.held.has('back') && !acts.held.has('right'));
  assert.ok(acts.held.has('run'));
});

test('a tap swings, fires a bow or gun drawn, or uses what it lands on, and moves a waiting line on', () => {
  const tap = read({ tap: { x: 10, y: 20 } });
  assert.deepEqual([...touchActs(tap, 'foot', false).taps].sort(), ['continue', 'swing']);
  assert.ok(touchActs(tap, 'foot', true).taps.has('guard'), 'a ranged weapon fires on the guard');
  const used = touchActs(tap, 'foot', false, (spot) => spot.x === 10);
  assert.ok(used.taps.has('use') && !used.taps.has('swing'));
});

test('a hold guards while it holds, a hold too quick for a frame presses the guard once, and a swipe dodges', () => {
  assert.ok(touchActs(read({ holding: true, holdBegan: true }), 'foot', false).held.has('guard'));
  const quick = touchActs(read({ holdBegan: true, holdEnded: true }), 'foot', false);
  assert.ok(quick.taps.has('guard') && !quick.held.has('guard'));
  assert.ok(touchActs(read({ swipe: { x: 1, y: 0 } }), 'foot', false).taps.has('dodge'));
});

test('at the helm the stick steers and sails; in a sea fight a held finger aims, its drag turns, its lift fires', () => {
  const helm = touchActs(read({ stick: { x: 1, y: -0.5 } }), 'helm', false);
  assert.equal(helm.amounts.get('steerRight'), 1);
  assert.equal(helm.amounts.get('heaveTo'), 0.5);
  assert.ok(!helm.taps.has('swing'));
  const aiming = touchActs(read({ pressing: true, drag: { x: 4, y: 2 } }), 'fight', false);
  assert.ok(aiming.held.has('aim'));
  assert.deepEqual(aiming.look, { x: 4, y: 2 });
  assert.ok(touchActs(read({ lifted: { x: 1, y: 1 } }), 'fight', false).taps.has('fire'));
});

test('a window up takes every touch', () => {
  const acts = touchActs(read({ stick: { x: 1, y: 0 }, tap: { x: 1, y: 1 } }), 'menu', false);
  assert.equal(acts.held.size + acts.taps.size, 0);
});
