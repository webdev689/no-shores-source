import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AIM, cameraOrbit } from '../player/playerCamera.ts';
import { CANVAS, cameraFelt, SLIP } from './dungeonCanvas.ts';
import { digOf } from './dungeonDig.ts';
import { askLayout, courseOf } from './dungeonLayout.ts';
import { LADDER_IN_M } from './dungeonPitMesh.ts';
import { clothOf, crosses, type Point } from './digSightRig.ts';

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();

test("the canvas's slipped corner shows the hollow and its ladder from the kerb beside it; elsewhere the cloth hides it", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const pit = digOf(layout)!.storeys.find((each) => each.pit)!.pit!;
  const triangles = clothOf(pit);
  const seen = (from: Point, to: Point) => !triangles.some((triangle) => crosses(from, to, triangle));
  const [x, y] = pit.at;
  const [halfX, halfY] = pit.half;
  // Standing outside the edge across the gap from the ladder's wall, at a head's height, looking at the ladder going
  // down that wall: east and south signs as given, from the floor's own height (0).
  const view = ([signX, signY]: readonly [number, number]) => {
    const wall = x + signX * halfX;
    const along = y + signY * (halfY - LADDER_IN_M);
    const eye: Point = [wall - signX * 1.2, y + signY * (halfY + 0.4), 1.6];
    return [0.1, -0.4, -0.9].map((down) => seen(eye, [wall - signX * 0.2, along, down]));
  };
  assert.deepEqual(view(pit.slipped), [true, true, true], 'the ladder seen going down through the gap');
  for (const corner of [
    [-pit.slipped[0], pit.slipped[1]],
    [pit.slipped[0], -pit.slipped[1]],
    [-pit.slipped[0], -pit.slipped[1]],
  ] as const)
    assert.deepEqual(view(corner), [false, false, false], `the cloth hides the hollow at the corner ${corner}`);
  // The cloth is cloth: its heights vary across each sheet, sagging and creased, never a flat board.
  const heights = triangles.map(([one]) => one[2]);
  const spread = Math.max(...heights) - Math.min(...heights);
  assert.ok(spread > 0.5, `drawn up and sagging: ${spread}`);
  const hem = triangles.flatMap((triangle) => triangle.map((corner) => corner[2])).filter((up) => up < pit.kerb - 0.1);
  assert.ok(hem.length > 0 && Math.min(...hem) > 0, 'its hem hangs down over the kerb, short of the floor or on it');
});

test('from any standing eye round the pit, no line into its hollow slips under or between the sheets, but at the slipped corner', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const pit = digOf(layout)!.storeys.find((each) => each.pit)!.pit!;
  const triangles = clothOf(pit);
  const [x, y] = pit.at;
  const [halfX, halfY] = pit.half;
  // The kerb's timbers stop a line as the cloth does: the ring inside the pit's edge up to its height.
  const inKerb = ([atX, atY, up]: Point) => {
    const out = Math.max(Math.abs(atX - x) - halfX, Math.abs(atY - y) - halfY);
    return up < pit.kerb && out <= 0 && out >= -0.24;
  };
  // A line that passes low by the slipped corner's gap, the hollow shown there on purpose, is not asked about.
  const corner = [x + pit.slipped[0] * (halfX + CANVAS.past), y + pit.slipped[1] * (halfY + CANVAS.past)] as const;
  const bySlip = ([atX, atY, up]: Point) =>
    up < pit.kerb + 0.8 &&
    ((corner[0] - atX) * pit.slipped[0] + (corner[1] - atY) * pit.slipped[1]) / Math.SQRT2 < SLIP.fold + 0.3;
  const seen: string[] = [];
  for (let turn = 0; turn < 32; turn++)
    for (const out of [0.4, 1.5, 3])
      for (const up of [1.5, 1.9]) {
        const [cos, sin] = [Math.cos((turn / 32) * Math.PI * 2), Math.sin((turn / 32) * Math.PI * 2)];
        const reach = Math.min((halfX + out) / Math.abs(cos || 1e-9), (halfY + out) / Math.abs(sin || 1e-9));
        const eye: Point = [x + cos * reach, y + sin * reach, up];
        for (let east = -0.8; east <= 0.81; east += 0.4)
          for (let south = -0.8; south <= 0.81; south += 0.4)
            for (const down of [-0.05, -1.5]) {
              const target: Point = [x + east * (halfX - 0.25), y + south * (halfY - 0.25), down];
              const line = Array.from({ length: 120 }, (_unused, nth): Point => {
                const share = nth / 119;
                return [0, 1, 2].map((axis) => eye[axis]! + (target[axis]! - eye[axis]!) * share) as unknown as Point;
              });
              if (line.some((point) => inKerb(point) || bySlip(point))) continue;
              if (!triangles.some((triangle) => crosses(eye, target, triangle)))
                seen.push(`${eye.map((value) => value.toFixed(2))} -> ${target.map((value) => value.toFixed(2))}`);
            }
      }
  assert.deepEqual(seen.slice(0, 5), [], `${seen.length} lines into the hollow`);
});

test('the third-person camera swung low over the pit stops above the canvas, never under it looking into the hollow', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const storey = digOf(layout)!.storeys.find((each) => each.pit)!;
  const pit = storey.pit!;
  const cloth = clothOf(pit);
  // The camera's ground and ceiling as the game on foot gives them in a dungeon (`Foot`'s `camera`).
  const { ground, roof } = cameraFelt(layout, () => storey.floor);
  const blocks = courseOf(layout);
  const under: string[] = [];
  for (const [east, south, yaw] of [
    [0, -1, 0],
    [0, 1, Math.PI],
    [1, 0, -Math.PI / 2],
    [-1, 0, Math.PI / 2],
  ] as const)
    for (const pitch of [-0.2, -0.5, -0.8, -1.1, -1.3]) {
      // At the kerb, the pit behind, looking up and away from it, so the boom swings low over the cloth.
      const head: Point = [
        pit.at[0] + east * (pit.half[0] + 0.4),
        pit.at[1] + south * (pit.half[1] + 0.4),
        storey.floor + 1.6,
      ];
      const orbit = cameraOrbit(
        head,
        yaw,
        pitch,
        { firstPerson: false, distance: 2, shown: 2 },
        blocks,
        0,
        AIM,
        ground,
        roof,
      );
      const forward = [Math.cos(pitch) * Math.sin(yaw), -Math.cos(pitch) * Math.cos(yaw), -Math.sin(pitch)];
      const eye: Point = [
        orbit.targetX - forward[0]!,
        orbit.targetY - forward[1]!,
        orbit.targetZ - forward[2]! - storey.floor,
      ];
      if (cloth.some((triangle) => crosses(eye, [eye[0], eye[1], eye[2] + 5], triangle)))
        under.push(`${eye.map((value) => value.toFixed(2))} looking ${pitch}`);
    }
  assert.deepEqual(under, []);
});
