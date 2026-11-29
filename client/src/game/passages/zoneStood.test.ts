import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Foot } from '../foot.ts';
import { type InZone, ZoneStood } from './zoneStood.ts';

const haul = (lantern: string) => ({ items: [], vestiges: [], stocks: [], resources: [], lantern });
const gear = (lantern: string) => ({ dive: { haul: haul(lantern) } });

/** A zone stood in, its foot's gear as `held` says it from frame to frame, and the moment the lantern was found. */
function standing(first: ReturnType<typeof gear> | null) {
  const held = { gear: first, alone: null as unknown };
  const foot = { node: { id: 'passage-z' }, fallen: false, held } as unknown as Foot;
  const stood = new ZoneStood({
    foot: () => foot,
    now: () => 1_000,
    tell: () => undefined,
    body: () => ({ x: 0, y: 0 }),
    modelled: () => true,
  });
  stood.set({ entry: { room: 'passage-z' } } as unknown as InZone);
  const found = () => (stood as unknown as { lanternFound: number }).lanternFound;
  return { held, foot, stood, found };
}

test('the cold lantern found plays its moment once, and not for one carried in before the gear was heard', () => {
  const late = standing(null);
  late.held.gear = gear('cold');
  late.stood.frame(late.foot, true);
  assert.equal(late.found(), Number.NEGATIVE_INFINITY, 'carried in: heard only after the zone was stood in');
  const fresh = standing(gear(''));
  fresh.stood.frame(fresh.foot, true);
  fresh.held.gear = gear('cold');
  fresh.stood.frame(fresh.foot, true);
  assert.equal(fresh.found(), 1, 'found here');
});
