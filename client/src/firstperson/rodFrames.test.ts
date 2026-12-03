import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ROD_FRAMES, ROD_STATES, ROD_TIPS, type RodAct, rodFrame, rodTip } from './rodFrames.ts';

const REST: RodAct = {
  phase: 'wind',
  clock: 0,
  wind: 0,
  waitS: 4,
  waitLeft: 4,
  nibble: 0,
  tugLeft: 0.6,
  buck: 0,
};

test("the rod's records are the forge's, each with its frames and a tip for every frame", () => {
  const spec = JSON.parse(
    readFileSync(new URL('../../../tools/forge/tools/sprite-forge/specs/RODHELD.json', import.meta.url), 'utf8'),
  ) as { records: { state: string; frames: number }[] };
  assert.deepEqual(
    spec.records.map((record) => [record.state, record.frames]),
    ROD_STATES.map((name, record) => [name, ROD_FRAMES[record]]),
  );
  assert.deepEqual(
    ROD_TIPS.map((tips) => tips.length),
    [...ROD_FRAMES],
  );
});

test('the hand follows the line: drawn back, cast, nodding, snatched and bucking, then at rest', () => {
  assert.deepEqual(rodFrame({ ...REST, wind: 0.6 }), { record: 1, frame: 2 });
  assert.deepEqual(rodFrame({ ...REST, wind: 1 }), { record: 1, frame: 3 }, 'a full wind is the last frame');
  assert.deepEqual(rodFrame({ ...REST, phase: 'fly', clock: 0.3 }), { record: 2, frame: 2 });
  assert.deepEqual(rodFrame({ ...REST, phase: 'wait', waitLeft: 3 }), { record: 3, frame: 1 });
  assert.deepEqual(rodFrame({ ...REST, phase: 'wait', nibble: 0.5 }), { record: 4, frame: 0 }, 'a nibble dips it');
  assert.deepEqual(rodFrame({ ...REST, phase: 'tug', tugLeft: 0.1 }), { record: 4, frame: 2 });
  assert.deepEqual(rodFrame({ ...REST, phase: 'haul', buck: 0.5 }), { record: 5, frame: 2 });
  assert.deepEqual(rodFrame({ ...REST, phase: 'done' }), { record: 0, frame: 0 });
});

test("every frame's tip is the one fprod.py's tips gave for it", () => {
  assert.deepEqual(rodTip({ record: 1, frame: 3 }), [303.2, 9.9]);
  const [across, down] = rodTip({ record: 1, frame: 3 });
  assert.ok(across >= 0 && across <= 320 && down >= 0 && down <= 200, 'the drawn-back rod’s tip stays on the screen');
  assert.deepEqual(rodTip({ record: 5, frame: 0 }), [132.8, 40.9]);
});
