import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { FootContext } from './foot.ts';
import { nextOtherId, otherWorking, rulesOf } from './footRoom.ts';
import type { Cards } from '../player/cards.ts';
import { plainDress } from '../player/dressing.ts';
import { SWING_S } from './skills/swing.ts';

test('another player’s figure number is never given twice in the page’s life, and stays clear of the player’s own', () => {
  const numbers = Array.from({ length: 500 }, () => nextOtherId());
  assert.equal(new Set(numbers).size, numbers.length);
  assert.ok(numbers.every((number) => number > 1));
});

test('the fight’s rules are made once for a room module, however many places ask', async () => {
  const bytes = await readFile(
    builtFile(new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)),
  );
  const module = Promise.resolve(new WebAssembly.Module(bytes));
  const context = { roomModule: module } as unknown as FootContext;
  const [first, second] = [await rulesOf(context), await rulesOf(context)];
  assert.equal(first, second);
  assert.ok(first.roster.length > 0);
  const other = { roomModule: Promise.resolve(new WebAssembly.Module(bytes)) } as unknown as FootContext;
  assert.notEqual(await rulesOf(other), first, 'another module has its own');
});

test("another player's work is shown by its skill's move where the forge draws it, swung as long as it goes on", () => {
  const drawn = new Set(['fell', 'angle']);
  const forge = { drawsWhole: (_dress: unknown, anim: string) => drawn.has(anim), frames: () => 8 } as unknown as Cards;
  const dress = plainDress('human', 0.6);
  assert.deepEqual(otherWorking(0, 0, dress, forge), { move: 'fell', frame: 0, prop: 'prop_woodaxe' }, 'felling');
  assert.equal(otherWorking(0, SWING_S / 2, dress, forge)?.frame, 4, 'half a swing on');
  assert.equal(otherWorking(0, SWING_S + 0.1, dress, forge)?.frame, 0, 'at rest till the next blow');
  assert.equal(otherWorking(1, 0, dress, forge), null, 'a move the forge does not draw yet: none');
  assert.equal(otherWorking(3, 0, dress, forge), null, "a fishing is left to the rod's own");
});
