import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import course from '../../../content/testground/course.json' with { type: 'json' };
import { BINDS } from '../player/input.ts';
import { NO_TOUCH } from '../player/touch.ts';
import { touchActs } from '../player/touchControls.ts';
import { startMovementRules } from '../rules/movementRules.ts';
import { controls, playerFights } from './playerFightForTests.ts';

const built = (name: string) =>
  readFile(new URL(`../../../target/wasm32-unknown-unknown/release/${name}.wasm`, import.meta.url)).catch(() => {
    throw new Error(`${name}.wasm is not built: run \`npm run wasm\` first`);
  });
const compiled = new WebAssembly.Module(await built('room_wasm'));
const movement = await startMovementRules(await built('movement_wasm'));
movement.setCourse(course.blocks);
const fightingPlayer = playerFights(compiled, movement);

/** The player with `right` drawn and a line out, the rod in hand as the game's `footFishing.ts` holds it while it
 *  waits for the bite: each input's word to the rod on whether the attack was pressed, kept. */
function angler(right: string | null) {
  const played = fightingPlayer(right);
  played.walker.rod = { tool: { tool: 'rod', strike: null, dip: 0, mark: null }, move: null };
  const strikes: boolean[] = [];
  played.fighting.angling = {
    out: true,
    tick: (_sequence, _yaw, _pitch, swing) => {
      strikes.push(swing);
      return { rod: 1, out: true };
    },
  };
  return { ...played, strikes };
}

for (const right of ['sword_iron', 'bow_long_iron', 'pistolet_l', null])
  test(`with a line out the attack is the rod's strike, ${right ?? 'bare hands'} in hand, and draws nothing`, () => {
    const { frame, strikes, walker } = angler(right);
    const drawn = walker.wornDress.outfit.drawn;
    frame(controls());
    frame(controls(['swing'], ['swing']));
    frame(controls(['swing']));
    frame(controls());
    assert.ok(strikes.includes(true), `struck: ${JSON.stringify(strikes)}`);
    assert.equal(walker.wornDress.outfit.drawn, drawn, 'the weapon left as it was');
    assert.equal(BINDS.ranged, false, "the pad's triggers not turned round for a bow put away");
  });

test("a life skill's tool in hand puts a drawn bow away: no sights, the pad's triggers and a tap swing the tool", () => {
  const { frame, walker } = fightingPlayer('bow_long_iron');
  frame(controls());
  assert.equal(BINDS.ranged, true, 'the bow drawn');
  walker.tool = { tool: { tool: 'woodaxe', strike: null, dip: 0, mark: null }, move: null };
  // An act holds the fight's hands while it works.
  const shown = frame(controls(), null, true, undefined, false);
  assert.equal(walker.shownDress.outfit.drawn, false, 'the bow away');
  assert.equal(shown.reticle, null, 'no sights');
  assert.equal(BINDS.ranged, false);
  assert.ok(
    touchActs({ ...NO_TOUCH, tap: { x: 200, y: 300 } }, 'foot', BINDS.ranged).taps.has('swing'),
    'a tap swings',
  );
  walker.tool = null;
  frame(controls());
  assert.equal(walker.shownDress.outfit.drawn, true, 'drawn again once the tool is put down');
});
