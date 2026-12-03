import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startCombatRules } from '../../rules/combatRules.ts';
import { actView } from './fishAct.ts';
import { FootFishing, ROD_HELD, lineDeed, told } from './footFishing.ts';
import { CAST, REEL, STRIKE } from './fishWords.ts';
import { LinePrediction } from './linePrediction.ts';

const compiled = new WebAssembly.Module(
  await readFile(new URL('../../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)).catch(
    () => {
      throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
    },
  ),
);
const rules = startCombatRules(compiled);
rules.setGround(null);

/** The player on the Test Ground at the pond's north edge, facing it (south) or away. */
const here = (yaw: number, rod = true) => ({
  feet: [8, 21, 0] as const,
  yaw,
  pitch: 0,
  rod,
  mounted: false,
  able: true,
  social: false,
  pond: true,
  menu: false,
});

test('E offers a cast only with the rod, facing water the rules take', () => {
  const fishing = new FootFishing(rules);
  assert.equal(fishing.offer(here(Math.PI))?.words, CAST);
  assert.equal(fishing.offer(here(0)), null, 'facing the dry ground');
  assert.equal(fishing.offer(here(Math.PI, false)), null, 'no rod');
});

test('Use held casts, its ring gathering with the wind, and the line flies once let go', () => {
  const fishing = new FootFishing(rules);
  fishing.offer(here(Math.PI));
  fishing.hold(true);
  const first = fishing.tick(1, Math.PI, false);
  assert.deepEqual(first, { rod: ROD_HELD, out: true });
  for (let sequence = 2; sequence <= 50; sequence++) fishing.tick(sequence, Math.PI, false);
  const winding = actView(fishing.line.act ?? []);
  assert.equal(lineDeed(winding)?.words, CAST);
  assert.ok((lineDeed(winding)?.held ?? 0) > 0.4);
  fishing.hold(false);
  fishing.tick(51, Math.PI, false);
  assert.equal(actView(fishing.line.act ?? []).phase, 'fly');
  assert.equal(fishing.offer(here(Math.PI))?.words, '', 'nothing said while the line is in the air');
});

test("the page's line set to the room's word and stepped on matches the room's own, however late the word", () => {
  // The room's line, stepped on every input, and the page's, told the room's act a few inputs late.
  const room = new LinePrediction(rules);
  const page = new LinePrediction(rules);
  const pressed = (sequence: number) => ({ held: sequence < 50 || sequence % 3 !== 0, attack: sequence % 41 === 0 });
  room.cast(1, false, 3);
  page.cast(1, false, 3);
  const told: Float64Array[] = [];
  for (let sequence = 2; sequence <= 400; sequence++) {
    const { held, attack } = pressed(sequence);
    room.step(sequence, held, attack, 3 + sequence * 0.001);
    page.step(sequence, held, attack, 3 + sequence * 0.001);
    told.push(Float64Array.from(room.act ?? []));
    // The room's word on input `sequence - 6`, as a link six inputs behind brings it.
    const word = told[sequence - 8];
    if (word) page.heard(word, sequence - 6);
    assert.deepEqual(Array.from(page.act ?? []), Array.from(room.act ?? []), `input ${sequence}`);
  }
});

test("the room taking a cast it holds no line for lets the page's go", () => {
  const page = new LinePrediction(rules);
  page.cast(10, false, 0);
  page.heard(null, 9);
  assert.ok(page.out, 'not yet taken');
  page.heard(null, 10);
  assert.equal(page.act, null);
});

test('a line ended tells how: the fish, a trophy and its size, a weapon, or that it got away', () => {
  const ended = (ending: number) => {
    const act = new Float64Array(47);
    [act[0], act[1]] = [5, ending];
    return act;
  };
  const seen = { player: 1, from: [0, 0, 0] as const, trophy: false, record: true, sizeCm: 41, skin: 0 };
  assert.deepEqual(
    told({ ...seen, act: ended(0), caught: 5 }, () => ''),
    {
      words: 'Copper Bream',
      fish: 5,
      size: '41 cm',
      record: true,
      weapon: false,
    },
  );
  assert.equal(told({ ...seen, act: ended(0), caught: 18, trophy: true, sizeCm: 488 }, () => '')?.size, '4.9 m');
  assert.equal(told({ ...seen, act: ended(0), caught: 18, trophy: true }, () => '')?.words, 'Trophy Storm Marlin');
  assert.equal(told({ ...seen, act: ended(0), caught: 255 }, () => 'A sword from the water')?.weapon, true);
  assert.equal(told({ ...seen, act: ended(1), caught: -1 }, () => '')?.words, 'It got away');
  assert.equal(told({ ...seen, act: ended(2), caught: -1 }, () => '')?.words, 'The hook slipped');
  assert.equal(
    told({ ...seen, act: ended(4), caught: -1 }, () => ''),
    null,
    'put away says nothing',
  );
});

test('the strike and the reel are the deeds at the bite and in the fight', () => {
  const act = new Float64Array(47);
  act[0] = 3;
  assert.equal(lineDeed(actView(act))?.words, STRIKE);
  [act[0], act[40]] = [4, 0.25];
  assert.deepEqual(lineDeed(actView(act)), { words: REEL, held: 0.25 });
});

test('each catch is told once, a second one cast from the same spot along the same line too', () => {
  const fishing = new FootFishing(rules);
  const landed = (dice: number) => {
    const act = new Float64Array(47);
    [act[0], act[1], act[5], act[6], act[45], act[46]] = [5, 0, 12, 90, dice, dice + 1];
    return { player: 1, act, from: [8, 21, 0] as const, caught: 5, sizeCm: 41, trophy: false, record: false, skin: 0 };
  };
  fishing.heard([landed(7)], 1, 0);
  assert.equal(fishing.takeTold(() => '')?.fish, 5, 'the first catch');
  assert.equal(
    fishing.takeTold(() => ''),
    null,
    'told once',
  );
  fishing.heard([landed(9)], 1, 0);
  assert.equal(fishing.takeTold(() => '')?.fish, 5, 'the next, with the same throw and bearing');
});
