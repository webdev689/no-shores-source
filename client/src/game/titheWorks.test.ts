import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLOUR_LAYERS, MATERIALS } from '../city/pictures.ts';
import type { PropTable } from '../models/tables.ts';
import { COLOUR } from './dungeonMesh.ts';
import { doorOf } from './entrances.ts';
import { entranceLights, entrancesModel } from './entranceView.ts';
import { clearedForWorks, onWorksCleared, WORKS, WORKS_GROUND, worksHold } from './titheWorks.ts';
import { castOf } from '../nature/cast.ts';
import { formKinds, PLANTED_FLOATS, scatterTile, TILE_M } from '../nature/scatter.ts';

/** Entrance model 0 (42000) with its door as the forged props measure it (`entrances.test.ts`). */
const MOUND = {
  42000: {
    min: [-2.2, -2.5, -1.7],
    max: [2.2, 2.9, 2.3],
    looks: [],
    doors: [
      { type: 2, a: [-0.634, 0.045, -1.692], b: [-0.634, -2.205, -1.692], c: [0.616, -2.205, -1.692], n: [0, 0, -1] },
    ],
  },
} as unknown as PropTable;
const climate = { climate: 'temperate', season: 'summer' } as const;
const entrance = { x: 100, y: 200, ground: 0, yaw: 0, model: 0 };

test("a story mission's mouth stands among the Tithe's works, its lanterns and the guards' fire lit; no other does", () => {
  const cave = { style: 'caverns', pictures: [37, 38] } as const;
  const plain = entrancesModel([entrance], MOUND, [100, 200], () => cave, climate);
  const works = entrancesModel([entrance], MOUND, [100, 200], () => ({ ...cave, works: true }), climate);
  assert.ok(works.indices.length > plain.indices.length * 3, 'the works are laid round the mouth');
  const timber = MATERIALS.temperate.timber[0];
  for (const wears of [timber, 37, COLOUR.glow])
    assert.ok(
      works.parts.some((part) => part.archive === wears),
      `in the climate's timber, the mouth's rock and the lanterns' glow: ${wears}`,
    );
  assert.ok(COLOUR_LAYERS.glow > 0);
  const lit = entranceLights([entrance], MOUND, () => ({ ...cave, works: true }));
  assert.equal(lit.lamps.length, WORKS.lanterns.length);
  assert.equal(lit.fires.length, 1);
  assert.deepEqual(
    entranceLights([entrance], MOUND, () => cave),
    { lamps: [], fires: [] },
  );
  // Every lantern stands out from the door, along the way out, off the path.
  const door = doorOf(entrance, MOUND);
  assert.ok(door);
  for (const lamp of lit.lamps) {
    const [x, y] = [lamp.at[0] - door.middle[0], lamp.at[1] - door.middle[1]];
    const out = x * door.out[0] + y * door.out[1];
    const across = x * -door.out[1] + y * door.out[0];
    assert.ok(out > 1 && Math.abs(across) > 2, `a lantern clear of the way out: ${across}, ${out}`);
  }
});

test("the Tithe's works leave the mouth's way out clear, the bucket hung over a body's head", () => {
  const door = doorOf(entrance, MOUND);
  assert.ok(door);
  const model = entrancesModel(
    [entrance],
    MOUND,
    [100, 200],
    () => ({ style: 'caverns', pictures: [37, 38], works: true }),
    climate,
  );
  const point = (vertex: number) => [0, 1, 2].map((axis) => model.positions[vertex * 3 + axis] ?? 0);
  for (let vertex = 0; vertex < model.positions.length / 3; vertex++) {
    const [x = 0, y = 0, z = 0] = point(vertex);
    const [east, south] = [x + 100 - door.middle[0], y + 200 - door.middle[1]];
    const out = east * door.out[0] + south * door.out[1];
    const across = east * -door.out[1] + south * door.out[0];
    // A walking body's way out past the mouth's own slabs (`entranceView.test.ts` keeps the doorway): half a metre
    // either side, to over a head and twelve metres out.
    const inWay = Math.abs(across) < 0.5 && out > 0.5 && out < 12 && z > door.bottom + 0.08 && z < door.bottom + 2.4;
    assert.ok(!inWay, `the way out is clear at ${[across, out, z].map((each) => each.toFixed(2))}`);
  }
});

test("no tree, bush or rock grows over the Tithe's works, wherever nature would plant them round the mouth", () => {
  const far = { x: 5003 * TILE_M + 40, y: 7002 * TILE_M + 70, ground: 0, yaw: 0.7, model: 0 };
  const heard: (readonly number[])[] = [];
  const stop = onWorksCleared((area) => heard.push(area));
  const cave = { style: 'caverns', pictures: [37, 38], works: true } as const;
  entrancesModel([far], MOUND, [far.x, far.y], () => cave, climate);
  stop();
  const door = doorOf(far, MOUND);
  assert.ok(door);
  assert.equal(heard.length, 1, 'nature hears the ground to grow again');
  const [west, north, east, south] = heard[0]!;
  assert.ok(west! < door.middle[0] && east! > door.middle[0] && north! < door.middle[1] && south! > door.middle[1]);
  const flat = { height: 40, slope: 0.05, water: 'dry', mark: 0 } as const;
  const ground = { sample: () => flat, cleared: clearedForWorks, snowM: 2000 };
  const cast = castOf('woodland');
  const kinds = formKinds(cast);
  const [inside, outside] = [[] as string[], [] as string[]];
  for (let tileY = 7000; tileY < 7006; tileY++)
    for (let tileX = 5000; tileX < 5007; tileX++) {
      const tall = scatterTile(cast, 'tall', tileX, tileY, ground);
      const low = scatterTile(cast, 'low', tileX, tileY, ground, tall);
      for (const planted of [tall, low])
        for (let start = 0; start < planted.length; start += PLANTED_FLOATS) {
          const [x, y] = [tileX * TILE_M + planted[start + 1]!, tileY * TILE_M + planted[start + 2]!];
          const name = cast.kinds[kinds[planted[start]!] ?? 0]?.name ?? '';
          (worksHold({ middle: door.middle, out: door.out, seed: 0 }, x, y) ? inside : outside).push(name);
        }
    }
  assert.deepEqual(inside, [], 'nothing stands on the works or within a crown of them');
  assert.ok(outside.length > 100, `the wood grows round them: ${outside.length}`);
  // Every piece of the works stands inside the ground kept clear.
  for (const [across, out] of [...WORKS.lanterns, ...WORKS.carts.map(([across, out]) => [across, out] as const)])
    assert.ok(across >= WORKS_GROUND.across[0] && across <= WORKS_GROUND.across[1] && out <= WORKS_GROUND.out[1]);
  assert.ok(WORKS.heap.across - WORKS.heap.wide / 2 >= WORKS_GROUND.across[0]);
  assert.ok(WORKS.fire.out <= WORKS_GROUND.out[1] && WORKS.winch.across <= WORKS_GROUND.across[1]);
});
