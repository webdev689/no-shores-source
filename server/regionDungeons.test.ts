import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawnTier } from './regionDungeons.ts';

test("a dungeon's tier is drawn among the tiers open, each about as likely, never under a patrol's seas", () => {
  const counts = (open: number, least: number) => {
    const met = [0, 0, 0];
    for (let key = 0; key < 3000; key++) met[drawnTier(`node-${key}`, 20_778, open, least)]++;
    return met;
  };
  const near = (met: number[], shares: number[]) =>
    met.every((count, tier) => Math.abs(count / 3000 - (shares[tier] ?? 0)) < 0.04);
  assert.ok(near(counts(3, 0), [1 / 3, 1 / 3, 1 / 3]), `${counts(3, 0)} of three open`);
  assert.ok(near(counts(3, 1), [0, 1 / 2, 1 / 2]), `${counts(3, 1)} in Elite seas`);
  assert.deepEqual(counts(3, 2), [0, 0, 3000], 'Abyss seas meet Abyss');
  assert.deepEqual(counts(1, 0), [3000, 0, 0], 'Normal alone open');
  assert.deepEqual(counts(1, 1), [0, 3000, 0], "never under the patrol's seas");
});
