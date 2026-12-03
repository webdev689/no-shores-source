import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOVER_M } from '../player/animaPoses.ts';
import { SPELLS } from '../network/artMessages.ts';
import { STATUS_FLOATS, UNTRIMMED_FLOATS } from '../rules/fighters.ts';
import type { Fighting } from './fighting.ts';
import { hoverLift, liftIn, liftOf } from './hover.ts';

test('a Tempest lifts its caster over its first 0.3 s, holds them up with a slow bob, and sets them down', () => {
  const still = (age: number, left: number) => hoverLift(age, left, 0, 0);
  assert.equal(still(0, 480), 0, 'on the ground as it is cast');
  assert.ok(Math.abs(still(9, 471) - HOVER_M / 2) < 1e-9, 'half way up half way through the rise');
  assert.equal(still(18, 400), HOVER_M);
  const settling = still(400, 9);
  assert.ok(settling < HOVER_M / 2 && settling > HOVER_M * 0.4, `settling over its last 0.3 s: ${settling}`);
  assert.equal(still(480, 0), 0, 'down as it ends');
  const bobs = [0, 0.4, 0.8, 1.2].map((clock) => hoverLift(100, 300, clock, 0));
  assert.ok(Math.max(...bobs) - Math.min(...bobs) <= 0.08 + 1e-9, 'a bob of a hand at most');
  assert.ok(Math.max(...bobs) > HOVER_M, 'and moving');
  assert.equal(HOVER_M, 1.2, 'as the Arts file holds it');
});

test('over its last 2 s the hover sags a little before it settles', () => {
  const still = (left: number) => hoverLift(300, left, 0, 0);
  assert.equal(still(121), HOVER_M, 'held up until its last 2 s');
  assert.ok(still(60) < HOVER_M - 0.08 && still(60) > HOVER_M - 0.2, `sagging: ${still(60)}`);
  assert.ok(still(20) < still(60), 'lower still as it ends');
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

const QUIET = { crit: 0, expose: 0, charge: 0, haste: 0, linked: 0, veiled: 0, tempest: 0, lashes: 0 };
/** A fight the hover reads: its tick, the own Tempest's ticks left as predicted, the room's storms and the others. */
const aloftFight = (roomTick: number, tempest: number, storms: { caster: number; age: number }[] = [], others = []) =>
  ({
    roomTick,
    player: 1,
    own: { statuses: { ...QUIET, tempest } },
    others: new Map(others),
    spells: {
      spells: new Map(storms.map((storm, index) => [index, { id: index, kind: SPELLS.tempest, ...storm }])),
    },
  }) as unknown as Fighting;

test("the player's own Tempest rises from its predicted release, a lead before the room's storm", () => {
  const fight = aloftFight(300, 480);
  liftIn(fight, 1, 0);
  Object.assign(fight, aloftFight(301, 479));
  liftIn(fight, 1, 1 / 60);
  // The room's storm comes a lead later, aged 0: the rise is the prediction's, two ticks in.
  Object.assign(fight, aloftFight(302, 478, [{ caster: 1, age: 0 }]));
  const lift = liftIn(fight, 1, 2 / 60);
  assert.ok(lift > 0 && lift < HOVER_M / 2, `rising, not risen: ${lift}`);
});

test('a hover cut short settles from where it hung over 0.3 s, never snapping down', () => {
  const fight = aloftFight(400, 300, [{ caster: 1, age: 100 }]);
  const hung = liftIn(fight, 1, 5);
  assert.ok(hung > HOVER_M - 0.05);
  // Killed: the Tempest is gone at once, the storm with it.
  Object.assign(fight, aloftFight(401, 0));
  assert.ok(Math.abs(liftIn(fight, 1, 5 + 1 / 60) - hung) < 0.1, 'still up as it ends');
  const half = liftIn(fight, 1, 5 + 0.15 + 1 / 60);
  assert.ok(half > hung * 0.3 && half < hung * 0.7, `half way down: ${half}`);
  assert.equal(liftIn(fight, 1, 5.4), 0, 'down');
});

test('a hover is worked out once a player a frame, and a player who leaves aloft is let go', () => {
  const fighter = new Float64Array(UNTRIMMED_FLOATS);
  fighter[UNTRIMMED_FLOATS - STATUS_FLOATS + 6] = 300;
  const storms = [{ caster: 2, age: 100 }];
  const fight = aloftFight(500, 0, storms, [[2, { body: {}, fighter }]] as never);
  let scans = 0;
  const spells = (fight as unknown as { spells: { spells: Map<number, unknown> } }).spells;
  const kept = spells.spells;
  Object.defineProperty(spells, 'spells', { get: () => (scans++, kept) });
  liftIn(fight, 2, 1);
  liftIn(fight, 2, 1);
  liftIn(fight, 2, 1);
  assert.ok(scans <= 1, `the storms scanned ${scans} times in one frame`);
  assert.ok(liftOf(fight, 2) > HOVER_M - 0.05, 'aloft as last worked out');
  (fight.others as Map<number, unknown>).delete(2);
  liftIn(fight, 1, 2);
  assert.equal(liftOf(fight, 2), 0, 'gone with them');
});

test('a Tempest cast again while the figure settles rises on from where it has come down to', () => {
  const fight = aloftFight(600, 300, [{ caster: 1, age: 100 }]);
  liftIn(fight, 1, 7);
  Object.assign(fight, aloftFight(601, 0, [{ caster: 1, age: 101 }]));
  liftIn(fight, 1, 7 + 1 / 60);
  const settling = liftIn(fight, 1, 7 + 0.15);
  // Cast again: the page's own Tempest holds once more while the room's old storm is still up.
  Object.assign(fight, aloftFight(611, 480, [{ caster: 1, age: 110 }]));
  const cast = liftIn(fight, 1, 7 + 0.15 + 1 / 60);
  assert.ok(Math.abs(cast - settling) < 0.15, `on from ${settling}, not ${cast}`);
  Object.assign(fight, aloftFight(612, 479, [{ caster: 1, age: 111 }]));
  const next = liftIn(fight, 1, 7 + 0.15 + 2 / 60);
  assert.ok(next >= cast - 0.02 && next < HOVER_M - 0.1, `rising, not snapped up: ${next}`);
});
