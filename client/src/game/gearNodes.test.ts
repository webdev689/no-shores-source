import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS, rebind } from '../player/binds.ts';
import { BINDS } from '../player/input.ts';
import { EMBLEMS, emblemOf } from '../plus/emblemArt.ts';
import { boundKey, emblemNode, pictureNode, plateNode } from './gearNodes.ts';

test("a footer's control is shown by the key it is bound to now, and a gesture by its name", () => {
  BINDS.set(DEFAULTS);
  assert.deepEqual(['Right-click', 'details', 'character', 'Esc'].map(boundKey), ['Right-click', 'X', 'I', 'Esc']);
  const moved = rebind(DEFAULTS, { id: 'details', device: 'keys', place: 0 }, 'v').binds;
  BINDS.set(moved ?? DEFAULTS);
  assert.equal(boundKey('details'), 'V', 'rebound, the footer names the new key');
  BINDS.set(DEFAULTS);
});

test("a long thin icon is laid on its tile's diagonal, as a weapon is, unless the forge drew it standing", () => {
  const tall = { width: 10, height: 40, pixels: new Uint8ClampedArray(10 * 40 * 4).fill(255) };
  const laid = pictureNode(tall, 48, 1);
  assert.deepEqual([laid.width, laid.height], [48, 48], 'turned across the whole tile');
  const standing = pictureNode({ ...tall, upright: true }, 48, 1);
  assert.deepEqual([standing.width, standing.height], [10, 40], 'standing as drawn, at whole pixels');
});

test("an emblem stands at a whole multiple of its cells at every caller's size, the fine drawing from 48 up", () => {
  const whole = (node: ReturnType<typeof emblemNode>, fine: boolean, what: string) => {
    const pixel = node.picture?.pixel;
    assert.ok(pixel && typeof node.width === 'number' && typeof node.height === 'number', what);
    const [across, down] = [node.width / pixel.width, node.height / pixel.height];
    assert.ok(Number.isInteger(down) && down >= 1 && across === down, `${what}: ${across} by ${down}`);
    assert.equal(pixel.height, fine ? 48 : 24, `${what}: ${fine ? 'fine' : 'small'}`);
  };
  const emblem = EMBLEMS[0] ?? emblemOf(0);
  // Signs: a roster's, a tile's, a quest's, a crest's, the Compendium's and a seal's.
  for (const [side, fine] of [
    [24, false],
    [34, false],
    [48, true],
    [56, true],
    [72, true],
    [96, true],
    [112, true],
    [192, true],
  ] as const)
    whole(emblemNode(emblem, 'sign', 24, side, side), fine, `sign at ${side}`);
  // The company's and Appearance's plates, the menu's and a slot's banners.
  whole(emblemNode(emblem, 'plate', 120, 240, 48), true, 'plate');
  whole(emblemNode(emblem, 'banner', 300, 1200, 96), true, "the menu's banner");
  whole(emblemNode(emblem, 'banner', 300, 900, 72), false, "a slot's banner");
  // A row's band, as the roster and another player's details lay it.
  for (const height of [48, 96]) {
    const band = plateNode(emblem, height, 0, []).children?.[0];
    assert.ok(band && typeof band === 'object');
    whole(band, true, `band at ${height}`);
  }
});

test('the moving emblem shows the frame of the moment, each its own picture key', () => {
  const vale = emblemOf('forged_in_the_vale');
  const keys = new Set<string>();
  const real = performance.now;
  try {
    for (let frame = 0; frame < 24; frame++) {
      performance.now = () => (frame * 1000) / 8 + 1;
      keys.add(emblemNode(vale, 'banner', 300, 1200, 96).picture?.key ?? '');
    }
  } finally {
    performance.now = real;
  }
  assert.equal(keys.size, 12, 'twelve frames, the same twelve on each loop, so each is laid once and kept');
});
