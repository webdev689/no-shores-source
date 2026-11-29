import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startMovementRules } from '../../rules/movementRules.ts';
import { wallsOf } from './dwellingKeep.ts';
import { CABIN, HOME } from './dwellings.ts';

const rules = await startMovementRules(
  await readFile(
    new URL('../../../../target/wasm32-unknown-unknown/release/movement_wasm.wasm', import.meta.url),
  ).catch(() => {
    throw new Error('movement_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

test('no one runs, jumps or climbs out of a home or the cabin: its walls rise into its ceiling', () => {
  for (const [name, dwelling] of [
    ['home', HOME],
    ['cabin', CABIN],
  ] as const) {
    rules.setCourse(wallsOf(dwelling));
    const [west, north, east, south] = dwelling.space.floor;
    const [x, y] = dwelling.arrive;
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      let body = rules.standing(x, y);
      for (let tick = 0; tick < 240; tick++) {
        const controls = {
          forward: 1,
          sideways: 0,
          yaw,
          run: true,
          jump: tick % 30 === 0,
          crouch: false,
          mounted: false,
        };
        body = rules.step(body, controls);
        const inside = body.x > west && body.x < east && body.y > north && body.y < south;
        assert.ok(inside && body.z < dwelling.space.height, `${name}, facing ${yaw}: still inside at tick ${tick}`);
      }
    }
  }
});
