import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { MADE_HAIR_COLOURS, hairRamp, raceSkinOf } from './skins.ts';

/** A ramp of 16 steps from dark to light in one hue. */
const ramp = (red: number, green: number, blue: number) =>
  Array.from({ length: 16 }, (unused, step) => [red * (step + 1), green * (step + 1), blue * (step + 1)] as const);
const forge = {
  bodies: {
    male: {
      '*': {
        black: ramp(5, 5, 6),
        brown: ramp(10, 7, 4),
        auburn: ramp(11, 6, 4),
        red: ramp(9, 4, 2),
        blond: ramp(12, 11, 3),
        grey: ramp(11, 11, 11),
        white: ramp(13, 13, 13),
      },
      khajiit: { brown: ramp(9, 8, 5) },
    },
  },
};
const PARENTS: Readonly<Record<string, readonly string[]>> = {
  chestnut: ['brown', 'auburn'],
  copper: ['red'],
  ash: ['grey', 'blond'],
  platinum: ['blond', 'white'],
  raven: ['black'],
};
const light = (colour: readonly number[]) => colour.reduce((total, value) => total + value, 0);

test('each made hair colour is 16 steps, darkest first, and none of its parents', () => {
  assert.deepEqual([...MADE_HAIR_COLOURS].sort(), Object.keys(PARENTS).sort());
  for (const colour of MADE_HAIR_COLOURS) {
    const made = hairRamp(forge, 'male', null, colour);
    assert.ok(made, colour);
    assert.equal(made.length, 16, colour);
    made.forEach((step, index) => {
      assert.ok(
        step.every((value) => Number.isInteger(value) && value >= 0 && value <= 255),
        `${colour} ${index}`,
      );
      if (index > 0) assert.ok(light(step) >= light(made[index - 1] ?? []), `${colour} darkest first at ${index}`);
    });
    for (const parent of PARENTS[colour] ?? [])
      assert.notDeepEqual(made, hairRamp(forge, 'male', null, parent), `${colour} is not ${parent}`);
  }
});

test("raven keeps black's light, a cold blue in its light steps alone", () => {
  const raven = hairRamp(forge, 'male', null, 'raven') ?? [];
  const black = hairRamp(forge, 'male', null, 'black') ?? [];
  raven.forEach((step, index) => assert.ok(Math.abs(light(step) - light(black[index] ?? [])) <= 2, `step ${index}`));
  const [red = 0, , blue = 0] = raven[15] ?? [];
  const [blackRed = 0, , blackBlue = 0] = black[15] ?? [];
  assert.ok(blue - red > blackBlue - blackRed + 20, 'its lightest step bluer than black');
  const [darkRed = 0, , darkBlue = 0] = raven[0] ?? [];
  assert.ok(Math.abs(darkBlue - darkRed) <= 2, 'its darkest step as black');
});

test("a made colour takes a race's own parent where the forge has one, the body's elsewhere", () => {
  assert.notDeepEqual(hairRamp(forge, 'male', 'khajiit', 'chestnut'), hairRamp(forge, 'male', null, 'chestnut'));
  assert.equal(hairRamp(forge, 'male', null, 'constructor'), null, 'a name of no colour is none');
  assert.equal(hairRamp(forge, 'female', null, 'chestnut'), null, 'a body the forge has no hair for has none');
});

test("a beast's shade takes each layer drawn in its own skin, helmed and hooded too, and no other", () => {
  const skins = { bodies: {} };
  for (const race of ['khajiit', 'argonian'])
    for (const layer of [`body_${race}`, `body_${race}_helmed`, `face_${race}`, `face_hooded_${race}`]) {
      const shaded = raceSkinOf(skins, layer, 'male', race, 0, 1);
      assert.ok(shaded, layer);
      const rgb = [100, 150, 200];
      shaded(rgb);
      assert.deepEqual(rgb, [60, 90, 120], `${layer}: the deepest shade`);
      assert.equal(raceSkinOf(skins, layer, 'male', race, 0, 0.5), null, `${layer}: the middle shade as drawn`);
    }
  assert.equal(raceSkinOf(skins, 'shirt', 'male', 'khajiit', 0, 1), null, 'a garment keeps its own colours');
  assert.equal(
    raceSkinOf(skins, 'body_argonian', 'male', 'khajiit', 0, 1),
    null,
    "another race's body is not this one's",
  );
});
