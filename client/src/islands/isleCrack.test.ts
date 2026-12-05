import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CRACK } from '../veinCrack.ts';
import { CRACKED_MOST, CRACK_WGSL, FRAME_TAIL_FLOATS, ROCK_TEXEL_M, layCracks } from './isleCrack.ts';

test("the islands' frame holds the seconds and each cracked rock from the eye, as the crack's WGSL reads them", () => {
  const tail = new Float32Array(FRAME_TAIL_FLOATS);
  const rock = { middle: [10, 20, 3] as const, radius: 1.5, face: [0, -1, 0] as const, share: 0.5, seed: 0.25 };
  layCracks(tail, 7, [rock, ...Array.from({ length: CRACKED_MOST }, () => rock)], [4, 5, 1]);
  assert.deepEqual([tail[0], tail[1]], [7, CRACKED_MOST], 'the seconds, then as many rocks as it holds');
  assert.deepEqual(Array.from(tail.subarray(4, 16)), [
    6,
    15,
    2,
    1.5,
    0,
    -1,
    0,
    0.5,
    250,
    Math.fround(CRACK.cellTexels * ROCK_TEXEL_M),
    0,
    0,
  ]);
  layCracks(tail, 8, [], [0, 0, 0]);
  assert.deepEqual([tail[1], tail[4]], [0, 0], 'none cracked, none left over');
  for (const part of [CRACK.shade, CRACK.own, CRACK.heart]) assert.ok(CRACK_WGSL.includes(`${part}`), `${part}`);
});
