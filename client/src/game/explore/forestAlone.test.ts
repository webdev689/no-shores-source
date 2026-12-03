// A block of the forest played alone in the page: the same room the servers open from its name, opened from its ask
// in the rooms' worker, which stands a trip carried in as the servers' room does.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { LocalRoom } from '../../network/localRoom.ts';
import { startForestDoors } from '../../rules/forestRules.ts';
import { weekOf } from '../guild/guildLaw.ts';
import { blockAsk, blockPlace } from './forestWays.ts';

const compiled = new WebAssembly.Module(
  await readFile(new URL('../../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)).catch(
    () => {
      throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
    },
  ),
);

test('a block of the forest in the page stands a trip come back from the next block just inside its way on', () => {
  const [hub, now] = ['underbough', Date.now()];
  const week = weekOf(now);
  const tract = startForestDoors(compiled).tract(hub, week, 2);
  if (!tract) return assert.fail('Underbough has a forest');
  const seen: { x: number; y: number }[] = [];
  const ask = blockAsk(hub, week, 2, Math.floor(now / 60_000));
  const room = LocalRoom.openForest(compiled, ask, (snapshot) => {
    const own = snapshot.players[0];
    if (own) seen.push({ x: own.body.x, y: own.body.y });
  });
  const kept = JSON.parse(room.keptCharacter() ?? 'null') as object;
  assert.ok(room.restore(JSON.stringify({ ...kept, trek: { hub, week, depth: 2, from: 3 } })), 'its trip carried in');
  room.pump(0.5);
  const [inside] = blockPlace(tract, 'forest', { continent: '' }, 'back').node.spawns;
  const stood = seen.at(-1);
  assert.ok(inside && stood && Math.hypot(stood.x - inside[0], stood.y - inside[1]) < 1, JSON.stringify(stood));
  const turned = blockAsk(hub, week - 1, 2, Math.floor(now / 60_000));
  assert.throws(() => LocalRoom.openForest(compiled, turned, () => undefined), /The forest has changed/);
});
