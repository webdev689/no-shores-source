import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as flatbuffers from 'flatbuffers';
import { Input } from '../../../generated/messages/ts/overlook/wire.ts';
import type { Snapshot } from '../network/roomConnection.ts';
import type { CombatRules } from '../rules/combatRules.ts';
import { UNTRIMMED_FLOATS } from '../rules/fighters.ts';
import type { Body, Controls, MovementRules } from '../rules/movementRules.ts';
import { NO_BUTTONS } from './fightParts.ts';
import { Fighting } from './fighting.ts';

const STILL: Controls = { forward: 0, sideways: 0, yaw: 0.5, run: false, jump: false, letGo: false, mounted: false };

test("a click while the line is out reaches the room as the rod's strike, the page swings nothing, arms away", () => {
  const predicted: number[] = [];
  const rules = {
    predict: (fighter: Float64Array, intent: Float64Array) => (
      predicted.push(intent[0] ?? 0),
      { fighter, fired: null, hits: [] }
    ),
    strokeReach: () => 1,
    setRing: () => false,
  } as unknown as CombatRules;
  const sent: Uint8Array[] = [];
  const fighting = new Fighting(rules, {
    player: 1,
    dressed: [],
    joins: 1,
    rejoining: false,
    lost: null,
    quiet: false,
    send: (bytes) => void sent.push(bytes),
    pump: () => undefined,
  });
  const seen = {
    player: 1,
    acknowledged: 0,
    fighter: new Float64Array(UNTRIMMED_FLOATS),
    standing: { kind: 'inside' },
  };
  const snapshot = { kind: 'snapshot', tick: 1n, players: [seen], dressed: [], foes: [], events: [], shots: [] };
  fighting.receive({ ...snapshot, spells: [] } as unknown as Snapshot);
  const asked: [number, number, number, boolean][] = [];
  fighting.angling = {
    out: true,
    tick: (sequence, yaw, pitch, swing) => (asked.push([sequence, yaw, pitch, swing]), { rod: 1, out: true }),
  };
  fighting.arms = 3;
  const steps = fighting.steps({ tickSeconds: 1 / 30 } as unknown as MovementRules);
  fighting.press({ ...NO_BUTTONS, swing: true, pitch: 0.25 });
  steps.step({} as Body, STILL);
  fighting.press({ ...NO_BUTTONS, pitch: 0.25 });
  steps.step({} as Body, STILL);
  const inputs = sent.map((bytes) => Input.getRootAsInput(new flatbuffers.ByteBuffer(bytes)));
  assert.deepEqual(
    asked.map(([, yaw, pitch, swing]) => [yaw, pitch, swing]),
    [
      [0.5, 0.25, true],
      [0.5, 0.25, false],
    ],
    'the rod is asked once an input, with its look, and strikes once for the click',
  );
  assert.notEqual(inputs[0]?.combat(0) ?? 0, 0, 'the click is sent');
  assert.equal(inputs[1]?.combat(0) ?? 0, 0, 'and only once');
  assert.deepEqual(
    inputs.map((input) => [input.rod(), input.arms()]),
    [
      [1, 0],
      [1, 0],
    ],
    "the rod's buttons go with each input, the weapon put away",
  );
  assert.ok(
    predicted.every((stroke) => stroke === 0),
    'the page predicts no swing',
  );
});
