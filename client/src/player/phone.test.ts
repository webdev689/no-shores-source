import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PHONE, phoneAsked, phoneFrame, phoneOf } from './phone.ts';

test('a finger on a view under 600 px on its short side plays as a phone, upright or sideways; a tablet does not', () => {
  assert.ok(phoneOf(390, 844, true));
  assert.ok(phoneOf(844, 390, true), 'sideways');
  assert.ok(!phoneOf(768, 1024, true), 'a tablet keeps the PC layout');
  assert.ok(!phoneOf(390, 844, false), 'a narrow window under a mouse');
  assert.ok(!phoneOf(0, 0, true), 'a view not yet laid');
});

test('the address can ask for the phone anywhere, or never', () => {
  assert.equal(phoneAsked('?phone=1'), true);
  assert.equal(phoneAsked('?x=2&phone=0'), false);
  assert.equal(phoneAsked('?x=2'), null);
  assert.ok(phoneOf(1920, 1080, false, true));
  assert.ok(!phoneOf(390, 844, true, false));
});

test('each frame says whether the phone is held upright, and the view', () => {
  phoneFrame(844, 390, true, null);
  assert.deepEqual([PHONE.on, PHONE.upright, PHONE.width, PHONE.height], [true, false, 844, 390]);
  phoneFrame(1920, 1080, false, null);
  assert.equal(PHONE.on, false);
});
