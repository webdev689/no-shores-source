import assert from 'node:assert/strict';
import { test } from 'node:test';
import { enterAskedRun } from './runAsked.ts';
import type { NodeInfo } from './worldData.ts';

test('a run the address asks for is asked once on foot, and no more once the player stands in it, on land too', (context) => {
  context.mock.timers.enable({ apis: ['setInterval'] });
  const node = { id: 'saltgrass-downs' } as NodeInfo;
  const run = 'node-saltgrass-downs--mission-2--run-k3j4h5g6';
  let foot: { dungeon: null; run: null; landRun?: { room: string } } | null = null;
  const asked: string[] = [];
  enterAskedRun(
    `?run=${run}`,
    [node],
    () => foot,
    (into, room) => asked.push(`${into.id} ${room}`),
  );
  context.mock.timers.tick(3_000);
  assert.deepEqual(asked, [], 'not on foot yet');
  foot = { dungeon: null, run: null };
  context.mock.timers.tick(3_000);
  assert.deepEqual(asked, [`saltgrass-downs ${run}`]);
  foot = { dungeon: null, run: null, landRun: { room: run } };
  context.mock.timers.tick(30_000);
  assert.equal(asked.length, 1, 'in the harbour’s run, laid on land: asked no more');
});
