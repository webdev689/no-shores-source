import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { FightVessel, SideName } from '../rules/fightRules.ts';
import { BURST_S, RECHARGE_S, SHIP_KEYS, shipAbilities } from './shipAbilities.ts';

const VESSEL: FightVessel = {
  ship: [0, 0, 0, 0, 0, 0, 0, 2],
  pose: [0, 0, 0, 0],
  hull: 60,
  max_hull: 60,
  sail: 40,
  max_sail: 40,
  crew: 10,
  max_crew: 10,
  state: 'afloat',
  fires: 0,
  guns: { left: [3.2, 0, 0, 0], progress: [0.6, 1, 1, 1], load: 'chain', braced: false, barrels: 4 },
  boost: [0, 1],
};
const shownOf = (more: Partial<FightVessel> = {}, laid: SideName | null = null) => {
  const [bow, port, starboard, stern, burst, brace, load] = shipAbilities({ ...VESSEL, ...more }, laid);
  assert.ok(bow && port && starboard && stern && burst && brace && load);
  return { bow, port, starboard, stern, burst, brace, load };
};
const guns = (more: Partial<FightVessel['guns']>) => ({ guns: { ...VESSEL.guns, ...more } });

test("the bar's abilities stand in order, each with the key that uses it", () => {
  const abilities = shipAbilities(VESSEL, null, { aim: 'pad:LT', burst: 'pad:LS', brace: 'pad:B', load: 'pad:Right' });
  assert.deepEqual(
    abilities.map((ability) => [ability.id, ability.name, ability.key]),
    [
      ['bow', 'Bow chasers', 'pad:LT'],
      ['port', 'Port broadside', 'pad:LT'],
      ['starboard', 'Starboard broadside', 'pad:LT'],
      ['stern', 'Stern fire barrels', 'pad:LT'],
      ['burst', 'Burst', 'pad:LS'],
      ['brace', 'Brace', 'pad:B'],
      ['load', 'Chain shot', 'pad:Right'],
    ],
  );
  assert.deepEqual(
    shipAbilities(VESSEL, null).map((ability) => ability.key),
    [SHIP_KEYS.aim, SHIP_KEYS.aim, SHIP_KEYS.aim, SHIP_KEYS.aim, 'Shift', 'C', 'Wheel'],
    'the keys as the fight takes them unbound',
  );
});

test('a broadside reloads as its share loaded and the seconds it still takes, ready once loaded', () => {
  const { port, starboard } = shownOf();
  assert.deepEqual([port.state, port.charge, port.left, port.said], ['charging', 0.6, 3.2, '4 s to reload']);
  assert.deepEqual([starboard.state, starboard.charge, starboard.said], ['ready', 1, 'ready']);
  assert.equal(shownOf(guns({ progress: [1.4, 1, 1, 1] })).port.charge, 1, 'held to whole');
  const { bow, stern } = shownOf(guns({ left: [0, 0, 2.5, 0], progress: [1, 1, 0.5, 1] }));
  assert.deepEqual([bow.state, bow.said, stern.state], ['charging', '3 s to reload', 'ready'], 'each by its own');
});

test('the battery the look bears on is lit whatever it is doing, as DFO lights it', () => {
  assert.equal(shownOf({}, 'starboard').starboard.laid, true);
  assert.equal(shownOf({}, 'starboard').starboard.said, 'laid, ready');
  assert.equal(shownOf({}, 'port').port.laid, true, 'still loading');
  assert.equal(shownOf({}, 'port').port.said, '4 s to reload');
  assert.equal(shownOf({}, 'port').starboard.laid, false, 'the other side');
  assert.equal(shownOf({}, 'bow').bow.laid, true);
  assert.equal(shownOf(guns({ braced: true }), 'starboard').starboard.laid, true, 'braced');
  assert.equal(shownOf(guns({ barrels: 0 }), 'stern').stern.laid, true, 'no fire barrel left');
  const pausing = shownOf(guns({ left: [0, 0, 0, 1.2], progress: [1, 1, 1, 0.1] }), 'stern').stern;
  assert.equal(pausing.left, 0, "the stern's pause counts no seconds");
});

test("the stern's fire barrels show how many are left, and none left cannot be rolled", () => {
  const { stern } = shownOf();
  assert.deepEqual([stern.icon, stern.count, stern.unable, stern.said], ['stern', 4, false, 'ready']);
  const empty = shownOf(guns({ barrels: 0 })).stern;
  assert.deepEqual([empty.count, empty.unable, empty.said], [0, true, 'no barrels']);
  assert.equal(shownOf().bow.count, undefined, 'the guns have no count');
});

test('the guns cannot fire while braced or once the ship is no longer afloat', () => {
  const braced = shownOf(guns({ braced: true }));
  assert.deepEqual(
    [braced.bow.unable, braced.port.unable, braced.starboard.unable, braced.stern.unable],
    [true, true, true, true],
  );
  assert.equal(braced.starboard.said, 'braced, holding fire');
  const sinking = shownOf({ state: 'sinking' });
  assert.deepEqual([sinking.port.unable, sinking.port.said], [true, 'guns silent']);
  assert.equal(shownOf().port.unable, false);
});

test('the burst runs, then recharges for its 12 s, then is ready; a ship going down cannot burst', () => {
  const running = shownOf({ boost: [0.75, 0] }).burst;
  assert.deepEqual([running.state, running.running, running.charge, running.left], ['active', 0.75, 0, 3]);
  assert.equal(running.said, 'bursting');
  const charging = shownOf({ boost: [0, 0.25] }).burst;
  assert.deepEqual([charging.state, charging.charge, charging.left], ['charging', 0.25, 0.75 * RECHARGE_S]);
  assert.equal(charging.said, '9 s to recharge');
  assert.deepEqual([shownOf().burst.state, shownOf().burst.said], ['ready', 'ready']);
  assert.equal(shownOf({ state: 'sinking' }).burst.unable, true);
});

test('the brace is in use while held; going down the ship no longer braces or loads', () => {
  assert.deepEqual(
    [shownOf(guns({ braced: true })).brace.state, shownOf(guns({ braced: true })).brace.said],
    ['active', 'braced'],
  );
  assert.equal(shownOf().brace.state, 'ready');
  const sinking = shownOf({ state: 'sinking' });
  assert.deepEqual([sinking.brace.unable, sinking.load.unable], [true, true]);
});

test('the load shows the shot the guns take, by its own picture', () => {
  for (const load of ['round', 'grape', 'chain', 'heated'] as const) {
    const shown = shownOf(guns({ load })).load;
    assert.deepEqual([shown.icon, shown.state, shown.said], [load, 'ready', 'loaded']);
  }
});

test("the burst's seconds are the rules' own", async () => {
  // Written by `cargo test -p room` (public/page_numbers_tests.rs).
  const written = await readFile(
    builtFile(new URL('../../../target/protocol/room-numbers.json', import.meta.url)),
    'utf8',
  );
  const rules = JSON.parse(written) as { burstS: number; rechargeS: number };
  assert.deepEqual([rules.burstS, rules.rechargeS], [BURST_S, RECHARGE_S]);
});
