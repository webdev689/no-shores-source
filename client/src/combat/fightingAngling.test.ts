import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as flatbuffers from 'flatbuffers';
import { Input } from '../../../generated/messages/ts/overlook/wire.ts';
import type { Snapshot } from '../network/roomConnection.ts';
import type { CombatRules } from '../rules/combatRules.ts';
import { UNTRIMMED_FLOATS } from '../rules/fighters.ts';
import type { Body, Controls, MovementRules } from '../rules/movementRules.ts';
import { type FightButtons, Fighting } from './fighting.ts';

const STILL: Controls = { forward: 0, sideways: 0, yaw: 0, run: false, jump: false, crouch: false, mounted: false };
const UNPRESSED: FightButtons = { swing: false, shoot: false, guard: false, dodge: false, pitch: 0 };

test("a click while the line is out reaches the room as the rod's strike, and the page swings nothing", () => {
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
  fighting.receive({
    kind: 'snapshot',
    tick: 1n,
    players: [seen],
    dressed: [],
    foes: [],
    events: [],
    shots: [],
    spells: [],
  } as unknown as Snapshot);
  const swings: boolean[] = [];
  fighting.angling = (sequence, yaw, swing) => (swings.push(swing), { rod: 1, out: true });
  const steps = fighting.steps({ tickSeconds: 1 / 30 } as unknown as MovementRules);
  fighting.press({ ...UNPRESSED, swing: true });
  steps.step({} as Body, STILL);
  fighting.press(UNPRESSED);
  steps.step({} as Body, STILL);
  const strokes = sent.map((bytes) => Input.getRootAsInput(new flatbuffers.ByteBuffer(bytes)).combat(0));
  assert.deepEqual(swings, [true, false], 'the act strikes once for the click');
  assert.notEqual(strokes[0] ?? 0, 0, 'the click is sent');
  assert.equal(strokes[1] ?? 0, 0, 'and only once');
  assert.ok(
    predicted.every((stroke) => stroke === 0),
    'the page predicts no swing',
  );
});
