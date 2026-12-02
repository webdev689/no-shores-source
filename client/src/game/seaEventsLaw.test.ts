import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { HEROIC, PUBLIC_PHASE, type PublicEvent } from '../network/publicMessages.ts';
import { STRIKE_TOLD, TOLD, type SeenStrike } from '../network/seaHarbour.ts';
import { chartMarksOf, isleMarksOf } from './mapMarks.ts';
import { SeaBanners } from './seaBanners.ts';
import {
  SEA_KIND,
  SEA_MARK,
  SEA_WATERS,
  SHIP_STATE,
  nearEventWords,
  seaBannerOf,
  seaBeatOf,
  seaEventMapOf,
  seaQuestOf,
  seaSchedule,
  strikeBannerOf,
  strikeMapOf,
  turnWords,
} from './seaEventsLaw.ts';
import { linesOf } from './seaWord.ts';

const convoy = (more: Partial<PublicEvent> = {}): PublicEvent => ({
  kind: SEA_KIND.convoy,
  phase: PUBLIC_PHASE.running,
  ground: [10_000, 20_000, 0],
  radius: 2_000,
  ticksLeft: 6 * 3600,
  nextKind: SEA_KIND.merchantman,
  nextGround: [0, 0, 0],
  nextTicks: 0,
  stage: 0,
  stages: 0,
  progress: 800,
  needed: 1000,
  heroic: HEROIC.offered,
  heroicTicks: 3 * 3600,
  bonus: false,
  marks: [
    { kind: SEA_MARK.laden, id: 1, at: [10_000, 20_000, 0], health: 0.8, state: SHIP_STATE.fighting },
    { kind: SEA_MARK.titheShip, id: 2, at: [10_300, 20_000, 0], health: 1, state: SHIP_STATE.atSea },
    { kind: SEA_MARK.titheShip, id: 3, at: [10_300, 20_200, 0], health: 0, state: SHIP_STATE.gone },
  ],
  nextWaveTicks: 0,
  ...more,
});
const strike = (more: Partial<SeenStrike> = {}): SeenStrike => ({
  at: [50_000, 60_000],
  state: 'waiting',
  fleet: 0,
  flagship: 1,
  turnMinutes: 312,
  ...more,
});

test("the page's schedule of the sea's events is the room's: every minute of a day, in both Tithe waters", async () => {
  // Written by `cargo test -p room` (crates/room/src/sea_events_tests.rs): each water's [kind, start] a minute.
  const text = await readFile(new URL('../../../target/protocol/sea_schedule.json', import.meta.url), 'utf8').catch(
    () => {
      throw new Error('run `cargo test -p room` first: it writes target/protocol/sea_schedule.json');
    },
  );
  const { first, waters } = JSON.parse(text) as { first: number; waters: Record<string, [number, number][]> };
  assert.deepEqual(Object.keys(waters), [...SEA_WATERS]);
  for (const water of SEA_WATERS)
    waters[water]?.forEach(([kind, start], nth) => {
      assert.deepEqual(seaSchedule(water, first + nth), { kind, start }, `${water} at ${first + nth}`);
    });
  assert.equal(seaSchedule('continent-1', first), null, 'home waters hold none');
});

test('a convoy running shows its name, its countdown, the laden ship’s hull and the heroic task', () => {
  const banner = seaBannerOf(convoy(), 'The Sunscorch Coves');
  assert.deepEqual(
    [banner?.kicker, banner?.title, banner?.place, banner?.clock, banner?.objective],
    [
      'Public event at sea',
      'The Tithe Convoy',
      'The Sunscorch Coves',
      '6:00',
      'Sink the laden ship before it makes port',
    ],
  );
  assert.deepEqual(banner?.bar, { share: 0.8, label: 'Laden ship 80%', danger: false });
  assert.deepEqual(banner?.heroic, { text: 'Sink it within five minutes', clock: '3:00', met: false });
  const merchant = seaBannerOf(convoy({ kind: SEA_KIND.merchantman, progress: 400 }), 'x');
  assert.equal(merchant?.bar?.danger, true, 'the merchantman’s hull draining is a loss');
  const won = seaBannerOf(convoy({ phase: PUBLIC_PHASE.won, heroic: HEROIC.met }), 'x', true);
  assert.deepEqual(
    [won?.tone, won?.objective, won?.heroic?.text],
    ['won', 'Your chest floats where it ended', 'Heroic'],
  );
  const sank = seaBannerOf(convoy({ kind: SEA_KIND.merchantman, phase: PUBLIC_PHASE.failed, progress: 0 }), 'x');
  assert.equal(sank?.objective, 'The merchantman went down');
  assert.equal(seaBannerOf(null, 'x'), null);
});

test('its tracker counts the Tithe ships still afloat, and the held map marks it while it runs', () => {
  const quest = seaQuestOf(convoy(), 'The Sunscorch Coves');
  assert.deepEqual(quest?.steps, [
    { text: 'Sink the laden ship before it makes port' },
    { text: 'Escorts afloat', count: 1 },
    { text: 'Heroic: sink it within five minutes' },
  ]);
  assert.deepEqual(seaEventMapOf(convoy()), { at: [10_000, 20_000], words: 'The Tithe Convoy 6:00' });
  assert.equal(seaEventMapOf(convoy({ phase: PUBLIC_PHASE.won })), null);
});

test('its banner slides in as it begins and ends, never again for the same event running', () => {
  assert.equal(seaBeatOf(null, convoy()), 'begun');
  assert.equal(seaBeatOf(convoy(), convoy({ ticksLeft: 100 })), null);
  assert.equal(seaBeatOf(convoy(), convoy({ phase: PUBLIC_PHASE.won })), 'won');
  assert.equal(seaBeatOf(convoy(), convoy({ phase: PUBLIC_PHASE.failed })), 'failed');
});

test('the display says an event or the waiting strike is near within 8 km', () => {
  assert.equal(nearEventWords(convoy(), [13_000, 20_000]), 'The Tithe Convoy is near · 3.0 km');
  assert.equal(nearEventWords(convoy(), [30_000, 20_000]), null);
  const banners = new SeaBanners();
  const shown = banners.frame({
    room: { strike: strike(), event: null, flotsam: [] },
    captains: null,
    from: [50_000, 64_000],
    clock: 0,
    strikeTold: null,
    waterName: () => 'The Lantern Sea',
  });
  assert.equal(shown.near, 'The Tithe’s flagship is near · 4.0 km');
});

test('the strike is marked on the held map with the time until it moves, and its banner follows its fight', () => {
  assert.equal(turnWords(312), '5 h 12 min');
  assert.equal(turnWords(12), '12 min');
  assert.deepEqual(strikeMapOf(strike()), {
    at: [50_000, 60_000],
    words: 'Sea strike: the Tithe’s flagship · moves in 5 h 12 min',
  });
  const marks = isleMarksOf([], [], [], { strike: strike(), event: convoy() });
  assert.deepEqual(
    marks.map((mark) => [mark.kind, mark.words]),
    [
      ['strike', 'Sea strike: the Tithe’s flagship · moves in 5 h 12 min'],
      ['event', 'The Tithe Convoy 6:00'],
    ],
  );
  const escorts = strikeBannerOf(
    strike({ state: 'fought', fleet: 2 }),
    'The Lantern Sea',
    { flagshipIn: false },
    false,
  );
  assert.deepEqual([escorts?.clock, escorts?.objective], ['2 of 4 ships', 'Sink the escorts. The flagship holds off']);
  const flagship = strikeBannerOf(strike({ state: 'fought', flagship: 0.4 }), 'x', { flagshipIn: true }, false);
  assert.deepEqual([flagship?.objective, flagship?.bar?.label], ['Sink or take the flagship', 'Flagship 40%']);
  assert.equal(strikeBannerOf(strike(), 'x', null, false), null, 'none out of its fight');
});

test('the strike’s banner begins with its fight, slides for the flagship, and its won banner and toast follow', () => {
  const banners = new SeaBanners();
  const frame = (clock: number, told: number | null, rank = 4) =>
    banners.frame({
      room: { strike: strike({ state: told === STRIKE_TOLD.won ? 'won' : 'fought' }), event: null, flotsam: [] },
      captains: [{ rank }],
      from: [50_300, 60_000],
      clock,
      strikeTold: told,
      waterName: () => 'The Lantern Sea',
    });
  assert.deepEqual([frame(0, STRIKE_TOLD.begun).beat, frame(1, null).beat], ['begun', null]);
  assert.equal(frame(2, STRIKE_TOLD.flagshipIn, 5).beat, 'stage');
  const won = frame(3, STRIKE_TOLD.won);
  assert.deepEqual([won.banner?.tone, won.beat], ['won', 'won']);
  assert.equal(banners.toast(5), 'Thule’s flagship is taken');
  assert.equal(banners.toast(20), null, 'its toast stands a few seconds');
});

test('the sea’s word tells the strike’s beats, its chest, an event’s chest and being counted in', () => {
  const words = { kinds: new Map(), ports: [], nameOf: () => null, boardable: () => false };
  const told = [
    [TOLD.STRIKE, 1, STRIKE_TOLD.full],
    [TOLD.STRIKE_CHEST, 2, 7, 2, 4, 2, 31, 1, 1],
    [TOLD.EVENT_CHEST, 3, 8, 3, 3200, 260, 4, 0],
    [TOLD.COUNTED, 4],
  ];
  assert.deepEqual(linesOf(told, [], words), [
    'Four ships fight the flagship already. The fight is full.',
    'The strike’s chest: 2 Vestiges, 2 modules, 31 ship materials. The Flagship’s Stern Lantern is yours. The week’s first, paid twice over.',
    'Event chest opened: 3200 XP, 260 Aurem. Heroic.',
    'You are counted in the event.',
  ]);
});

test('on the held map a hostile ship of the strike is left to its pennant, one elsewhere still marked', () => {
  const marks = [
    { at: [50_300, 60_200] as const, kind: 'hostile' as const },
    { at: [70_000, 60_000] as const, kind: 'hostile' as const },
  ];
  const sea = { strike: strike(), event: null };
  const moving = chartMarksOf(
    [],
    1,
    marks,
    () => false,
    [0, 0],
    () => Infinity,
    [],
    sea,
  );
  assert.deepEqual(
    moving.hostiles?.map((mark) => mark.at),
    [[70_000, 60_000]],
  );
});

test('the strike won promises its chest only to one it floats for, and a ship is "it"', () => {
  const words = { kinds: new Map(), ports: [], nameOf: () => null, boardable: () => false };
  assert.deepEqual(
    linesOf(
      [
        [TOLD.STRIKE, 1, STRIKE_TOLD.won, 1],
        [TOLD.STRIKE, 1, STRIKE_TOLD.won, 0],
        [TOLD.STRIKE, 1, STRIKE_TOLD.called],
      ],
      [],
      words,
    ),
    [
      'The flagship is taken. The strike’s chest floats where it went down.',
      'The flagship is taken.',
      'The flagship signals. Two more Tithe ships come to its side.',
    ],
  );
  assert.equal(strikeBannerOf(strike(), 'x', null, true, false)?.objective, 'The flagship is taken');
  assert.equal(
    strikeBannerOf(strike(), 'x', null, true, true)?.objective,
    'The strike’s chest floats where the flagship went down',
  );
});

test('a convoy held in a fight as its time ran out did not make port', () => {
  const held = convoy({
    phase: PUBLIC_PHASE.failed,
    marks: [{ kind: SEA_MARK.laden, id: 1, at: [0, 0, 0], health: 0.4, state: SHIP_STATE.fighting }],
  });
  assert.equal(seaBannerOf(held, 'x')?.objective, 'Time ran out');
  const made = convoy({ phase: PUBLIC_PHASE.failed, marks: [] });
  assert.equal(seaBannerOf(made, 'x')?.objective, 'The convoy made port');
});
