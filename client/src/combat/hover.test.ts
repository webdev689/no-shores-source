import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOVER_M } from '../player/animaPoses.ts';
import { SPELLS } from '../network/artMessages.ts';
import type { Fighting } from './fighting.ts';
import { hoverLift, liftIn } from './hover.ts';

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

test('a caster aloft stays aloft through a recast, its storm made anew while the Tempest holds', () => {
  const NONE = { crit: 0, expose: 0, charge: 0, haste: 0, linked: 0, veiled: 0, tempest: 0, lashes: 0 };
  const storm = (id: number, age: number) => ({ id, kind: SPELLS.tempest, caster: 1, age });
  const fight = (roomTick: number, tempest: number, ...spells: object[]) =>
    ({
      roomTick,
      player: 1,
      own: { statuses: { ...NONE, tempest } },
      others: new Map(),
      spells: { spells: new Map(spells.map((spell, index) => [index, spell])) },
    }) as unknown as Fighting;
  const one = fight(200, 380, storm(5, 100));
  assert.ok(liftIn(one, 1, 0) > HOVER_M - 0.05, 'aloft');
  // The same fight a tick on: the room has replaced the storm with a recast's, aged 0, the status made whole.
  Object.assign(one, fight(201, 480, storm(6, 0)));
  assert.ok(liftIn(one, 1, 0) > HOVER_M - 0.05, 'still aloft, not dropped to rise again');
  const fresh = fight(300, 480, storm(7, 0));
  assert.equal(liftIn(fresh, 1, 0), 0, 'a first cast rises from the ground');
});
