import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { openingsOf } from '../models/buildings.ts';
import type { BuildingTable } from '../models/tables.ts';
import type { Solid } from './plan.ts';
import { cut, cutAtWindows, holeOf } from './windowCuts.ts';

const buildings = JSON.parse(
  readFileSync(new URL('../../../content/world/town/plans/plans.json', import.meta.url), 'utf8'),
) as BuildingTable;

const plaster = (foot: readonly [number, number, number], size: readonly [number, number, number]): Solid => ({
  shape: 'block',
  at: foot,
  size,
  turn: 0,
  lean: 0,
  roll: 0,
  material: 'plaster',
});

/** Whether a point stands inside a solid's box. */
const holds = (solid: Solid, [x, y, z]: readonly number[]): boolean => {
  const [east, south, cosine, sine] = [x - solid.at[0], y - solid.at[1], Math.cos(solid.turn), Math.sin(solid.turn)];
  return (
    Math.abs(east * cosine + south * sine) < solid.size[0] / 2 &&
    Math.abs(-east * sine + south * cosine) < solid.size[1] / 2 &&
    z > solid.at[2] &&
    z < solid.at[2] + solid.size[2]
  );
};

test('a lining cut round a window keeps the rest of it, its whole depth, and nothing of the window', () => {
  // 6 m of lining along east, 0.2 m thick, 3 m tall; a window 1.6 m square from 1 m up, 2 m to 3.6 m along it.
  const wall = plaster([3, 0, 0], [6, 0.2, 3]);
  const window = (west: number, east: number) => ({
    corners: [
      [west, -0.3],
      [east, -0.3],
      [east, 0.3],
      [west, 0.3],
    ] as [number, number][],
    bottom: 1,
    top: 2.6,
  });
  const pieces = cut(wall, window(2, 3.6));
  const volume = (solid: Solid): number => solid.size[0] * solid.size[1] * solid.size[2];
  const kept = pieces.reduce((sum, piece) => sum + volume(piece), 0);
  assert.ok(Math.abs(kept - (volume(wall) - 1.6 * 0.2 * 1.6)) < 1e-9, `${kept} m³ kept`);
  assert.ok(
    pieces.every((piece) => Math.abs(piece.size[1] - 0.2) < 1e-9),
    'each piece the lining whole deep',
  );
  assert.ok(!pieces.some((piece) => holds(piece, [2.8, 0, 1.8])), "nothing stands in the window's middle");
  assert.deepEqual(cut(wall, window(7, 8)), [wall], 'a window past its end');
});

test("an open building's lining is cut behind each of its windows, at a quarter turn or turned to its street", () => {
  const id = Number(Object.keys(buildings).find((key) => openingsOf(buildings, Number(key)).length));
  const [opening] = openingsOf(buildings, id);
  for (const yaw of [0, 90, 180, 270, 30, 45, 137]) {
    const piece = { model: id, building: true, open: true, at: [100, 200, 10] as const, yaw };
    // The window's middle, a hand inside its wall, turned into the world as the models are drawn (cityShaders turned).
    const inward = opening.fixed - (opening.normal[0] + opening.normal[2]) * 0.14;
    const [x, z] = opening.normal[0] ? [inward, opening.middle] : [opening.middle, inward];
    const [cosine, sine] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180)];
    const middle = [100 + x * cosine + z * sine, 200 + x * sine - z * cosine, 10 + opening.level + opening.height / 2];
    const hole = holeOf(piece, opening);
    const [easts, souths] = [hole.corners.map((corner) => corner[0]), hole.corners.map((corner) => corner[1])];
    assert.ok(
      middle[0] > Math.min(...easts) &&
        middle[0] < Math.max(...easts) &&
        middle[1] > Math.min(...souths) &&
        middle[1] < Math.max(...souths),
      `${yaw}°: the hole stands where the window is drawn`,
    );
    // A length of lining standing through that point, along the wall, cut away there; another solid kept whole. Off
    // a quarter turn it is turned with the building, its size along the plan's x and z (interiors.rs Frame::block).
    const quarter = yaw % 90 === 0;
    const wallAlongX = opening.normal[2] !== 0;
    const eastward = Math.abs(wallAlongX ? cosine : sine) > 0.5;
    const along = (quarter ? eastward : wallAlongX) ? [8, 0.2, 3] : [0.2, 8, 3];
    const lining = {
      ...plaster([middle[0], middle[1], 10 + opening.level - 1], along as [number, number, number]),
      turn: quarter ? 0 : (yaw * Math.PI) / 180,
    };
    const stone = { ...lining, material: 'stone' as const };
    const after = cutAtWindows([lining, stone], [piece], buildings);
    assert.ok(
      !after.some((solid) => solid.material === 'plaster' && holds(solid, middle)),
      `${yaw}°: the lining is cut`,
    );
    assert.ok(after.includes(stone), `${yaw}°: what is not lining is kept`);
    // the lining either side of this window stands, along its own long side
    const long = lining.size[0] > lining.size[1] ? [3.5, 0] : [0, 3.5];
    for (const side of [-1, 1]) {
      const [x, y] = [side * long[0], side * long[1]];
      const [cosineTurn, sineTurn] = [Math.cos(lining.turn), Math.sin(lining.turn)];
      const beside = [middle[0] + x * cosineTurn - y * sineTurn, middle[1] + x * sineTurn + y * cosineTurn, middle[2]];
      assert.ok(
        cut(lining, hole).some((solid) => holds(solid, beside)),
        `${yaw}°: the lining beside it stands`,
      );
    }
    assert.equal(cutAtWindows([lining], [{ ...piece, open: false }], buildings)[0], lining, 'closed: kept whole');
  }
});
