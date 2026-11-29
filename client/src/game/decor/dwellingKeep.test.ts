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

test('one arriving stands on the floor: no block over it, as a room stands an arrival on the highest top under it', () => {
  for (const dwelling of [HOME, CABIN]) {
    const [x, y] = dwelling.arrive;
    const under = wallsOf(dwelling).filter(
      (block) => block.minX <= x && x <= block.maxX && block.minY <= y && y <= block.maxY,
    );
    assert.equal(Math.max(0, ...under.map((block) => block.top)), 0, `${dwelling.arrive.join(', ')}`);
    assert.ok(under.length > 0, 'a floor under it, which opens the room over the sea to walk');
  }
});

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

test('words that are no batch, or a batch with a change that does not read, are no ask', async () => {
  const { askOf } = await import('./dwellingKeep.ts');
  for (const words of [
    '{"decor":[null]}',
    '{"decor":[{"put":null}]}',
    '{"decor":[{"put":{"id":"aaaaaaaa"}}]}',
    '{"decor":[{"drop":"x","put":null}]}',
    '{"decor":[{"drop":"bbbbbbbb","put":{"id":"aaaaaaaa","piece":"chair","x":1,"y":1,"z":0,"turn":0,"size":1}}]}',
    'nonsense',
  ])
    assert.equal(askOf(words), null, words);
  const put = { id: 'aaaaaaaa', piece: 'chair', x: 1, y: 1, z: 0, turn: 0, size: 1 };
  assert.deepEqual(askOf(JSON.stringify({ decor: [{ put }, { drop: 'bbbbbbbb' }] })), {
    decor: [{ put }, { drop: 'bbbbbbbb' }],
  });
  assert.deepEqual(askOf('{"entry":"guild"}'), { entry: 'guild' });
  assert.equal(askOf('{"entry":"everyone"}'), null);
});

test("the third person's camera stays inside a home's and the cabin's walls, over its floor and under its ceiling", async () => {
  const { cameraOrbit } = await import('../../player/playerCamera.ts');
  const { forwardOf } = await import('../../overworld/overworldCamera.ts');
  const { dwellingCamera } = await import('./dwellingTrip.ts');
  for (const [name, dwelling] of [
    ['home', HOME],
    ['cabin', CABIN],
  ] as const) {
    const { groundAt, roof } = dwellingCamera(name);
    const [west, north, east, south] = dwelling.space.floor;
    const blocks = wallsOf(dwelling);
    for (const [x, y] of [dwelling.arrive, [west + 0.6, north + 0.6], [east - 0.6, south - 0.6]] as const)
      for (let yaw = -Math.PI; yaw < Math.PI; yaw += Math.PI / 6)
        for (const pitch of [-0.6, 0, 0.5, 1.2]) {
          const view = { firstPerson: false, distance: 4, shown: 4 } as const;
          const orbit = cameraOrbit([x, y, 1.6], yaw, pitch, view as never, blocks, 0, undefined, groundAt, roof);
          const [ahead, across, up] = forwardOf(yaw, pitch);
          const eye = [orbit.targetX - ahead, orbit.targetY - across, orbit.targetZ - up];
          const [eyeX = 0, eyeY = 0, eyeZ = 0] = eye;
          const inside = eyeX > west && eyeX < east && eyeY > north && eyeY < south;
          assert.ok(
            inside && eyeZ > 0 && eyeZ < dwelling.space.height,
            `${name} from ${x}, ${y} at ${yaw}, ${pitch}: ${eye}`,
          );
        }
  }
});
