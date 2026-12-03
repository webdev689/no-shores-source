import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { type FightEvent, readFromRoom } from '../network/messages.ts';
import type { Action, FighterView } from '../rules/fighters.ts';
import { kicksOf } from './cameraKick.ts';
import { EVENT, HOW, edgeArrow, feltNow, notABlow, parryCue, threatens, wordOf } from './cues.ts';
import { Flashes } from './flashes.ts';
import { HitStops } from './hitStop.ts';

const PLAYER = 1;
const FOE = 40;
const OTHER = 2;
const RIPOSTE = 2;
const COUNTER = 3;
const event = (kind: number, striker: number, defender: number, how = 1, amount = 0): FightEvent => ({
  tick: 0n,
  kind,
  how,
  striker,
  defender,
  amount,
  stroke: 0,
});
const said = (told: FightEvent) => wordOf(told, PLAYER);

test('a word’s tone is whether it is good or bad for the player, whoever struck', () => {
  assert.deepEqual(said(event(EVENT.hit, FOE, PLAYER, RIPOSTE, 30)), { text: 'Riposte 30', tone: 'taken' });
  assert.deepEqual(said(event(EVENT.hit, FOE, PLAYER, COUNTER, 21)), { text: 'Counter 21', tone: 'taken' });
  assert.deepEqual(said(event(EVENT.hit, PLAYER, FOE, RIPOSTE, 30)), { text: 'Riposte 30', tone: 'great' });
  assert.deepEqual(said(event(EVENT.hit, PLAYER, FOE, 1, 14)), { text: '14', tone: 'dealt' });
  assert.deepEqual(said(event(EVENT.hit, FOE, PLAYER, 1, 14)), { text: '14', tone: 'taken' });
  assert.deepEqual(said(event(EVENT.perfect, PLAYER, FOE)), { text: 'Perfect dodge!', tone: 'taken' });
  assert.deepEqual(said(event(EVENT.perfect, FOE, PLAYER)), { text: 'Perfect dodge!', tone: 'great' });
  assert.deepEqual(said(event(EVENT.killed, FOE, PLAYER)), { text: 'Slain', tone: 'taken' });
  assert.deepEqual(said(event(EVENT.killed, PLAYER, FOE)), { text: 'Slain', tone: 'great' });
  assert.deepEqual(said(event(EVENT.guardBroken, PLAYER, FOE)), { text: 'Guard broken', tone: 'great' });
  assert.equal(said(event(EVENT.guardBroken, FOE, PLAYER)), null, 'the player’s own: Grace Felled says it');
  assert.deepEqual(said(event(EVENT.parried, FOE, PLAYER)), { text: 'Parry!', tone: 'great' });
  assert.deepEqual(said(event(EVENT.parried, PLAYER, FOE)), { text: 'Parried', tone: 'taken' });
  assert.deepEqual(said(event(EVENT.blocked, FOE, PLAYER)), { text: 'Blocked', tone: 'good' });
  assert.deepEqual(said(event(EVENT.staggered, PLAYER, FOE)), { text: 'Felled', tone: 'great' });
  assert.equal(said(event(EVENT.staggered, FOE, PLAYER)), null, 'the player felled: Grace Felled says it');
  assert.deepEqual(said(event(EVENT.killed, FOE, OTHER)), { text: 'Slain', tone: 'plain' });
  assert.equal(said(event(99, FOE, PLAYER)), null);
});

const foe = (action: Action, target: number | null): FighterView => ({
  x: 0,
  y: 0,
  z: 0,
  facing: 0,
  mode: 'ground',
  crouched: false,
  aim: 0,
  side: 'foes',
  arms: 0,
  health: 70,
  healthMax: 70,
  grace: 100,
  graceMax: 100,
  target,
  action,
});

/** The player's parry window as the rules give it (crates/combat/src/tuning.rs PARRY_WINDOW). */
const WINDOW = 15;

test("a parry ring closes as a foe's blow at the player comes down, iron and shots show none to time", () => {
  const swing: Action = { kind: 'attack', stroke: 1, elapsed: 6, strike: 24, end: 60, swing: 'plain', leftHand: false };
  assert.deepEqual(parryCue(foe(swing, PLAYER), PLAYER, WINDOW), { share: 0.75, now: false, window: 15 / 24 });
  assert.equal((parryCue(foe({ ...swing, elapsed: 9 }, PLAYER), PLAYER, WINDOW) as { now: boolean }).now, false);
  assert.equal(
    (parryCue(foe({ ...swing, elapsed: 10 }, PLAYER), PLAYER, WINDOW) as { now: boolean }).now,
    true,
    'gold once fewer ticks are left than the window the rules give',
  );
  assert.deepEqual(parryCue(foe({ ...swing, elapsed: 13 }, PLAYER), PLAYER, WINDOW), {
    share: 11 / 24,
    now: true,
    window: 15 / 24,
  });
  assert.deepEqual(
    parryCue(foe({ ...swing, elapsed: 13 }, PLAYER), PLAYER, WINDOW, false),
    { share: 11 / 24, now: false, window: 0 },
    'a guard that could open no window is never told a press now would parry',
  );
  assert.equal(parryCue(foe({ ...swing, elapsed: 24 }, PLAYER), PLAYER, WINDOW), null, 'landed');
  assert.equal(parryCue(foe(swing, OTHER), PLAYER, WINDOW), null, 'at another');
  const windup = {
    kind: 'telegraph',
    shape: 'sweep',
    elapsed: 30,
    windup: 60,
    origin: [0, 0, 0],
    bearing: 0,
    ahead: 0,
    iron: false,
    feintAt: null,
  } as const;
  assert.deepEqual(parryCue(foe(windup, PLAYER), PLAYER, WINDOW), { share: 0.5, now: false, window: 0.25 });
  assert.equal(parryCue(foe({ ...windup, iron: true }, PLAYER), PLAYER, WINDOW), 'iron');
  assert.equal(parryCue(foe({ ...windup, shape: 'aimed' }, PLAYER), PLAYER, WINDOW), null, 'a shot is never parried');
});

test('a foe threatens the player while it swings, winds up or draws with the player its target', () => {
  const swing: Action = { kind: 'attack', stroke: 1, elapsed: 3, strike: 24, end: 60, swing: 'plain', leftHand: false };
  assert.equal(threatens(foe(swing, PLAYER), PLAYER), true);
  assert.equal(threatens(foe({ kind: 'draw', elapsed: 4 }, PLAYER), PLAYER), true);
  assert.equal(threatens(foe(swing, OTHER), PLAYER), false);
  assert.equal(threatens(foe({ kind: 'idle' }, PLAYER), PLAYER), false);
});

test('an arrow to a point off the screen stands at the edge it lies beyond, pointing at it; none for one on it', () => {
  assert.equal(edgeArrow([0.2, 0.1, 1], 800, 600, 20), null);
  const right = edgeArrow([3, 0, 1], 800, 600, 20);
  assert.deepEqual([right?.x, right?.y, Math.abs(right?.angle ?? 1)], [780, 300, 0]);
  const above = edgeArrow([0, 4, 1], 800, 600, 20);
  assert.deepEqual([above?.x, above?.y, above?.angle], [400, 20, -Math.PI / 2]);
  // Behind the camera and to its left: still the left edge.
  const behind = edgeArrow([-2, 0, -1], 800, 600, 20);
  assert.deepEqual([behind?.x, behind?.y], [20, 300]);
  const straightBehind = edgeArrow([0, 0, -1], 800, 600, 20);
  assert.deepEqual([straightBehind?.x, straightBehind?.y], [400, 580]);
});

test('a shield’s share of a blow is told in its own tone; a blow it held whole numbers no health', () => {
  assert.deepEqual(said(event(EVENT.shielded, PLAYER, FOE, 1, 42.4)), { text: '42', tone: 'shield' });
  assert.equal(said(event(EVENT.hit, PLAYER, FOE, 1, 0)), null);
  assert.deepEqual(said(event(EVENT.shieldBroken, PLAYER, FOE)), { text: 'Shield broken', tone: 'great' });
});

test('a drink’s heal says what it gave back: green over the player who drank, plain over another', () => {
  assert.deepEqual(said(event(EVENT.healed, PLAYER, PLAYER, 0, 39.6)), { text: '+40', tone: 'healed' });
  assert.deepEqual(said(event(EVENT.healed, OTHER, OTHER, 0, 20)), { text: '+20', tone: 'plain' });
});

test("an Elite Dungeon's moments are numbered as the room numbers them on the wire", async () => {
  const written = await readFile(new URL('../../../target/protocol/snapshot.bin', import.meta.url)).catch(() => {
    throw new Error('protocol/snapshot.bin is not built: run `cargo test -p protocol`');
  });
  const snapshot = readFromRoom(new Uint8Array(written));
  if (snapshot?.kind !== 'snapshot') throw new Error('a snapshot');
  const kinds = snapshot.events.filter((each) => each.tick === 1235n).map((each) => each.kind);
  const moments = ['sealBroken', 'runeWrong', 'wardRaised', 'wardBroken', 'reckoningLanded', 'bossWoke'] as const;
  const told = [...moments, 'relicDrained', 'drowned', 'bossSlammed'] as const;
  assert.deepEqual(
    kinds,
    told.map((name) => EVENT[name]),
  );
});

test("a collapse's crush is no blow of its crusher's: it holds no one, kicks no view and surges no weapon", () => {
  // The room tells a crush as How::Crush (crates/room/src/judging.rs).
  const crush = event(EVENT.hit, PLAYER, FOE, 12, 300);
  assert.equal(HOW.crush, 12);
  assert.equal(notABlow(crush), true);
  const stops = new HitStops();
  stops.struck([crush]);
  stops.update(0.05);
  assert.equal(stops.lagOf(PLAYER) + stops.lagOf(FOE), 0, 'no hit-stop');
  assert.deepEqual(kicksOf([crush], PLAYER), kicksOf([], PLAYER), 'no kick of the view');
  const flashes = new Flashes();
  flashes.update([crush], 0.016, { player: PLAYER, look: 1 });
  assert.equal(flashes.ownOf(null).contact, null, "no weapon's flash");
});

test("a hit is felt once: the player's own foreseen as it landed, and the room's word on it not again", () => {
  const blow = (over: Partial<FightEvent>): FightEvent => ({
    tick: 1n,
    kind: EVENT.hit,
    how: 1,
    striker: 1,
    defender: 7,
    amount: 10,
    stroke: 3,
    ...over,
  });
  const foreseen = blow({ amount: 8 });
  const felt = blow({ felt: true });
  const other = blow({ striker: 7, defender: 1 });
  assert.deepEqual(feltNow([foreseen], [felt, other]), [foreseen, other]);
  assert.deepEqual(feltNow([], [blow({})]), [blow({})], 'one not foreseen is felt as the room tells it');
});
