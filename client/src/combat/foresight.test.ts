import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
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
  const word = { tick: 10n, spells: [] };
  assert.equal(foresight.felt(hit(HOW.shot), PLAYER, word).felt, undefined, "the shot's flash and sound its own");
  const crack = { id: 3, kind: SPELLS.crack, caster: PLAYER, art: 3, at: [0, 0, 0], heads: null, seeks: FOE } as const;
  const cracked = { tick: 10n, spells: [{ ...crack, age: 1, life: 12, radius: 5.5 }] };
  assert.equal(foresight.felt(hit(HOW.spell), PLAYER, cracked).felt, true, "the crack's word felt already");
});

test("a dagger's hit on the foe a crack is foreseen on never takes the crack's place: only the room's word on a crack", () => {
  const foresight = new Foresight();
  foresight.foreseeCrack([FOE], PLAYER, 10, 14);
  // The room tells a crack's hit as any spell's; its crack, shown from the tick it landed, tells it apart.
  const crack = { id: 3, kind: SPELLS.crack, caster: PLAYER, art: 3, at: [0, 0, 0], heads: null, seeks: FOE } as const;
  const word = (tick: bigint, cracks: number) => ({
    tick,
    spells: Array.from({ length: cracks }, () => ({ ...crack, age: Number(tick - 10n) + 1, life: 12, radius: 5.5 })),
  });
  const dagger = { ...hit(HOW.spell), tick: 8n };
  assert.equal(foresight.felt(dagger, PLAYER, word(8n, 0)).felt, undefined, "the dagger's flash and sound its own");
  // Nor one told beside the crack's in a snapshot that shows the crack, a tick before it landed.
  const before = { ...hit(HOW.spell), tick: 9n };
  assert.equal(foresight.felt(before, PLAYER, word(12n, 1)).felt, undefined, 'only on the tick the crack landed');
  assert.equal(foresight.felt(hit(HOW.spell), PLAYER, word(12n, 1)).felt, true, "the crack's word felt already");
});
