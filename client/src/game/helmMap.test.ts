import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stageOf } from '../heldmap/heldMapLaw.ts';
import type { LandSheet } from '../heldmap/landSheet.ts';
import { PHONE } from '../player/phone.ts';
import { HelmMap, type HelmMapContext } from './helmMap.ts';
import type { Sea } from './sea.ts';

/** A helm's map whose map is never made: only its wanting and its keys are asked of it. */
const helm = () => {
  const sea = { toHelm: () => true, view: { helmView: true, fromHelm: () => undefined } } as unknown as Sea;
  const context = { sea: () => sea } as unknown as HelmMapContext;
  return { map: new HelmMap(context), sea };
};
const SHEET = { origin: [0, 0] } as unknown as LandSheet;

test('raising the land map lets go of a way down to a helm left behind at sea, so lowering it frees the player', () => {
  const { map, sea } = helm();
  map.open(sea);
  map.openLand(SHEET);
  assert.ok(map.looking);
  assert.ok(map.key('escape'));
  assert.ok(!map.looking && !map.busy, 'nothing is left wanted');
});

test('while the land map is wanted, N or Escape turns back and every other key waits', () => {
  const { map } = helm();
  map.openLand(SHEET);
  assert.ok(map.key('e'), 'E does not reach a gate or a use');
  assert.ok(map.looking);
  assert.ok(map.key('n'));
  assert.ok(!map.looking);
  assert.ok(!map.key('e'), "once it is let go, keys are the player's own again");
});

test("the land's map up as a room's gate shuts on the player is put away at sea, not drawn over it", () => {
  const { map, sea } = helm();
  map.openLand(SHEET);
  const raised = { shown: true, drop: () => (raised.shown = false), frame: () => assert.fail('drawn at sea') };
  Object.assign(map, { map: raised });
  const frame = { free: true, viewport: { width: 1, height: 1 }, dpr: 1, hands: null };
  const here = { ...sea, view: { atHelm: false }, position: [0, 0] } as unknown as Sea;
  map.frame(here, 1 / 60, frame as unknown as Parameters<HelmMap['frame']>[2], {} as Parameters<HelmMap['frame']>[3]);
  assert.ok(!raised.shown && !map.busy, 'and the player is free');
});

test("while the land's map is up, what moves on it is gathered again ten times a second, and not once it is down", () => {
  const { map } = helm();
  map.openLand(SHEET);
  const raised = { shown: true, frame: () => null, drop: () => undefined, close: () => undefined };
  Object.assign(map, { map: raised });
  let gathered = 0;
  const marks = () => (gathered++, { others: [], events: [] });
  const foot = { free: true, viewport: { width: 1, height: 1 }, dpr: 1, hands: null, eyes: false, at: [0, 0] as const };
  const frame = () => map.footFrame(0.03, { ...foot, heading: 0, map: marks });
  for (let step = 0; step < 10; step++) frame();
  assert.equal(gathered, 3, 'at 0, 0.12 and 0.24 s of 0.27');
  raised.shown = false;
  for (let step = 0; step < 10; step++) frame();
  assert.equal(gathered, 3);
});

test('in a dungeon the parchment is raised bare once the view is in the eyes, inked by the dungeon, and lowered once its map is shut', () => {
  const { map } = helm();
  const told: string[] = [];
  const sheet = { ink: { x: 1, y: 2, width: 3, height: 4 }, covers: [] };
  const held = {
    ...{ shown: false, sheet, frame: () => ({}), drop: () => undefined },
    openBare: () => ((held.shown = true), told.push('raised')),
    close: () => told.push('lowered'),
    draw: (_encoder: unknown, _view: unknown, _frame: unknown, inside?: () => void) => inside?.(),
  };
  Object.assign(map, { map: held });
  const inside = () => void told.push('inked');
  const foot = { free: true, viewport: { width: 1, height: 1 }, dpr: 1, hands: null, at: [0, 0] as const, heading: 0 };
  assert.equal(map.footFrame(0.03, { ...foot, eyes: false, sheet: { up: true, inside } }), undefined);
  assert.deepEqual(told, [], 'not before the view is in the eyes');
  map.footFrame(0.03, { ...foot, eyes: true, sheet: { up: true, inside } })?.(
    {} as GPUCommandEncoder,
    {} as GPUTextureView,
  );
  assert.deepEqual(told, ['raised', 'inked'], 'the dungeon inked on it');
  assert.ok(map.looking, 'the view stays in the eyes while it is up');
  assert.equal(map.sheet, sheet, 'where its map lies');
  map.footFrame(0.03, { ...foot, eyes: true, sheet: { up: false, inside } });
  assert.equal(told.at(-1), 'lowered');
});

test('a fight met at sea on the way down to the helm, or with its map up, lets the map go, so the player is free after it', () => {
  const frame = { free: true, viewport: { width: 1, height: 1 }, dpr: 1, hands: null };
  const fightingOf = (sea: Sea) =>
    ({ ...sea, fight: {}, view: { atHelm: false, helmView: false }, position: [0, 0] }) as unknown as Sea;
  const step = (map: HelmMap, here: Sea) =>
    map.frame(here, 1 / 60, frame as unknown as Parameters<HelmMap['frame']>[2], {} as Parameters<HelmMap['frame']>[3]);
  // On the way down, the fight takes the view back off the helm before it stands there.
  const descending = helm();
  descending.map.open(descending.sea);
  step(descending.map, fightingOf(descending.sea));
  assert.ok(!descending.map.busy, 'nothing is left wanted');
  // Up, the fight takes every key that would lower it: it is lowered as Escape lowers it, so a destination set as it
  // was lowering still sails.
  const up = helm();
  const lowered: string[] = [];
  const raised = {
    ...{ shown: true, frame: () => null },
    close: () => lowered.push('lowered'),
    drop: () => lowered.push('put away, a destination lost'),
  };
  Object.assign(up.map, { map: raised });
  step(up.map, fightingOf(up.sea));
  assert.deepEqual(lowered, ['lowered']);
  raised.shown = false;
  assert.ok(!up.map.busy, 'nothing is left keeping the player busy once it is down');
});

test("on a phone held upright the sea's map stands across the view over its middle, as the land's does", () => {
  const { map, sea } = helm();
  const seen: { width: number; height: number; upright?: boolean }[] = [];
  const raised = {
    shown: true,
    frame: (_seconds: number, viewport: (typeof seen)[number]) => (seen.push(viewport), null),
    close: () => undefined,
    drop: () => undefined,
  };
  Object.assign(map, { map: raised });
  const frame = { free: true, viewport: { width: 390, height: 844 }, dpr: 1, hands: null };
  const here = { ...sea, fight: null, view: { atHelm: true }, position: [0, 0] } as unknown as Sea;
  const was = { ...PHONE };
  [PHONE.on, PHONE.upright] = [true, true];
  try {
    map.frame(here, 1 / 60, frame as unknown as Parameters<HelmMap['frame']>[2], {} as Parameters<HelmMap['frame']>[3]);
  } finally {
    Object.assign(PHONE, was);
  }
  assert.equal(seen.length, 1);
  assert.deepEqual(
    stageOf(seen[0] ?? frame.viewport),
    stageOf({ width: 390, height: 844, band: { head: 64, foot: 844 * 0.58 } }),
  );
});
