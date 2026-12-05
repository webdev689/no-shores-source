import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ROD_FRAMES, ROD_STATES, ROD_TIPS, type RodAct, rodFrame, rodHeld, rodTip } from './rodFrames.ts';
import { TOOL_RECORDS } from './toolPictures.ts';

const REST: RodAct = { phase: 'wind', clock: 0, wind: 0, waitS: 4, waitLeft: 4, nibble: 0, tugLeft: 0.6, buck: 0 };

test("the rod's records are the forge's, each laid with its frames and a tip for every frame", () => {
  const spec = JSON.parse(
    readFileSync(new URL('../../../tools/forge/tools/sprite-forge/specs/ROD.json', import.meta.url), 'utf8'),
  ) as { records: { state: string; frames: number }[] };
  assert.deepEqual(
    spec.records.map((record) => [record.state, record.frames]),
    ROD_STATES.map((name, record) => [name, ROD_FRAMES[record]]),
  );
  assert.deepEqual(
    ROD_TIPS.map((tips) => tips.length),
    [...ROD_FRAMES],
  );
  assert.deepEqual(
    ROD_STATES.map((name) => TOOL_RECORDS.rod[name]?.frames),
    [...ROD_FRAMES],
    'every record has a place on the screen',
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

test("the hand shows the forge's frame for the line, and the line is tied where that frame draws the tip", () => {
  assert.deepEqual(rodHeld({ ...REST, wind: 1 }), {
    tool: 'rod',
    strike: null,
    dip: 0,
    mark: null,
    pose: { record: 'Wind', frame: 3 },
  });
  assert.deepEqual(rodHeld({ ...REST, phase: 'haul', buck: 0.5 }).pose, { record: 'Haul', frame: 2 });
  assert.deepEqual(rodHeld({ ...REST, phase: 'done' }).pose, { record: 'Idle', frame: 0 }, 'at rest');
  assert.deepEqual(rodTip({ ...REST, phase: 'wait', waitLeft: 3 }), ROD_TIPS[3]?.[1]);
  const bowed = rodTip({ ...REST, phase: 'haul', buck: 0.2 });
  const waiting = rodTip({ ...REST, phase: 'wait' });
  assert.ok(bowed[0] < waiting[0], 'a rod bowed against the fish bends its tip off to the left');
});
