import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { HEROIC, MARK, PUBLIC_KIND, PUBLIC_PHASE, type PublicEvent } from '../network/publicMessages.ts';
import {
  askedHour,
  askedMinute,
  askedPublic,
  bannerOf,
  chestQuestOf,
  clockOf,
  compassOf,
  minuteShift,
  questOf,
  ringOf,
} from './publicLaw.ts';

const fissure = (more: Partial<PublicEvent> = {}): PublicEvent => ({
  kind: PUBLIC_KIND.fissure,
  phase: PUBLIC_PHASE.running,
  ground: [100, 200, 5],
  radius: 25,
  ticksLeft: 7 * 3600 + 42 * 60,
  nextKind: PUBLIC_KIND.raid,
  nextGround: [400, 500, 3],
  nextTicks: 12 * 3600,
  stage: 1,
  stages: 2,
  progress: 5,
  needed: 14,
  heroic: HEROIC.notYet,
  heroicTicks: 0,
  bonus: true,
  marks: [],
  nextWaveTicks: 0,
  ...more,
});
const raid = (more: Partial<PublicEvent> = {}): PublicEvent =>
  fissure({ kind: PUBLIC_KIND.raid, stage: 2, stages: 3, progress: 730, needed: 1000, ...more });

test('a clock reads minutes and seconds, rounded up, never below nothing', () => {
  assert.equal(clockOf(7 * 3600 + 42 * 60), '7:42');
  assert.equal(clockOf(61), '0:02');
  assert.equal(clockOf(-5), '0:00');
});

test('the Fissure running: its name, place, countdown, shards, bonus; the growth while its window is open', () => {
  const shown = bannerOf(fissure(), 'saltgrass-downs');
  assert.ok(shown);
  assert.equal(shown.title, 'The Fissure');
  assert.equal(shown.place, 'The High Downs');
  assert.equal(shown.clock, '7:42');
  assert.deepEqual(shown.bar, { share: 5 / 14, label: '5 / 14 shards' });
  assert.equal(shown.heroic, null);
  assert.deepEqual(shown.bonus, { text: 'Bonus: seal it before 4:00', state: 'holds' });
  const offered = bannerOf(fissure({ heroic: HEROIC.offered, heroicTicks: 30 * 60 }), 'saltgrass-downs');
  assert.deepEqual(offered?.heroic, { text: 'Break the growth', clock: '0:30', met: false });
  const warden = bannerOf(fissure({ stage: 2, heroic: HEROIC.met }), 'saltgrass-downs');
  assert.equal(warden?.objective, 'Kill the Warden of the Fissure');
  assert.equal(warden?.tone, 'heroic');
  assert.deepEqual(warden?.heroic, { text: 'Heroic', clock: '', met: true });
});

test('the raid running: its wave, the stores standing as its bar, the tithe-taker while his window is open', () => {
  const shown = bannerOf(raid({ heroic: HEROIC.offered, heroicTicks: 50 * 60 }), 'saltgrass-downs');
  assert.equal(shown?.title, 'The Grey Tithe Raid');
  assert.equal(shown?.place, 'Saltgrass');
  assert.equal(shown?.objective, 'Hold the stores: wave 2 of 3');
  assert.deepEqual(shown?.bar, { share: 0.73, label: 'Stores 73%' });
  assert.equal(bannerOf(raid({ progress: 996 }), 'saltgrass-downs')?.bar?.label, 'Stores 99%', 'whole only when whole');
  assert.equal(shown?.heroic?.text, 'Kill the tithe-taker');
  const marrow = bannerOf(raid({ stage: 4, stages: 4, heroic: HEROIC.met }), 'saltgrass-downs');
  assert.equal(marrow?.objective, 'Break Reeve Ancel Marrow, the Tithe’s Hand');
  const lost = bannerOf(raid({ bonus: false }), 'saltgrass-downs');
  assert.equal(lost?.bonus?.state, 'lost');
});

test('the result: won with its chest tier, or failed and why; no banner between events', () => {
  const won = bannerOf(
    fissure({ phase: PUBLIC_PHASE.won, heroic: HEROIC.met, ticksLeft: 600 }),
    'saltgrass-downs',
    true,
  );
  assert.equal(won?.tone, 'won');
  assert.equal(won?.kicker, 'Event complete');
  assert.equal(won?.objective, 'Chest ready: heroic, with bonus');
  assert.equal(won?.clock, '');
  const plain = bannerOf(
    raid({ phase: PUBLIC_PHASE.won, bonus: false, heroic: HEROIC.missed }),
    'saltgrass-downs',
    true,
  );
  assert.equal(plain?.objective, 'Chest ready');
  const unchested = bannerOf(raid({ phase: PUBLIC_PHASE.won, bonus: false }), 'saltgrass-downs');
  assert.equal(unchested?.objective, 'The Tithe gave up', 'no chest promised to one who took no part');
  const sealed = bannerOf(fissure({ phase: PUBLIC_PHASE.won }), 'saltgrass-downs');
  assert.equal(sealed?.objective, 'The fissure is sealed');
  const fell = bannerOf(raid({ phase: PUBLIC_PHASE.failed, progress: 0 }), 'saltgrass-downs');
  assert.equal(fell?.tone, 'failed');
  assert.equal(fell?.objective, 'Every store fell');
  const timed = bannerOf(fissure({ phase: PUBLIC_PHASE.failed }), 'saltgrass-downs');
  assert.equal(timed?.objective, 'Time ran out');
  const waiting = fissure({ kind: PUBLIC_KIND.none, phase: PUBLIC_PHASE.waiting, nextTicks: 30 * 60 });
  assert.equal(bannerOf(waiting, 'saltgrass-downs'), null, 'the next one is marked on the compass, not on a banner');
});

test('the tracker: the steps of the task now, each counting what is left', () => {
  const quest = questOf(fissure({ heroic: HEROIC.offered }), 'saltgrass-downs');
  assert.equal(quest?.name, 'The Fissure');
  assert.deepEqual(
    quest?.steps.map((step) => [step.text, step.count, step.done ?? false]),
    [
      ['Carry shards to the fissure', 9, false],
      ['Heroic: break the growth', undefined, false],
      ['Bonus: seal it before 4:00', undefined, false],
    ],
  );
  const stores = [1, 2, 1].map((state, id) => ({ kind: MARK.store, id, at: [0, 0, 0] as const, health: 1, state }));
  const held = questOf(raid({ heroic: HEROIC.met, bonus: false, marks: stores }), 'saltgrass-downs');
  assert.deepEqual(
    held?.steps.map((step) => [step.text, step.count, step.done ?? false]),
    [
      ['Break wave 2 of 3', undefined, false],
      ['Keep a store standing', 2, false],
      ['Heroic: kill the tithe-taker', undefined, true],
    ],
  );
  assert.equal(questOf(fissure({ phase: PUBLIC_PHASE.won }), 'saltgrass-downs'), null);
});

test('the compass marks the ground (the next one between events) and the heroic mark while its window is open', () => {
  const growth = { kind: MARK.growth, id: 9, at: [120, 210, 5] as const, health: 1, state: 2 };
  assert.deepEqual(compassOf(fissure({ heroic: HEROIC.offered, marks: [growth] })), [
    { x: 100, y: 200, kind: 'event' },
    { x: 120, y: 210, kind: 'heroic' },
  ]);
  assert.deepEqual(compassOf(fissure({ marks: [growth] })), [{ x: 100, y: 200, kind: 'event' }]);
  assert.deepEqual(compassOf(fissure({ kind: 0, phase: 0 })), [{ x: 400, y: 500, kind: 'event' }]);
  assert.deepEqual(ringOf(fissure()), { at: [100, 200, 5], radius: 25 });
  assert.equal(ringOf(fissure({ phase: PUBLIC_PHASE.won })), null);
});

test('the dev address asks for an event, and the minute that starts it at once in its zone', () => {
  assert.equal(askedPublic('?at=saltgrass-downs&public=raid'), 'raid');
  assert.equal(askedPublic('?public=other'), null);
  assert.equal(askedMinute('?at=saltgrass-downs&minute=29891550'), 29_891_550);
  for (const search of ['?at=x', '?minute=', '?minute=1.5', '?minute=-3', '?minute=noon'])
    assert.equal(askedMinute(search), null, search);
  assert.equal(askedHour('?at=saltgrass-downs&hour=21.5'), 21.5);
  assert.equal(askedHour('?hour=0'), 0, 'midnight');
  for (const search of ['?at=x', '?hour=', '?hour=24', '?hour=-1', '?hour=dusk'])
    assert.equal(askedHour(search), null, search);
  // The Downs run the Fissure in even slots, minute 0, 30, 60..., and the raid in odd ones, minute 15, 45, 75...
  // (crates/room/src/public/mod.rs schedule).
  assert.equal(minuteShift('saltgrass-downs', 'fissure', 31), 29);
  assert.equal(minuteShift('saltgrass-downs', 'raid', 31), 14);
  assert.equal(minuteShift('saltgrass-downs', 'raid', 15), 0, 'the raid starting this minute');
  assert.equal(minuteShift('saltgrass-downs', 'fissure', 15), 15, 'the Fissure one slot on');
  assert.equal(minuteShift('overlook-social', 'raid', 5), null);
});

test('the last minute: the clock urgent', () => {
  assert.equal(bannerOf(fissure({ ticksLeft: 59 * 60 }), 'saltgrass-downs')?.urgent, true);
  assert.equal(bannerOf(fissure({ ticksLeft: 61 * 60 }), 'saltgrass-downs')?.urgent, false);
});

test('a chest waiting is a step of its own, with the time it still lies', () => {
  assert.deepEqual(chestQuestOf(108, 'saltgrass-downs', PUBLIC_KIND.raid), {
    name: 'The Grey Tithe Raid',
    task: 'Saltgrass',
    steps: [{ text: 'Open your chest', clock: 108 }],
  });
});

test("the raid's next wave counts down in its objective while one is coming", () => {
  assert.equal(
    bannerOf(raid({ nextWaveTicks: 22 * 60 }), 'saltgrass-downs')?.objective,
    'Hold the stores: wave 2 of 3 · Next wave 0:22',
  );
  assert.equal(bannerOf(raid({ nextWaveTicks: 0 }), 'saltgrass-downs')?.objective, 'Hold the stores: wave 2 of 3');
});

test("the page's schedule is the room's: every minute of a day, the shift to each event", async () => {
  // Written by `cargo test -p room` (crates/room/src/public/schedule_tests.rs): each zone's [kind, start] a minute.
  const text = await readFile(new URL('../../../target/protocol/schedule.json', import.meta.url), 'utf8').catch(() => {
    throw new Error('run `cargo test -p room` first: it writes target/protocol/schedule.json');
  });
  const { first, zones } = JSON.parse(text) as { first: number; zones: Record<string, [number, number][]> };
  const slotOf = (zone: string, minute: number): [number, number] => {
    const slot = zones[zone]?.[minute - first];
    assert.ok(slot, `${zone} at ${minute} is in the file`);
    return slot;
  };
  const names = Object.keys(zones);
  assert.deepEqual(names, ['saltgrass-downs'], 'the Saltgrass Downs alone holds events');
  for (let minute = first; minute < first + 1440; minute += 1) {
    for (const zone of names) {
      for (const kind of [PUBLIC_KIND.fissure, PUBLIC_KIND.raid]) {
        let shift = 0;
        while (slotOf(zone, minute + shift)[0] !== kind || slotOf(zone, minute + shift)[1] !== minute + shift)
          shift += 1;
        const asked = kind === PUBLIC_KIND.fissure ? 'fissure' : 'raid';
        assert.equal(minuteShift(zone, asked, minute), shift, `${zone}'s next ${asked} from ${minute}`);
      }
    }
  }
});
