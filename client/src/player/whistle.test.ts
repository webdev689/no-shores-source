import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startMovementRules } from '../rules/movementRules.ts';
import type { Cards } from './cards.ts';
import { plainDress } from './dressing.ts';
import type { InputFrame } from './input.ts';
import { newPlayer } from './player.ts';
import { Walker } from './walker.ts';
import { WHISTLE_SECONDS, Whistle, deckControls } from './whistle.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/movement_wasm.wasm', import.meta.url);
const rules = await startMovementRules(
  await readFile(MODULE).catch(() => {
    throw new Error('movement_wasm.wasm is not built: run `npm run wasm` first');
  }),
);
/** A walker standing on open ground with a horse worn and its sword drawn. */
const standing = () => {
  rules.setCourse([]);
  const forge = { frames: () => 4, draws: () => true, drawsWhole: () => true, walking: () => null };
  const hands = { swing: null, muzzle: null, cancel: () => undefined, update: () => undefined, strokes: () => 0 };
  const dress = plainDress('human', 0.3);
  const drawn = { ...dress, outfit: { ...dress.outfit, right: 'sword_iron', drawn: true } };
  const you = { id: 1, x: 0, y: 0, z: 0, facing: 0, dress: drawn, anim: 'idle', frame: null, spin: false };
  const pieces = [you, hands] as unknown as [
    ConstructorParameters<typeof Walker>[1],
    ConstructorParameters<typeof Walker>[2],
  ];
  const walker = new Walker({ ...newPlayer(rules, 0, 0), drawn: true }, ...pieces, {
    ...forge,
    warm: () => undefined,
    pump: () => undefined,
    card: () => null,
  } as unknown as Cards);
  walker.rides = true;
  return walker;
};
/** The controls with `keys` held and `pressed` pressed. */
const keys = (held: readonly string[], pressed: readonly string[] = []): InputFrame => ({
  held: (action) => held.includes(action),
  pressed: (action) => pressed.includes(action),
  released: () => false,
  ...{ lookX: 0, lookY: 0, wheel: 0, locked: true },
});

test('a whistle runs its two seconds while the player stands free, is told to the room once, and ends', () => {
  const whistle = new Whistle();
  assert.equal(whistle.share, null);
  assert.equal(whistle.begin(), true);
  assert.equal(whistle.begin(), false, 'one at a time');
  assert.equal(whistle.takeBegun(), true);
  assert.equal(whistle.takeBegun(), false, 'told once');
  whistle.frame(WHISTLE_SECONDS / 2, true);
  assert.equal(whistle.share, 0.5);
  whistle.frame(WHISTLE_SECONDS / 2, true);
  assert.equal(whistle.share, null, 'its two seconds over');
});

test('moving, the fight or a fall stops a whistle at once', () => {
  const whistle = new Whistle();
  whistle.begin();
  whistle.frame(0.5, true);
  whistle.frame(0.01, false);
  assert.equal(whistle.share, null);
  assert.equal(whistle.begin(), true, 'and another may begin');
});

test('on a ship’s deck the mount key neither whistles nor carries a whistle ashore; every other key is as pressed', () => {
  const pressed = { pressed: (action: string) => action === 'mount' || action === 'use' } as unknown as InputFrame;
  const deck = deckControls(pressed);
  assert.equal(deck.pressed('mount'), false);
  assert.equal(deck.pressed('use'), true);
});

test('a whistle stopped before the room was told of it is never told; none begins while the horse is coming', () => {
  const whistle = new Whistle();
  whistle.begin();
  whistle.frame(0, false);
  assert.equal(whistle.takeBegun(), false, 'the room would not have begun it');
  whistle.coming = true;
  assert.equal(whistle.begin(), false);
});

test('the mount key whistles only standing still and idle, the weapon put away; walking stops it', () => {
  const tick = rules.tickSeconds;
  const walking = standing();
  walking.step(keys(['forward'], ['mount']), rules, tick);
  assert.equal(walking.whistle.share, null, 'none begins on the move');
  assert.equal(walking.player.drawn, true, 'and the weapon stays out');
  const busy = standing();
  busy.step(keys([], ['mount']), rules, tick, null, false, false);
  assert.deepEqual([busy.whistle.share, busy.player.drawn], [null, true], 'none mid-blow');
  const still = standing();
  still.frame(keys([], ['mount']), rules, tick, tick);
  assert.notEqual(still.whistle.share, null, 'standing, it begins');
  assert.equal(still.player.drawn, false, 'the weapon put away');
  assert.equal(still.whistle.takeBegun(), true, 'told the room as it began');
  still.frame(keys(['forward']), rules, tick, 2 * tick);
  assert.equal(still.whistle.share, null, 'walking stops it');
});

test('a cast, a fall or the fight stops a whistle as the room stops its own', () => {
  const tick = rules.tickSeconds;
  const stops = [
    (walker: Walker) => (walker.player = { ...walker.player, cast: 0 }),
    (walker: Walker) => (walker.fall = { facing: 0 } as Walker['fall']),
  ];
  for (const stop of stops) {
    const walker = standing();
    walker.frame(keys([], ['mount']), rules, tick, tick);
    stop(walker);
    walker.show(keys([]), tick, 2 * tick);
    assert.equal(walker.whistle.share, null);
  }
  const fought = standing();
  fought.frame(keys([], ['mount']), rules, tick, tick);
  const own = { action: { kind: 'swing' } };
  fought.show(keys([]), tick, 2 * tick, { own } as unknown as Parameters<Walker['show']>[3]);
  assert.equal(fought.whistle.share, null);
});
