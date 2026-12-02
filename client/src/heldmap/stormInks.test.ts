import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paintStorms, stormInks } from './stormInks.ts';
import type { Painter } from './mapLetters.ts';

test('a storm near the ship is shaded on the map at its place and as wide as it is; one off the map is not', () => {
  const inkOf = (x: number, y: number) => [x / 100, y / 100] as const;
  const storms = stormInks(
    [
      { at: [10_000, 20_000], radiusM: 3_000 },
      { at: [900_000, 20_000], radiusM: 3_000 },
    ],
    inkOf,
    { width: 400, height: 400 },
  );
  assert.deepEqual(storms, [{ x: 100, y: 200, radius: 30 }]);
  const calls: string[] = [];
  const painter = new Proxy({} as Record<string, unknown>, {
    get: (target, name: string) => (name in target ? target[name] : (...args: unknown[]) => calls.push(name) && args),
    set: (target, name: string, value) => ((target[name] = value), true),
  }) as unknown as Painter;
  paintStorms(painter, storms, 1);
  assert.ok(calls.includes('clip') && calls.includes('setLineDash'), 'its wash hatched with rain and its ring broken');
});
