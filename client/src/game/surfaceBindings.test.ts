import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { startRoomDoor } from '../../../server/roomDoor.ts';
import { countingGpu } from '../gpuForTests.ts';
import { surfacesOf } from '../city/surfaces.ts';
import { readIslePlan } from '../islands/islePlan.ts';
import { IslesView } from '../islands/isleView.ts';
import type { PropTable } from '../models/tables.ts';
import { ShadowMap } from '../shadow.ts';
import { PYLON_MODULE } from './bossRingLook.ts';
import { askLayout } from './dungeonLayout.ts';
import { DungeonView } from './dungeonView.ts';
import { EventPropsDraw } from './eventPropsDraw.ts';

// Each drawer that binds the props' surfaces makes its groups on a device that refuses a group missing any binding of
// its layout, as WebGPU's validation does: a group made without the surfaces fails here, not first on a live page.
// The city's own (cityView.test.ts) and the entrances' (entranceView.test.ts) are made on such a device too.

/** The room's module as `npm run wasm` copies it for the page: it lays the dungeons and the islands. */
const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();

/** A pass that takes every call and draws nothing. */
const PASS = new Proxy({}, { get: () => () => undefined }) as unknown as GPURenderPassEncoder;

/** A painter's worker that never answers, as the page's would not yet have. */
Object.assign(globalThis, {
  Worker: class {
    addEventListener(): void {}
    postMessage(): void {}
    terminate(): void {}
  },
});

test('a dungeon’s group binds the props’ surfaces its layout lays out', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const { gpu } = countingGpu();
  const layout = askLayout(roomModule, { seed: 11, style: 'crypt', name: '' });
  const view = new DungeonView(gpu);
  view.set(layout, { climate: 'temperate', season: 'summer' }, [layout.arrival.x, layout.arrival.y], {} as PropTable);
  assert.ok(view.lightAt([layout.arrival.x, layout.arrival.y, 1], 0), 'the dungeon is drawn');
});

test('an island’s group binds the props’ surfaces its layout lays out', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const { gpu } = countingGpu();
  const isles = new IslesView(gpu, null, null, undefined, new Set(), null, surfacesOf(gpu));
  const door = startRoomDoor(roomModule);
  const plan = readIslePlan(door.islePlan('2', 'tundra'));
  isles.show([{ id: 0, at: [0, 0], climate: 'tundra', plan, heights: door.isleHeights('2', 'tundra', [0, 0]) }]);
  assert.notEqual(isles.groundAt(0, 0), null, 'the island is shown');
});

test('the events’ props’ table binds the props’ surfaces its layout lays out', () => {
  const { gpu } = countingGpu();
  const drawer = new EventPropsDraw(gpu);
  drawer.set([{ module: PYLON_MODULE, at: [0, 0, 0], turn: 0, scale: 1, rise: 1, lid: 0, glow: 0 }]);
  drawer.drawInto(PASS, new Float32Array(16), { eye: [0, -10, 2] }, 0, ShadowMap.none(gpu));
});

test('an island is warmed only once the props’ surfaces its modules wear are painted', async (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const { gpu } = countingGpu();
  let polls = 3;
  const { view, sampler } = surfacesOf(gpu);
  // still painting for the first few asks, then painted
  const surfaces = { view, sampler, painting: () => polls-- > 0 };
  const isles = new IslesView(gpu, null, null, undefined, new Set(), null, surfaces);
  const door = startRoomDoor(roomModule);
  const plan = readIslePlan(door.islePlan('2', 'tundra'));
  await isles.warm({ id: 0, at: [0, 0], climate: 'tundra', plan, heights: door.isleHeights('2', 'tundra', [0, 0]) });
  assert.ok(polls < 0, 'warmed before its surfaces were painted');
});
