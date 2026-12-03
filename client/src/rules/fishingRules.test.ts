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
  // fishing_door_tests.rs writes it: a hooked fighter's act, its ticks of buttons and the room's act after them.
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

test("a sea island's ground takes a cast where the look meets its sea, a deck's and open ground none", () => {
  const rules = startCombatRules(compiled);
  // Land a metre up west of x = 10, the sea's floor two metres down east of it (fishing_door_tests.rs's).
  const heights = Array.from({ length: 400 }, (_unused, cell) => (cell % 20 < 10 ? 1 : -2));
  assert.ok(rules.setHeights([0, 0, 1, 20, 20, ...heights]));
  const shore = [8.5, 10, 1] as const;
  assert.equal(rules.seaAhead(shore, Math.PI / 2, 0, true), true, 'looking east over the sea');
  assert.equal(rules.seaAhead(shore, -Math.PI / 2, 0, true), false, 'looking west, inland');
  assert.equal(rules.seaAhead(shore, Math.PI / 2, 0, false), false, "a deck's grid has no sea under it");
  rules.setGround(null);
  assert.equal(rules.seaAhead(shore, Math.PI / 2, 0, true), false, 'open ground holds no sea');
});
