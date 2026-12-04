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
  helmControls(playing, { lock: () => undefined }, { mark: () => undefined, groundAt: () => null }).openMap();
  assert.deepEqual(opened, []);
});
