import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { FighterView } from '../rules/fighters.ts';
import { BREATH, type Breather, breathersOf, breathMarks, coldAir, NO_BREATH } from './dungeonBreath.ts';
import { askLayout } from './dungeonLayout.ts';

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();

test("in the dig's cold each player's breath shows every few seconds, at a moment of their own, lit where it hangs", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const pit = layout.mission?.pit;
  assert.ok(pit);
  const dig: readonly [number, number, number] = [pit.span[0] - 1.2, (pit.span[1] + pit.span[3]) / 2, pit.floor];
  const way: readonly [number, number, number] = [layout.exitDoor.x, layout.exitDoor.y, layout.exitDoor.z ?? 0];
  assert.ok(coldAir(layout, dig), 'the dig is cold');
  assert.ok(!coldAir(layout, way), 'the way in is not');
  const light = () => [0.8, 0.9, 1.2] as const;
  const showing = (number: number, time: number) =>
    breathMarks(layout, [{ feet: dig, facing: 0, number }], time, light).length > 0;
  const times = Array.from({ length: 72 }, (_none, nth) => nth * 0.1);
  const shown = times.filter((time) => showing(1, time));
  assert.ok(shown.length > 0 && shown.length < times.length, 'it comes and goes');
  const share = shown.length / times.length;
  assert.ok(Math.abs(share - BREATH.life / BREATH.every) < 0.1, `about ${share} of the time`);
  assert.notDeepEqual(
    shown,
    times.filter((time) => showing(2, time)),
    'two players never breathe in step',
  );
  // Near the way in no breath shows.
  assert.equal(breathMarks(layout, [{ feet: way, facing: 0, number: 1 }], shown[0]!, light).length, 0);
  // A cloud is soft, small, ahead of the mouth, and as bright as the light it hangs in gives back.
  const marks = breathMarks(layout, [{ feet: dig, facing: Math.PI / 2, number: 1 }], shown[3]!, light);
  for (const mark of marks) {
    assert.equal(mark.blend, 'glow');
    assert.ok(mark.radius <= BREATH.radius[1] && mark.radius > 0);
    assert.ok(mark.x > dig[0] && mark.z > dig[2] + 1.3, 'ahead of the face, at the mouth');
    assert.ok(Math.abs(mark.colour[2] - 1 * BREATH.lit) < 1e-9);
  }
  const dark = breathMarks(layout, [{ feet: dig, facing: 0, number: 1 }], shown[3]!, () => [0, 0, 0]);
  assert.ok(
    dark.every((mark) => mark.colour.every((channel) => channel === 0)),
    'unseen where no light falls',
  );
});

test("the breath leaves the mouth where the body holds it, crouched or standing; one's own never fills a first-person view", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const pit = layout.mission!.pit!;
  const dig: readonly [number, number, number] = [pit.span[0] - 1.2, (pit.span[1] + pit.span[3]) / 2, pit.floor];
  const light = () => [0.8, 0.9, 1.2] as const;
  const times = Array.from({ length: 72 }, (_none, nth) => nth * 0.05);
  const all = (breather: Breather) => times.flatMap((time) => breathMarks(layout, [breather], time, light));
  // Crouched (the rules' crouched body 1 m high), the cloud leaves the mouth under the crouched head, never over it.
  const crouched = all({ feet: dig, facing: 0, number: 1, crouched: true });
  assert.ok(crouched.length > 0 && crouched.every((mark) => mark.z < dig[2] + 1.0), 'from a crouched mouth');
  const standing = all({ feet: dig, facing: 0, number: 1 });
  assert.ok(Math.min(...standing.map((mark) => mark.z)) > dig[2] + 1.3, 'from a standing mouth');
  // One's own in first person: below the eye, ahead of it, and small in the view.
  const eye = [dig[0], dig[1], dig[2] + 1.7] as const;
  const own = all({ feet: dig, facing: 0, number: 1, firstPerson: true });
  assert.ok(own.length > 0);
  for (const mark of own) {
    const ahead = Math.hypot(mark.x - eye[0], mark.y - eye[1]);
    assert.ok(mark.z < eye[2] - 0.15, `under the eye: ${mark.z - eye[2]}`);
    assert.ok(ahead > 0.75, `ahead of the eye: ${ahead}`);
    assert.ok(Math.atan2(mark.radius, Math.hypot(ahead, mark.z - eye[2])) < 0.22, 'small in the view');
  }
});

test('out of the cold, no breath is built: the frame makes nothing', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const pit = layout.mission!.pit!;
  const view = (x: number, y: number, z: number) => ({ x, y, z, facing: 0, health: 1, crouched: false });
  const others = new Map([[2, { fighter: null }]]);
  const way = view(layout.exitDoor.x, layout.exitDoor.y, layout.exitDoor.z ?? 0);
  assert.equal(
    breathersOf(layout, way as FighterView, 1, others, false),
    NO_BREATH,
    'the same empty list, nothing made',
  );
  const cold = view(pit.span[0] - 1.2, (pit.span[1] + pit.span[3]) / 2, pit.floor);
  assert.equal(breathersOf(layout, cold as FighterView, 1, others, true)[0]?.firstPerson, true);
});
