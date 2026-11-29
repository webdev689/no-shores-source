import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cardPlace } from './gearCardFloat.ts';

test('a hover card stands beside its tile, else under it, never over it', () => {
  const room = { width: 800, height: 600 };
  const card = { width: 240, height: 120 };
  const right = cardPlace({ x: 100, y: 100, width: 64, height: 64 }, card, room, 8);
  assert.deepEqual(right, { x: 172, y: 100 });
  const left = cardPlace({ x: 700, y: 100, width: 64, height: 64 }, card, room, 8);
  assert.deepEqual(left, { x: 452, y: 100 });
  // Too narrow a room for either side: under the tile.
  const tile = { x: 200, y: 100, width: 64, height: 64 };
  const under = cardPlace(tile, card, { width: 420, height: 600 }, 8);
  assert.ok(under.y >= tile.y + tile.height, `under: ${JSON.stringify(under)}`);
});
