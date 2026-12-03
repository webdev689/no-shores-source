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
import { tapsOn } from './phoneRig.test.ts';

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
    player: { body, mounted: false, drawn: true, facing: 0 },
    you: { dress },
    whistle: new Whistle(),
  });
}

/** The fight the horses read, its own fighter doing `kind`, and every ask it was given. */
function fight(kind = 'idle') {
  const asked: GearAsk[] = [];
  const others = new Map([[OTHER, { anim: 'idle', body: { x: 30, y: 0, z: 0 } }]]);
  const own = { action: { kind } };
  return { player: PLAYER, others, own, reviving: false, askGear: (each: GearAsk) => asked.push(each), asked };
}

/** A forge that composes every card at once, keeping what each was asked for. */
function forge() {
  const asked: { dress: Dress; anim: string; alone?: readonly string[] }[] = [];
  const forgot: number[] = [];
  const card = { width: 64, height: 64 } as unknown as Card;
  const cards = {
    frames: () => 4,
    forget: (id: number) => forgot.push(id),
    card: (_id: number, dress: Dress, anim: string, ...rest: unknown[]) => {
      asked.push({ dress, anim, alone: rest.at(-1) as readonly string[] });
      return card;
    },
  } as unknown as Cards;
  return { cards, asked, forgot };
}

const horse = (feet: readonly [number, number, number], more: Partial<SeenHorse> = {}): SeenHorse => ({
  player: PLAYER,
  at: feet,
  facing: 0,
  galloping: false,
  called: false,
  ...more,
});
const shown = (cards: Cards, clock = 0, holding = false) => ({
  forge: cards,
  eye: [0, 10, 2] as const,
  clock,
  seconds: 0.016,
  quiet: true,
  holding,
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

test('aloft or lashing, no ride is offered nor a called horse mounted, as the room refuses one', () => {
  for (const held of [{ tempest: 300 }, { lashes: 300 }]) {
    const anima = { ...fight(), own: { action: { kind: 'idle' }, statuses: { tempest: 0, lashes: 0, ...held } } };
    const rider = walker();
    const horses = new FootHorses();
    horses.frame(rider, anima, [horse([1.4, 0, 0], { called: true })], people, shown(forge().cards));
    assert.equal(rider.player.mounted, false, 'the called horse waits');
    horses.frame(rider, anima, [horse([1.4, 0, 0])], people, shown(forge().cards));
    assert.equal(horses.use, null, 'no ride offered');
  }
});

test('E rides the player’s own horse standing within reach, and the glass stands over it, not over a galloping one', () => {
  const horses = new FootHorses();
  const rider = walker();
  const near = horses.frame(rider, fight(), [horse([RIDE_OFFER_M - 0.1, 0, 0])], people, shown(forge().cards));
  assert.equal(horses.use?.words, 'Ride your horse');
  const horseAt = [RIDE_OFFER_M - 0.1, 0] as const;
  assert.deepEqual(horses.use?.at, horseAt, 'on a phone a tap on the horse rides it');
  assert.deepEqual(tapsOn(horses.use, horseAt, [0, 0]), { thing: true, own: false });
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

test('a called horse waits while the player holds E, and mounts them once they let go', () => {
  const [horses, rider] = [new FootHorses(), walker()];
  const called = [horse([1.4, 0, 0], { called: true })];
  horses.frame(rider, fight(), called, people, shown(forge().cards, 10, true));
  assert.equal(rider.player.mounted, false, 'a gather, a search or a revive under way is not broken off');
  horses.frame(rider, fight(), called, people, shown(forge().cards, 10.1));
  assert.equal(rider.player.mounted, true);
});

test('a rider whose E held takes up a revive gets down for it', () => {
  const rider = walker();
  rider.player = { ...rider.player, mounted: true };
  new FootHorses().frame(rider, { ...fight(), reviving: true }, [], people, shown(forge().cards));
  assert.equal(rider.player.mounted, false);
});

test('E rides the player’s horse 2 m up or down, as the room lets it; no glass over another’s', () => {
  const horses = new FootHorses();
  horses.frame(walker(), fight(), [horse([1, 0, 1.9])], people, shown(forge().cards));
  assert.equal(horses.use?.words, 'Ride your horse');
  const others = horses.frame(walker(), fight(), [horse([1, 0, 0], { player: OTHER })], people, shown(forge().cards));
  assert.deepEqual([horses.use, others.marks], [null, []]);
});

test('the player’s own horse is their figure while they ride, and stands beside them at once as they get down', () => {
  const { cards, asked, forgot } = forge();
  const [horses, rider, standing] = [new FootHorses(), walker(), [horse([1, 0, 0])]];
  horses.frame(rider, fight(), standing, people, shown(cards, 10));
  horses.use?.run();
  const riding = horses.frame(rider, fight(), standing, people, shown(cards, 10.05));
  assert.deepEqual([riding.cards.length, riding.marks.length], [0, 0], 'not drawn twice before the room says ridden');
  rider.getDown();
  const down = horses.frame(rider, fight(), [], people, shown(cards, 10.1));
  assert.equal(down.cards.length, 1, 'drawn before the room tells of it');
  assert.deepEqual(down.marks[0]?.at, [0.9, 0, 1.9 + OVER_HEAD_M], 'to their right, the glass over it');
  assert.equal(asked.at(-1)?.anim, 'horseidle');
  rider.player = { ...rider.player, mounted: true };
  horses.frame(rider, fight(), [], people, shown(cards, 10.2));
  assert.equal(forgot.length, 2, 'its card let go of each time it goes: as they rode, and again');
});

test('a rider numbered as one in the room left first shows their own horse, not that room’s', () => {
  // A forge that shows a card number's last card while its next one composes, as the page's does.
  const last = new Map<number, Card>();
  const cards = {
    frames: () => 4,
    forget: (id: number) => last.delete(id),
    card: (id: number, dress: Dress) => {
      const card = last.get(id) ?? ({ dress } as unknown as Card);
      last.set(id, card);
      return card;
    },
  } as unknown as Cards;
  const [left, entered] = [plainDress('human', 0.4), plainDress('human', 0.6)];
  const seen = [horse([20, 0, 0], { player: OTHER })];
  new FootHorses().frame(walker(), fight(), seen, { dressOf: () => left }, shown(cards));
  // The next room numbers its riders afresh: its rider OTHER is another player, the last room's horse never let go.
  const drawn = new FootHorses().frame(walker(), fight(), seen, { dressOf: () => entered }, shown(cards));
  assert.equal((drawn.cards[0]?.card as unknown as { dress: Dress } | undefined)?.dress, entered);
});

test('a room left lets go of every horse’s card it drew', () => {
  const [carded, forgot] = [new Set<number>(), new Set<number>()];
  const cards = {
    frames: () => 4,
    forget: (id: number) => forgot.add(id),
    card: (id: number) => (carded.add(id), { width: 64, height: 64 } as unknown as Card),
  } as unknown as Cards;
  const horses = new FootHorses();
  const seen = [horse([1, 0, 0]), horse([20, 0, 0], { player: OTHER })];
  horses.frame(walker(), fight(), seen, { dressOf: () => plainDress('human', 0.6) }, shown(cards));
  horses.leave(cards);
  assert.equal(carded.size, 2);
  assert.deepEqual(forgot, carded);
});
