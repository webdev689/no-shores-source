import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BREATH, breathMarks, coldAir } from './dungeonBreath.ts';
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
