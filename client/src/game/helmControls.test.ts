import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Playing } from './gameFrame.ts';
import { helmControls } from './helmControls.ts';
import type { LandSheet } from '../heldmap/landSheet.ts';

Object.assign(globalThis, { document: { exitPointerLock: () => undefined } });

test('under ground the map opens on no land: a dungeon opens its own', () => {
  const opened: LandSheet[] = [];
  const playing = {
    flow: { mode: 'foot', node: 'node-reef-1' },
    foot: { fallen: false, dungeon: {}, mapless: true, node: {} },
    helmMap: { openLand: (sheet: LandSheet) => void opened.push(sheet) },
  } as unknown as Playing;
  helmControls(
    playing,
    { lock: () => undefined },
    { mark: () => undefined, groundAt: () => null, blockDoor: () => null },
  ).openMap();
  assert.deepEqual(opened, []);
});

test('in a forest block the land’s map marks its dungeon’s door as a dungeon, by its name', () => {
  const opened: LandSheet[] = [];
  const node = { id: 'forest-underbough-2968-2', name: 'The Greatpine Stand', ring: [], centre: [0, 0], spawns: [] };
  const playing = {
    flow: { mode: 'foot', node: node.id },
    foot: { fallen: false, dungeon: null, mapless: false, node, held: { entrances: { named: [] } } },
    landmass: { plan: null, drawnPlan: null, layouts: [], view: { rivers: [] } },
    helmMap: { openLand: (sheet: LandSheet) => void opened.push(sheet) },
  } as unknown as Playing;
  const blockDoor = () => ({ at: [10, 20] as const, name: 'The Greatpine Stand' });
  helmControls(
    playing,
    { lock: () => undefined },
    { mark: () => undefined, groundAt: () => null, blockDoor },
  ).openMap();
  const sheet = opened[0];
  assert.deepEqual(
    sheet?.marks.map((mark) => [mark.glyph, mark.word]),
    [['dungeon', 'Dungeon']],
  );
  assert.deepEqual(
    sheet?.places.map((place) => place.name),
    ['The Greatpine Stand'],
  );
});
