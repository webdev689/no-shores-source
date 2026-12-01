import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startCombatRules } from './combatRules.ts';
import { ACT_NUMBERS } from './fishingRules.ts';

const compiled = new WebAssembly.Module(
  await readFile(new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)).catch(
    () => {
      throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
    },
  ),
);

test("the page's act agrees to the bit with the room's through a whole scripted fight", async () => {
  // fishing_door_tests.rs writes it: a hooked fighter's act, 1,500 ticks of buttons and the room's act after them.
  const text = await readFile(new URL('../../../target/fishing/act_script.json', import.meta.url), 'utf8').catch(() => {
    throw new Error('run `cargo test -p room-wasm` first: it writes target/fishing/act_script.json');
  });
  const script = JSON.parse(text) as { start: number[]; steps: [number, number, number][]; end: number[] };
  const rules = startCombatRules(compiled);
  let act: Float64Array | null = Float64Array.from(script.start);
  for (const [held, attack, yawDeg] of script.steps) act = rules.fishStep(act, held === 1, attack === 1, yawDeg);
  assert.deepEqual(Array.from(act ?? []), script.end);
});

test('a fresh act winds while Use is held, and numbers that are no act step to none', () => {
  const rules = startCombatRules(compiled);
  const fresh = rules.fishStep(null, true, false, 0);
  assert.equal(fresh?.length, ACT_NUMBERS);
  assert.equal(fresh?.[0], 0, 'still winding');
  assert.equal(rules.fishStep(new Float64Array(3), true, false, 0), null);
});

test('the Test Ground takes a cast over its pond and nowhere else', () => {
  const rules = startCombatRules(compiled);
  assert.equal(rules.setGround(null), true);
  assert.equal(rules.fishSpot([8, 21, 0], Math.PI, 0, false, true), 0, 'looking south over the pond');
  assert.equal(rules.fishSpot([8, 21, 0], 0, 0, false, true), 189, 'looking north: no water there');
  assert.equal(rules.fishSpot([8, 21, 0], Math.PI, 0, true, true), 190, 'a social space');
});

test("the schools near a point are the sea law's, each in its cell", () => {
  const rules = startCombatRules(compiled);
  const schools = rules.schoolsNear(30_000, 40_000, 3000, 7200);
  assert.ok(schools.length > 0);
  for (const school of schools) {
    assert.ok(Math.hypot(school.x - 30_000, school.y - 40_000) <= 3000);
    assert.equal(Math.floor(school.x / 1500), school.column);
    assert.equal(school.hour, 2);
  }
});
