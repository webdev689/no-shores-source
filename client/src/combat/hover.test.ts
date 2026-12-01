import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOVER_M } from '../player/animaPoses.ts';
import { hoverLift } from './hover.ts';

test('a Tempest lifts its caster over its first 0.3 s, holds them up with a slow bob, and sets them down', () => {
  const still = (age: number, left: number) => hoverLift(age, left, 0, 0);
  assert.equal(still(0, 480), 0, 'on the ground as it is cast');
  assert.ok(Math.abs(still(9, 471) - HOVER_M / 2) < 1e-9, 'half way up half way through the rise');
  assert.equal(still(18, 400), HOVER_M);
  assert.ok(Math.abs(still(400, 9) - HOVER_M / 2) < 1e-9, 'settling over its last 0.3 s');
  assert.equal(still(480, 0), 0, 'down as it ends');
  const bobs = [0, 0.4, 0.8, 1.2].map((clock) => hoverLift(100, 300, clock, 0));
  assert.ok(Math.max(...bobs) - Math.min(...bobs) <= 0.08 + 1e-9, 'a bob of a hand at most');
  assert.ok(Math.max(...bobs) > HOVER_M, 'and moving');
  assert.equal(HOVER_M, 1.2, 'as the Arts file holds it');
});
