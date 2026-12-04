import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { LocalRoom } from '../../network/localRoom.ts';
import type { Snapshot } from '../../network/roomConnection.ts';
import { startMovementRules } from '../../rules/movementRules.ts';
import { wallsOf } from './dwellingKeep.ts';
import { CABIN, HOME, dwellingIn } from './dwellings.ts';
import { VILLA_HOUSES } from './villaHouses.ts';

const IDLE = { forward: 0, sideways: 0, run: false, jump: false, letGo: false, mounted: false };
const rules = await startMovementRules(
  await readFile(
    new URL('../../../../target/wasm32-unknown-unknown/release/movement_wasm.wasm', import.meta.url),
  ).catch(() => {
    throw new Error('movement_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

/** Every villa house's room by its key. */
const VILLAS = VILLA_HOUSES.map(
  (_unused, nth) => [`villa-${nth + 1}`, dwellingIn('home', `villa-${nth + 1}`)] as const,
);
/** The whole of a dwelling's floors, the ground's and any storey's over it. */
const reach = ({ space }: typeof HOME) => {
  const [west, north, east, south] = space.floor;
  const [upWest, upNorth, upEast, upSouth] = space.upper?.floor ?? space.floor;
  const top = space.upper ? space.upper.level + space.upper.height : space.height;
  return [Math.min(west, upWest), Math.min(north, upNorth), Math.max(east, upEast), Math.max(south, upSouth), top];
};

test('one arriving stands on the floor: no block under them over it, as a room stands one coming into a dwelling', () => {
  for (const dwelling of [HOME, CABIN, ...VILLAS.map(([, villa]) => villa)]) {
    const [x, y] = dwelling.arrive;
    const under = wallsOf(dwelling).filter(
      (block) => block.minX <= x && x <= block.maxX && block.minY <= y && y <= block.maxY,
    );
    // The room stands them on the highest top within a step over the floor (`Room::make_dwelling`).
    const stood = under.filter((block) => block.top <= 0.5).map((block) => block.top);
    assert.equal(Math.max(...stood), 0, `${dwelling.arrive.join(', ')}`);
    assert.ok(
      under.every((block) => block.top <= 0 || block.bottom >= 2),
      'nothing over it under a head',
    );
  }
});

test('played alone, one coming into a villa house stands on its ground floor at its door, under its upper storey', async () => {
  const module = new WebAssembly.Module(
    await readFile(new URL('../../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)),
  );
  for (const [key, villa] of VILLAS.filter(([, each]) => each.space.upper)) {
    const [x, y] = villa.arrive;
    const stood: number[] = [];
    const own = (snapshot: Snapshot) => snapshot.players[0] && stood.push(snapshot.players[0].body.z);
    LocalRoom.openDwelling(module, { x, y }, wallsOf(villa), own, () => undefined).pump(1);
    assert.equal(stood.at(-1), 0, `${key}: on the ground floor, not its upper storey's`);
  }
});

test('no one runs, jumps or climbs out of a home or the cabin: its walls rise into its ceiling', () => {
  for (const [name, dwelling] of [['home', HOME], ['cabin', CABIN], ...VILLAS] as const) {
    rules.setCourse(wallsOf(dwelling));
    const [west, north, east, south, top] = reach(dwelling);
    const { upper } = dwelling.space;
    // From the door, and from a corner upstairs; walked into a wall, one takes hold of it and climbs while it may.
    const starts = [
      rules.standing(dwelling.arrive[0], dwelling.arrive[1]),
      ...(upper ? [{ ...rules.standing(upper.floor[2] - 0.6, upper.floor[1] + 0.6), z: upper.level }] : []),
    ];
    for (const [from, start] of starts.entries())
      for (const run of [true, false])
        for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
          let body = start;
          for (let tick = 0; tick < 900; tick++) {
            const jump = run && tick % 30 === 0;
            body = rules.step(body, { forward: 1, sideways: 0, yaw, run, jump, letGo: false, mounted: false });
            const inside = body.x > west && body.x < east && body.y > north && body.y < south;
            assert.ok(
              inside && body.z < top,
              `${name} from ${from}, ${run ? 'run' : 'walked'} ${yaw}: inside at ${tick}`,
            );
          }
        }
  }
});

test("a body walks up a villa house's stair onto its upper floor and back down", () => {
  // Walked until past `until` east (or west, walking west), as one stops there: pressed on into a wall, one climbs it.
  const walk = (body: ReturnType<typeof rules.standing>, yaw: number, until: number) => {
    const east = Math.sin(yaw) > 0;
    for (let tick = 0; tick < 600 && (east ? body.x < until : body.x > until); tick++) {
      const controls = { forward: 1, sideways: 0, yaw, run: false, jump: false, letGo: false, mounted: false };
      body = rules.step(body, controls);
    }
    for (let tick = 0; tick < 30; tick++) body = rules.step(body, { ...IDLE, yaw });
    return body;
  };
  for (const [key, villa] of VILLAS) {
    const { upper } = villa.space;
    const [west, north, east, south] = villa.well ?? [0, 0, 0, 0];
    if (!upper) continue;
    rules.setCourse(wallsOf(villa));
    // From its foot, east up the stair and on onto the landing.
    const up = walk(rules.standing(west - 0.6, (north + south) / 2), Math.PI / 2, east + 0.5);
    assert.ok(Math.abs(up.z - upper.level) < 0.01 && up.x > east, `${key}: up on the upper floor, ${up.x}, ${up.z}`);
    // Back west down it, to the ground floor.
    const down = walk(up, -Math.PI / 2, west - 0.5);
    assert.ok(down.z < 0.01 && down.x < west, `${key}: down again, ${down.x}, ${down.z}`);
  }
});

test("a villa house's stair is open under its high end, railed along its open side, and its well railed upstairs", () => {
  const press = (body: ReturnType<typeof rules.standing>, yaw: number, ticks: number) => {
    for (let tick = 0; tick < ticks; tick++) body = rules.step(body, { ...IDLE, forward: 1, yaw });
    for (let tick = 0; tick < 30; tick++) body = rules.step(body, { ...IDLE, yaw });
    return body;
  };
  for (const [key, villa] of VILLAS) {
    const { upper } = villa.space;
    const [west, north, east, south] = villa.well ?? [0, 0, 0, 0];
    if (!upper) continue;
    rules.setCourse(wallsOf(villa));
    // A metre on, under it, short of its back wall (pressed into a wall, one climbs it).
    const under = press(rules.standing(east - 0.4, north - 0.6), Math.PI, 14);
    assert.ok(under.y > north + 0.3 && under.z < 0.01, `${key}: walked in under its head, ${under.y} ${under.z}`);
    // A few steps up, below where the floor over its well would stop one's head, only its rail keeps one on it.
    const low = press(rules.standing(west - 0.6, (north + south) / 2), Math.PI / 2, 18);
    assert.ok(low.z > 0.3 && low.z < 0.85, `${key}: a few steps up, ${low.z}`);
    const off = press(low, 0, 60);
    assert.ok(off.y > north && off.z > 0.3, `${key}: kept on the stair by its rail, ${off.y} ${off.z}`);
    const above = { ...rules.standing((west + east) / 2, north - 0.8), z: upper.level };
    const fell = press(above, Math.PI, 60);
    assert.ok(fell.y < north && fell.z > upper.level - 0.01, `${key}: kept from its well upstairs, ${fell.y}`);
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

test("the third person's camera stays inside a dwelling's walls, over the floor of its storey and under its ceiling", async () => {
  const { cameraOrbit } = await import('../../player/playerCamera.ts');
  // The camera's own forward (`playerCamera.ts`): its pitch is how far it looks down.
  const forwardOf = (yaw: number, pitch: number) =>
    [Math.cos(pitch) * Math.sin(yaw), -Math.cos(pitch) * Math.cos(yaw), -Math.sin(pitch)] as const;
  const { dwellingCamera } = await import('./dwellingTrip.ts');
  for (const [name, dwelling] of [['home', HOME], ['cabin', CABIN], ...VILLAS] as const) {
    const { groundAt, roof } = dwellingCamera(dwelling);
    const [west, north, east, south] = reach(dwelling);
    const { floor, height, upper } = dwelling.space;
    const blocks = wallsOf(dwelling);
    // Where one stands on each storey: on the ground floor; on the upper one, at its corners, clear of its well.
    const stood = [
      [dwelling.arrive[0], dwelling.arrive[1], 0, height],
      [floor[0] + 0.6, floor[1] + 0.6, 0, height],
      [floor[2] - 0.6, floor[3] - 2, 0, height],
      ...(upper
        ? [
            [upper.floor[2] - 0.6, upper.floor[1] + 0.6, upper.level, upper.level + upper.height],
            [upper.floor[0] + 0.6, upper.floor[1] + 0.6, upper.level, upper.level + upper.height],
          ]
        : []),
    ] as const;
    for (const [x, y, ground, ceiling] of stood)
      for (let yaw = -Math.PI; yaw < Math.PI; yaw += Math.PI / 6)
        for (const pitch of [-0.6, 0, 0.5, 1.2]) {
          const view = { firstPerson: false, distance: 4, shown: 4 } as const;
          const head = [x, y, ground + 1.6] as const;
          const orbit = cameraOrbit(head, yaw, pitch, view as never, blocks, 0, undefined, groundAt, roof);
          const [ahead, across, up] = forwardOf(yaw, pitch);
          const eye = [orbit.targetX - ahead, orbit.targetY - across, orbit.targetZ - up];
          const [eyeX = 0, eyeY = 0, eyeZ = 0] = eye;
          const inside = eyeX > west && eyeX < east && eyeY > north && eyeY < south;
          assert.ok(
            inside && eyeZ > ground && eyeZ < ceiling,
            `${name} from ${x}, ${y}, ${ground} at ${yaw}, ${pitch}: ${eye}`,
          );
        }
  }
});
