import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FightEvent } from '../network/messages.ts';
import { EVENT, HOW } from './cues.ts';
import { Foresight } from './foresight.ts';

const PLAYER = 1;
const FOE = 7;
const hit = (how: number): FightEvent => ({
  tick: 10n,
  kind: EVENT.hit,
  how,
  striker: PLAYER,
  defender: FOE,
  amount: 5,
  stroke: 0,
});

test("a shot's word on a foe is never taken for the crack foreseen on it, which the crack's own word answers", () => {
  const foresight = new Foresight();
  foresight.foreseeCrack([FOE], PLAYER, 10, 14);
  assert.equal(foresight.felt(hit(HOW.shot), PLAYER).felt, undefined, "the shot's flash and sound its own");
  assert.equal(foresight.felt(hit(HOW.spell), PLAYER).felt, true, "the crack's word felt already");
});
