import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SHOOTER_FEEL, VOLLEY_RELOAD } from '../firstperson/shotMachine.ts';
import { type WeaponKind, swingFrameSeconds } from '../firstperson/weaponMachine.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import { FIGHTER_FLOATS, fighterView } from '../rules/fighters.ts';
import { BODY_FLOATS } from '../rules/movementRules.ts';
import { KINDS } from './gear.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

/** A player at rest holding `arms`, in the combat crate's order (as the rules' own agreement test lays one). */
function holding(arms: number): Float64Array {
  const fighter = new Float64Array(FIGHTER_FLOATS);
  fighter.set([0, 2, 0, 0, 0, 0, Math.PI, 0, 0, 0, 1]);
  fighter.set([0, arms, 1, 100, 100, 100, 100, 0, 0, Math.PI, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0], BODY_FLOATS);
  return fighter;
}

// The first person draws a swing by its own copy of the swing law, so it is held here to the rules' own ticks.
test('the first person’s strike frames land and end each swing on the ticks the rules do', () => {
  const rules = startCombatRules(compiled);
  const kinds: readonly WeaponKind[] = ['dagger', 'sword', 'mace', 'flail', 'axe', 'warhammer', 'staff'];
  for (const kind of kinds) {
    const arms = rules.armsCode(`${kind}_iron`, null, true);
    assert.notEqual(arms, 0, `${kind}: a weapon the rules know`);
    const intent = new Float64Array([
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0.1,
      0,
      Number.NaN,
      Number.NaN,
      Number.NaN,
      0,
    ]);
    const { action } = fighterView(rules.predict(holding(arms), intent, 1, arms, []).fighter);
    assert.equal(action.kind, 'attack', `${kind}: swinging`);
    if (action.kind !== 'attack') continue;
    const frame = swingFrameSeconds(kind);
    assert.deepEqual([Math.round(frame * 2 * 60), Math.round(frame * 5 * 60)], [action.strike, action.end], kind);
  }
});

// The hands load as the rules' reload ends (`Hands.loaded`), so each gun's own cycle is held to the rules': shorter,
// it would show loaded while the rules still reload.
test("each gun's first-person cycle is its rules' cycle, by its Reload speed", () => {
  const rules = startCombatRules(compiled);
  const cycleOf = (kind: string) => 1 / (rules.itemStats(KINDS.indexOf(kind as (typeof KINDS)[number]), [])[3] ?? 1);
  for (const kind of ['crossbow', 'thunderlock', 'pistolet'] as const) {
    const feel = SHOOTER_FEEL[kind];
    const hands = feel.frames / feel.fps + feel.reload;
    assert.ok(Math.abs(hands - cycleOf(kind)) < 0.02, `${kind}: the hands ${hands} s, the rules ${cycleOf(kind)} s`);
  }
  // A brace's right gun fires, waits out its frames and the reload of both: the rules' whole cycle of the pair.
  const pistolet = SHOOTER_FEEL.pistolet;
  const brace = pistolet.frames / pistolet.fps + VOLLEY_RELOAD;
  const pair = 2 * cycleOf('double_pistolet');
  assert.ok(Math.abs(brace - pair) < 0.02, `a brace: the hands ${brace} s, the rules ${pair} s`);
});
