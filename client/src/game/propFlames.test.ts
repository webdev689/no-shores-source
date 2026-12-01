import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EventProp } from '../city/eventProps.ts';
import { Built, packBuilt } from './builtModule.ts';
import { DRAWN_MATERIALS, STRIDE, propFires, withoutFlames } from './eventPropsPack.ts';
import { pieceProp } from './decor/dwellingLooks.ts';
import { uniqueModel } from './decor/uniqueLooks.ts';

const GLOW = DRAWN_MATERIALS.indexOf('glow');
/** How many of a packed module's drawn triangles are glow, crystal's included. */
const glowing = ({ vertices, indices }: { vertices: ArrayBuffer; indices: Uint32Array }) => {
  const view = new DataView(vertices);
  let count = 0;
  for (let k = 0; k < indices.length; k += 3) if (view.getUint8((indices[k] ?? 0) * STRIDE + 16) === GLOW) count++;
  return count;
};
const standing = (module: string, more: Partial<EventProp> = {}): EventProp => ({
  module,
  at: [10, 20, 1],
  turn: 0,
  scale: 1,
  rise: 1,
  lid: 0,
  glow: 1,
  ...more,
});

test("a candle's flame and a brazier's three tongues burn the game's fire; a lantern's glass, coals, a painted flame and a glowing core keep their glow", () => {
  const built = new Built();
  // A candle's flame, as the unique pieces' candles are made.
  built.frustum('glow', 4, [0.02, 0.003], [1, 1.07], true, [0, 0]);
  // A brazier's flame: three tongues leaning together, their feet overlapping.
  for (const [x, tall] of [
    [2, 0.75],
    [2.09, 0.55],
    [1.91, 0.45],
  ] as const)
    built.frustum('glow', 6, [0.15, 0], [1, 1 + tall], false, [x, 0]);
  // Its coals, lower than wide.
  built.ball('glow', [2.5, 0, 1], 0.09);
  // A lantern's glass, as wide at its top as anywhere.
  built.box('glow', [4, -0.1, 1], [4.2, 0.1, 1.26]);
  // A banner's flame, flat, rising to a point.
  const flat = (y: number): [number, number, number][] => [
    [6, y, 1],
    [6.2, y, 1],
    [6.11, y, 1.4],
    [6.09, y, 1.4],
  ];
  built.hull('glow', flat(0), flat(0.02));
  // A chapel's glowing core: tall, but flat-topped.
  built.frustum('glow', 10, [0.14, 0.14], [0, 5], true, [8, 0]);
  const whole = packBuilt(built, [9, 1, 5]);
  const packed = withoutFlames('flames-test', whole);
  assert.equal(glowing(whole) - glowing(packed), 16 + 3 * 12, "the candle's and the tongues' triangles go");
  assert.equal(packed.crystalFrom, packed.indices.length);
  const fires = propFires([standing('flames-test', { turn: Math.PI / 2, scale: 2 })]);
  assert.equal(fires.length, 2, 'one for the candle, one for the brazier');
  const [candle, brazier] = [...fires].sort((one, other) => one.sizeM - other.sizeM);
  assert.ok(Math.abs((candle?.sizeM ?? 0) - 0.14) < 1e-6, 'sized to its flame, at the piece’s size');
  assert.ok(Math.abs((brazier?.sizeM ?? 0) - 1.5) < 1e-6, 'as tall as its tallest tongue');
  // Turned a quarter: its east is south.
  assert.deepEqual(
    candle?.at.map((part) => Math.round(part * 1000) / 1000),
    [10, 20, 3],
  );
  assert.deepEqual(
    brazier?.at.map((part) => Math.round(part * 1000) / 1000),
    [10, 24, 3],
  );
  assert.equal(candle?.casts, false, 'its light is the piece’s lamp');
  assert.deepEqual(propFires([standing('flames-test', { rise: 0.5 })]), [], 'none while it rises');
});

test("a votive rack placed in a home burns a fire at each of its candles, and none of their glowing shapes is drawn; a lantern's glass stays", () => {
  const rack = uniqueModel('votive-rack');
  assert.ok(rack);
  const placed = pieceProp({ piece: 'votive-rack', x: 1, y: 2, z: 0, turn: 0, size: 1 });
  const packed = withoutFlames(placed.module, rack);
  assert.equal(glowing(packed), 0, 'no candle flame drawn as a shape');
  const fires = propFires([placed]);
  assert.equal(fires.length, 12, 'five, four and three candles');
  assert.ok(fires.every((fire) => Math.abs(fire.sizeM - 0.07) < 1e-6));
  const lectern = uniqueModel('lamplighters-lectern');
  assert.ok(lectern);
  assert.equal(glowing(withoutFlames('decor-lamplighters-lectern', lectern)), 0, "the lectern's lamp burns");
  const lantern = uniqueModel('dawn-lantern');
  assert.ok(lantern);
  assert.equal(glowing(withoutFlames('decor-dawn-lantern', lantern)), glowing(lantern), 'an enclosed light');
  assert.deepEqual(propFires([pieceProp({ piece: 'dawn-lantern', x: 0, y: 0, z: 0, turn: 0, size: 1 })]), []);
});

test("a ritual circle's tongues, their feet close though they do not meet, burn as one fire; a hearth's apart, each its own", () => {
  const built = new Built();
  // The sanctum's ritual circle: three thin tongues whose feet stand within half the tallest's height.
  for (const [x, y, tall] of [
    [3.226, 3.335, 0.252],
    [3.051, 3.187, 0.216],
    [3.226, 3.172, 0.383],
  ] as const)
    built.frustum('glow', 6, [0.03, 0], [1, 1 + tall], false, [x, y]);
  // A great hearth's two tongues, further apart than half their height.
  for (const x of [6, 6.36]) built.frustum('glow', 6, [0.08, 0], [1, 1.6], false, [x, 0]);
  withoutFlames('flames-feet', packBuilt(built, [9, 1, 2]));
  const fires = propFires([standing('flames-feet', { at: [0, 0, 0] })]).sort((one, other) => one.at[0] - other.at[0]);
  assert.equal(fires.length, 3, 'the circle one fire, the hearth two');
  assert.ok(Math.abs((fires[0]?.sizeM ?? 0) - 0.383) < 1e-3, 'the circle as tall as its tallest tongue');
});
