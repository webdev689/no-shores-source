import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PUBLIC_KIND, type PublicEvent } from '../network/publicMessages.ts';
import type { OtherPlayers } from '../player/others.ts';
import { chartMarksOf, isleMarksOf, mapMarksOf } from './mapMarks.ts';

const raid = (phase: number): PublicEvent => ({
  kind: PUBLIC_KIND.raid,
  phase,
  ground: [50, 50, 2],
  radius: 30,
  ticksLeft: 3600,
  nextKind: 1,
  nextGround: [0, 0, 0],
  nextTicks: 0,
  stage: 1,
  stages: 3,
  progress: 1000,
  needed: 1000,
  heroic: 0,
  heroicTicks: 0,
  bonus: true,
  marks: [],
  nextWaveTicks: 0,
});

test('the land map marks every other player in the room in their nameplate colour, and the zone event while it runs', () => {
  // Two players anywhere in the room, one in the viewer's company; a guest's empty name is in none.
  const plates = new Map([
    [2, { player: 2, name: 'Wren', level: 4, menu: false, tag: '' }],
    [3, { player: 3, name: '', level: 1, menu: false, tag: '' }],
  ]);
  const others = {
    placed: new Map([
      [2, { x: 900, y: -40 }],
      [3, { x: -5, y: 7 }],
    ]),
    plateOf: (number: number) => plates.get(number) ?? null,
  } as unknown as Pick<OtherPlayers, 'placed' | 'plateOf'>;
  const marks = mapMarksOf(raid(1), others, (name) => name === 'Wren');
  assert.deepEqual(marks.others, [
    { at: [900, -40], company: true },
    { at: [-5, 7], company: false },
  ]);
  assert.deepEqual(marks.events, [{ at: [50, 50], name: 'The Grey Tithe Raid', clock: '1:00' }]);
  assert.deepEqual(mapMarksOf(raid(2), others, () => false).events, [], 'over, it is marked no longer');
  assert.deepEqual(mapMarksOf(null, others, () => false).events, [], 'no event, none');
});

test('the sea map marks every other ship on the sea’s chart in its captain’s nameplate colour, never the player’s own', () => {
  const charted = [
    { player: 1, at: [10, 20] as const, name: 'Own_Ship' },
    { player: 2, at: [4_000_000, 90_000] as const, name: 'Wren' },
    { player: 3, at: [-5, 7] as const, name: '' },
  ];
  const marks = [
    { at: [600, 700] as const, kind: 'hostile' as const },
    { at: [800, 900] as const, kind: 'cove' as const },
  ];
  assert.deepEqual(
    chartMarksOf(charted, 1, marks, (name) => name === 'Wren'),
    {
      others: [
        { at: [4_000_000, 90_000], company: true },
        { at: [-5, 7], company: false },
      ],
      events: [],
      hostiles: [{ at: [600, 700], kind: 'hostile' }],
      storms: [],
    },
  );
});

test('the sea map shades the storms within 30 km of the ship, as the sky last sampled them', () => {
  const near = [{ at: [12_000, 0] as const, radiusM: 3_000 }];
  assert.deepEqual(
    chartMarksOf(
      [],
      1,
      [],
      () => false,
      [0, 0],
      (rangeM) => rangeM,
      near,
    ).storms,
    near,
  );
});

test('by night the sea map marks only the ships within sight of the player’s lanterns', () => {
  const charted = [
    { player: 2, at: [600, 0] as const, name: 'Near' },
    { player: 3, at: [5_000, 0] as const, name: 'Far' },
  ];
  const night = (rangeM: number, lit: boolean) => Math.min(rangeM, lit ? 650 : 220);
  const marked = chartMarksOf(charted, 1, [], () => false, [0, 0], night).others.map((mark) => mark.at[0]);
  assert.deepEqual(marked, [600]);
  assert.equal(
    chartMarksOf(
      charted,
      1,
      [],
      () => false,
      [0, 0],
      (rangeM) => rangeM,
    ).others.length,
    2,
    'by day, all',
  );
});

test('the sea map marks the islands found, wherever they lie, and those standing in the ship’s water, each once', () => {
  const isle = (where: readonly [number, number], kind: 'cove' | 'ruin' | 'quarry', found: boolean) => {
    return { id: 1, seed: '1', at: where, kind, continent: 0, found };
  };
  const found = [isle([1, 2], 'cove', true), isle([3, 4], 'ruin', true)];
  const marks = [
    { at: [3, 4] as const, kind: 'ruin' as const },
    { at: [5, 6] as const, kind: 'quarry' as const },
    { at: [7, 8] as const, kind: 'hostile' as const },
  ];
  assert.deepEqual(isleMarksOf(found, marks), [
    { at: [1, 2], kind: 'cove', isle: false },
    { at: [3, 4], kind: 'ruin', isle: true },
    { at: [5, 6], kind: 'quarry', isle: true },
  ]);
});

test('the sea map marks each derelict the player has found while it stands, and none they only saw', () => {
  const derelict = (where: readonly [number, number], found: boolean) => ({
    id: 2 ** 31,
    seed: '6',
    at: where,
    continent: 3,
    found,
  });
  const sea = { strike: null, event: null, derelicts: [derelict([9, 9], true), derelict([20, 20], false)] };
  assert.deepEqual(isleMarksOf([], [], [], sea), [{ at: [9, 9], kind: 'derelict', isle: false }]);
});
