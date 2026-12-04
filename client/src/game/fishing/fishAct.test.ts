import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { ROD_FLY_S, ROD_TUG_S } from '../../firstperson/rodFrames.ts';
import { WEAPON_CAUGHT } from '../../network/anglerMessages.ts';
import { TOLD } from '../../network/seaHarbour.ts';
import { answerText } from '../../player/refusals.ts';
import { ACT_NUMBERS } from '../../rules/fishingRules.ts';
import { type ActView, ENDINGS, FLY_S, LINE_NEAR_M, PHASES, TUG_S, actView, lineBeats, lineOut } from './fishAct.ts';
import { castOf } from './fishWorld.ts';

test("the page reads every field of the room's act where the rules lay it", async () => {
  // fishing_door_tests.rs writes it: an act mid-fight, its numbers and its fields by name.
  const text = await readFile(new URL('../../../../target/fishing/act_fields.json', import.meta.url), 'utf8').catch(
    () => {
      throw new Error('run `cargo test -p room-wasm` first: it writes target/fishing/act_fields.json');
    },
  );
  const { numbers, phase, ending, ...fields } = JSON.parse(text) as Record<string, number | boolean> & {
    numbers: number[];
    phase: number;
    ending: number;
  };
  assert.equal(numbers.length, ACT_NUMBERS);
  const view = actView(numbers);
  assert.equal(view.phase, PHASES[phase]);
  assert.equal(view.ending, ENDINGS[ending]);
  for (const [name, value] of Object.entries(fields)) assert.equal(view[name as keyof typeof view], value, name);
  assert.equal(lineOut(numbers), view.phase !== 'done');
  assert.equal(lineOut(null), false, 'no act is no line');
});

test("the rod in the hand keeps the act's flight and bite", () => {
  assert.deepEqual([ROD_FLY_S, ROD_TUG_S], [FLY_S, TUG_S]);
});

test("the page's flight, bite, nearest line and landing are the room's", async () => {
  // page_numbers_tests.rs writes them, the landing of a cast 7.5 m from (3, -2) along 120 degrees.
  const written = await readFile(new URL('../../../../target/protocol/room-numbers.json', import.meta.url), 'utf8');
  const { fishing } = JSON.parse(written) as {
    fishing: { tugS: number; flyS: number; lineNearM: number; landing: [number, number] };
  };
  assert.deepEqual([TUG_S, FLY_S, LINE_NEAR_M], [fishing.tugS, fishing.flyS, fishing.lineNearM]);
  const { at } = castOf([3, -2, 0], 120, 7.5);
  assert.ok(Math.hypot(at[0] - fishing.landing[0], at[1] - fishing.landing[1]) < 1e-9, `${at} vs ${fishing.landing}`);
});

test("fishing's numbers the page copies are the room's, and each refusal says its own words", async () => {
  // Written by `cargo test -p room` (public/page_numbers_tests.rs).
  const written = await readFile(new URL('../../../../target/protocol/room-numbers.json', import.meta.url), 'utf8');
  const { fishing } = JSON.parse(written) as {
    fishing: { weaponCaught: number; castRefused: number; noWater: number; shipNotAtRest: number; fishShort: number };
  };
  assert.deepEqual([WEAPON_CAUGHT, TOLD.CAST_REFUSED], [fishing.weaponCaught, fishing.castRefused]);
  assert.equal(answerText(fishing.noWater), 'Cast at the water.');
  assert.equal(answerText(fishing.shipNotAtRest), 'Bring the ship to rest.');
  assert.equal(answerText(fishing.fishShort), 'Not enough fish.');
});

test('a line sounds as it is thrown, lands, nibbles, bites, darts, is reeled, is landed or lost; first seen, nothing', () => {
  const view = (changes: Partial<ActView>): ActView => ({ ...actView(new Float64Array(ACT_NUMBERS)), ...changes });
  const [wind, fly, wait, tug, haul] = PHASES.map((phase) => view({ phase }));
  assert.deepEqual(lineBeats(null, fly), [], 'a line first seen');
  assert.deepEqual(lineBeats(wind, fly), ['cast']);
  assert.deepEqual(lineBeats(fly, wait), ['plop']);
  assert.deepEqual(lineBeats(wait, view({ phase: 'wait', nibble: 0.1 })), ['nibble']);
  assert.deepEqual(lineBeats(view({ phase: 'wait', nibble: 0.1 }), view({ phase: 'wait', nibble: 0.5 })), [], 'once');
  assert.deepEqual(lineBeats(wait, tug), ['bite']);
  assert.deepEqual(lineBeats(tug, view({ phase: 'haul', darting: true })), ['splash']);
  assert.deepEqual(lineBeats(view({ phase: 'haul', darting: true }), view({ phase: 'haul', darting: true })), []);
  assert.deepEqual(lineBeats(haul, view({ phase: 'haul', reeling: true })), ['reel'], 'the reel taken up');
  assert.deepEqual(
    lineBeats(view({ phase: 'haul', reeling: true }), view({ phase: 'haul', reeling: true })),
    [],
    'held',
  );
  const done = (ending: ActView['ending']) => lineBeats(haul, view({ phase: 'done', ending }));
  assert.deepEqual(
    ENDINGS.map(done),
    [['landed'], [], ['snap'], ['snap'], []],
    'landed, missed, slipped, slow, put away',
  );
  assert.deepEqual(lineBeats(view({ phase: 'done' }), wind), [], 'a new cast wound');
});
