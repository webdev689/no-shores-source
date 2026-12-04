import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Foot } from '../foot.ts';
import type { GearAsk } from '../../network/gearMessages.ts';
import { AWAITING } from '../explore/forestWays.ts';
import { PassageAsks } from './passageAsks.ts';

test('an ask made while the last awaits its answer is not sent, and the player is told why', () => {
  const told: string[] = [];
  const sent: GearAsk[] = [];
  const asks = new PassageAsks(
    () => 0,
    (words) => void told.push(words),
  );
  const foot = { held: { gear: { answered: 0, dive: null }, alone: null } } as unknown as Foot;
  const send = (asked: GearAsk) => void sent.push(asked);
  asks.ask(foot, { kind: 1 } as GearAsk, () => undefined, send);
  asks.ask(foot, { kind: 2 } as GearAsk, () => undefined, send);
  assert.deepEqual(
    sent.map((asked) => asked.kind),
    [1],
  );
  assert.deepEqual(told, [AWAITING]);
});
