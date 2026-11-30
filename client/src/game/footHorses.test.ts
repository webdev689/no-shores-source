import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OVER_HEAD_M } from '../combat/marksOver.ts';
import { HORSE_LAYER } from '../forge/looks.ts';
import { ASKS, type GearAsk } from '../network/gearMessages.ts';
import type { SeenHorse } from '../network/horseMessages.ts';
import type { Card, Cards } from '../player/cards.ts';
import { type Dress, plainDress } from '../player/dressing.ts';
import { Walker } from '../player/walker.ts';
import { Whistle } from '../player/whistle.ts';
import { FootHorses, RIDE_OFFER_M, UNTAKEN_S } from './footHorses.ts';
import { SEARCH_PICTURE } from './overheadMarks.ts';

const PLAYER = 1;
const OTHER = 2;
const body = { x: 0, y: 0, z: 0, mode: 'ground' } as const;

/** A walker standing on foot at the middle, its weapon out, in plain clothes on a coat. */
function walker(): Walker {
  const dress = {
    ...plainDress('human', 0.4),
    outfit: { ...plainDress('human', 0.4).outfit, coat: 'bay', drawn: true },
  };
  return Object.assign(Object.create(Walker.prototype) as Walker, {
    player: { body, mounted: false, drawn: true },
    you: { dress },
    whistle: new Whistle(),
  });
}

/** The fight the horses read, its own fighter doing `kind`, and every ask it was given. */
function fight(kind = 'idle') {
  const asked: GearAsk[] = [];
  const others = new Map([[OTHER, { anim: 'idle', body: { x: 30, y: 0, z: 0 } }]]);
  return { player: PLAYER, others, own: { action: { kind } }, askGear: (each: GearAsk) => asked.push(each), asked };
}

/** A forge that composes every card at once, keeping what each was asked for. */
function forge() {
  const asked: { dress: Dress; anim: string; alone?: readonly string[] }[] = [];
  const card = { width: 64, height: 64 } as unknown as Card;
  const cards = {
    frames: () => 4,
    card: (_id: number, dress: Dress, anim: string, ...rest: unknown[]) => {
      asked.push({ dress, anim, alone: rest.at(-1) as readonly string[] });
      return card;
    },
  } as unknown as Cards;
  return { cards, asked };
}

const horse = (feet: readonly [number, number, number], more: Partial<SeenHorse> = {}): SeenHorse => ({
  player: PLAYER,
  at: feet,
  facing: 0,
  galloping: false,
  called: false,
  ...more,
});
const shown = (cards: Cards, clock = 0) => ({
  forge: cards,
  eye: [0, 10, 2] as const,
  clock,
  seconds: 0.016,
  quiet: true,
});
const people = { dressOf: () => null };

test('a whistle begun is asked of the room once', () => {
  const [rider, room, horses] = [walker(), fight(), new FootHorses()];
  rider.whistle.begin();
  horses.frame(rider, room, [], people, shown(forge().cards));
  horses.frame(rider, room, [], people, shown(forge().cards));
  assert.deepEqual(room.asked, [{ kind: ASKS.whistle }]);
});

test('a whistle begun while the horse is already on its way is none: no ask, no sound, stopped', () => {
  const [rider, room, horses] = [walker(), fight(), new FootHorses()];
  rider.whistle.begin();
  horses.frame(rider, room, [horse([30, 0, 0], { galloping: true })], people, shown(forge().cards));
  assert.deepEqual(room.asked, []);
  assert.equal(rider.whistle.share, null);
});

test('a called horse mounts the player once: a ride the room did not take is not tried again while it waits', () => {
  const [horses, rider] = [new FootHorses(), walker()];
  const called = [horse([1.4, 0, 0], { called: true })];
  horses.frame(rider, fight(), called, people, shown(forge().cards, 10));
  assert.equal(rider.player.mounted, true);
  horses.frame(rider, fight(), called, people, shown(forge().cards, 10 + UNTAKEN_S + 0.1));
  assert.equal(rider.player.mounted, false, 'let go of');
  horses.frame(rider, fight(), called, people, shown(forge().cards, 10 + UNTAKEN_S + 0.2));
  assert.equal(rider.player.mounted, false, 'not tried again');
});

test('the player is mounted as their horse waits called at their side, its weapon put away, and only while free', () => {
  const called = [horse([1.4, 0, 0], { called: true })];
  const busy = walker();
  new FootHorses().frame(busy, fight('attack'), called, people, shown(forge().cards));
  assert.equal(busy.player.mounted, false, 'mid-blow, it waits');
  const free = walker();
  new FootHorses().frame(free, fight(), called, people, shown(forge().cards));
  assert.deepEqual([free.player.mounted, free.player.drawn], [true, false]);
});

test('E rides the player’s own horse standing within reach, and the glass stands over it, not over a galloping one', () => {
  const horses = new FootHorses();
  const rider = walker();
  const near = horses.frame(rider, fight(), [horse([RIDE_OFFER_M - 0.1, 0, 0])], people, shown(forge().cards));
  assert.equal(horses.use?.words, 'Ride your horse');
  assert.deepEqual(near.marks, [{ picture: SEARCH_PICTURE, at: [RIDE_OFFER_M - 0.1, 0, 1.9 + OVER_HEAD_M] }]);
  horses.use?.run();
  assert.equal(rider.player.mounted, true);
  const far = horses.frame(walker(), fight(), [horse([RIDE_OFFER_M + 0.1, 0, 0])], people, shown(forge().cards));
  assert.equal(horses.use, null, 'out of reach');
  assert.equal(far.marks.length, 1, 'but marked');
  const coming = horses.frame(walker(), fight(), [horse([1, 0, 0], { galloping: true })], people, shown(forge().cards));
  assert.deepEqual([horses.use, coming.marks], [null, []], 'on its way, neither');
});

test('a ride the room does not take is let go of a moment later', () => {
  const [horses, rider] = [new FootHorses(), walker()];
  const standing = [horse([1, 0, 0])];
  horses.frame(rider, fight(), standing, people, shown(forge().cards, 10));
  horses.use?.run();
  horses.frame(rider, fight(), standing, people, shown(forge().cards, 10 + UNTAKEN_S / 2));
  assert.equal(rider.player.mounted, true, 'the room is given its moment');
  horses.frame(rider, fight(), standing, people, shown(forge().cards, 10 + UNTAKEN_S * 2));
  assert.equal(rider.player.mounted, false, 'still standing on the room’s word: the page gets down');
});

test('each horse is drawn alone, its rider’s horse and barding, standing or galloping', () => {
  const { cards, asked } = forge();
  const other = { ...plainDress('human', 0.6), outfit: { ...plainDress('human', 0.6).outfit, barding: 'ember_plate' } };
  const seen = [horse([1, 0, 0]), horse([20, 0, 0], { player: OTHER, galloping: true })];
  const drawn = new FootHorses().frame(walker(), fight(), seen, { dressOf: () => other }, shown(cards));
  assert.equal(drawn.cards.length, 2);
  assert.deepEqual(
    asked.map((each) => [each.anim, each.dress.outfit.coat ?? null, each.alone?.[0]]),
    [
      ['horseidle', 'bay', HORSE_LAYER],
      ['horsegallop', other.outfit.coat ?? null, HORSE_LAYER],
    ],
  );
  assert.equal(asked[1]?.alone?.length, 2, 'its barding over the horse');
});
