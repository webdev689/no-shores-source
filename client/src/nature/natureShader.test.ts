import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SLOW_CLOCK_S } from '../water/shore.ts';
import { NATURE_SHADER, SWAY } from './natureShader.ts';

test('the plants sway slowly: gusts roll by in ten seconds, a plant rocks in seven and its leaves tremble in two', () => {
  const period = (perS: number) => (2 * Math.PI) / perS;
  assert.ok(period(SWAY.gustPerS) >= 10, `a gust every ${period(SWAY.gustPerS).toFixed(1)} s`);
  assert.ok(period(SWAY.rockPerS) >= 7, `a rock every ${period(SWAY.rockPerS).toFixed(1)} s`);
  assert.ok(period(SWAY.tremblePerS) >= 2, `a tremble every ${period(SWAY.tremblePerS).toFixed(1)} s`);
});

test('every beat the plants sway on turns a whole number of times in the hour their clock wraps at', () => {
  for (const [beat, perS] of Object.entries(SWAY)) {
    const turns = (perS * SLOW_CLOCK_S) / (2 * Math.PI);
    assert.ok(Math.abs(turns - Math.round(turns)) < 1e-6, `${beat}: ${turns} turns an hour`);
  }
  for (const [beat, perS] of [
    ['gust', SWAY.gustPerS],
    ['rock', SWAY.rockPerS],
    ['tremble', SWAY.tremblePerS],
  ] as const)
    assert.ok(NATURE_SHADER.includes(perS.toFixed(6)), `${beat}: written to the shader whole`);
});
