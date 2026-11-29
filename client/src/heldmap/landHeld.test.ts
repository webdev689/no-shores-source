import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LandTravel } from './landHeld.ts';
import type { LandSheet } from './landSheet.ts';

const zone = (name: string, middle: readonly [number, number]) => ({ name, at: middle, radius: 0 });
const land = {
  landings: [
    zone('Shingle Landing', [500, 500]),
    zone('The Sunken Gate', [400, 100]),
    zone('Hollow Coven', [600, 900]),
  ],
} as unknown as LandSheet;

test('the arrows step round the landing zones, and a travel lets the pick go so a second press asks nothing', () => {
  const shown = { land: land as LandSheet | null };
  const travel = new LandTravel(() => shown.land);
  travel.step(-1);
  assert.equal(travel.picked?.name, 'Hollow Coven', 'back from none, the last');
  travel.step(1);
  assert.equal(travel.picked?.name, 'Shingle Landing', 'on round to the first');
  travel.step(1);
  assert.deepEqual(travel.picked, { zone: 1, name: 'The Sunken Gate' });
  const went: number[] = [];
  travel.travelled = (number) => went.push(number);
  let closed = 0;
  travel.travel(() => (closed += 1));
  travel.travel(() => (closed += 1));
  assert.deepEqual([went, closed], [[1], 1], 'one ask, one lowering');
  shown.land = null;
  travel.step(1);
  assert.equal(travel.picked, null, 'nothing to pick at sea');
});

test('a click picks the zone under it, and none on land with its landing alone', () => {
  const travel = new LandTravel(() => land);
  travel.pick(land, [402, 98], 1);
  assert.equal(travel.picked?.name, 'The Sunken Gate');
  travel.pick(land, [450, 300], 1);
  assert.equal(travel.picked, null, 'beyond a pick of any');
  const alone = { landings: [zone('Shingle Landing', [500, 500])] } as unknown as LandSheet;
  travel.pick(alone, [500, 500], 1);
  assert.equal(travel.picked, null);
});
