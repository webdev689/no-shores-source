import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { EncounterSeen } from '../network/encounterMessages.ts';
import { foeDress } from '../player/foeDress.ts';
import { latticeMove } from '../combat/lattice.ts';
import type { DungeonLayout } from './dungeonLayout.ts';
import { Entrances, type Trips, tripAt } from './footTrips.ts';
import { glassOver } from './overheadMarks.ts';
import { HOLLOW_WALL, OLD_SALTWORM, SALTWORM_BODY, SALTWORM_STAND_IN, isHollowWall } from '../combat/saltworm.ts';
import { THROAT_NAME, throatBanner } from './saltfang.ts';
import type { NodeInfo } from './worldData.ts';

const seen = (furyTicks: number, woken = false): EncounterSeen =>
  ({ seals: [], woken, boss: 0, furyTicks, fury: 0 }) as unknown as EncounterSeen;

test("the Worm's Throat's banner reads its clock as m:ss, red in its last minute, the den and then its worm", () => {
  const banner = throatBanner(seen(6 * 60 * 60));
  assert.deepEqual(
    [banner.title, banner.clock, banner.urgent, banner.objective],
    [THROAT_NAME, '6:00', false, 'Reach the den'],
  );
  const late = throatBanner(seen(59 * 60 + 1, true));
  assert.deepEqual(
    [late.clock, late.urgent, late.tone, late.objective],
    ['1:00', true, 'heroic', 'Defeat the Old Saltworm'],
  );
  assert.equal(throatBanner(seen(0)).clock, '0:00');
});

test('the hollow wall is known by the name the room gives it, and nothing marks it till it gives way', () => {
  assert.equal(isHollowWall({ name: HOLLOW_WALL }), true);
  assert.equal(isHollowWall({ name: 'Collector' }), false);
  const layout = { exitDoor: { x: 10, y: 0.02, height: 2.4 }, portal: { x: 40, y: 6.38, height: 2.4 } };
  const dungeon = { layout } as unknown as { layout: DungeonLayout };
  const floor = () => 0;
  const wall = { at: [20, 30, -8] as const, open: false };
  const marks = (open: boolean) => glassOver(null, floor, dungeon, false, { ...wall, open });
  assert.equal(marks(false).length, 1, 'the way out alone while it stands');
  assert.equal(marks(true).length, 2, 'and the mouth once it has given way');
  assert.deepEqual(marks(true)[1]?.at.slice(0, 2), [20, 30]);
});

test('the Old Saltworm wears its own coils and jaw, drawn by its own moves, and stands in as a plain figure till then', () => {
  const dress = foeDress({ type: OLD_SALTWORM, right: '', left: '' } as never);
  assert.equal(dress?.body, SALTWORM_BODY);
  assert.deepEqual(dress?.outfit.garments, ['saltworm_coils', 'saltworm_jaw']);
  assert.equal(SALTWORM_STAND_IN.outfit.right, null, 'nothing in its hands');
  assert.notEqual(
    SALTWORM_STAND_IN.body,
    SALTWORM_BODY,
    "the stand-in is a figure the forge draws now, not the worm's",
  );
  const frames = () => 12;
  const shown = { anim: 'idle', frame: null, frameSeconds: 0 };
  const idle = latticeMove(
    SALTWORM_BODY,
    { fight: null, blow: null, cast: null, moving: false } as never,
    shown,
    frames,
  );
  assert.equal(idle?.anim, 'saltworm_idle');
  const crawl = latticeMove(
    SALTWORM_BODY,
    { fight: null, blow: null, cast: null, moving: true } as never,
    shown,
    frames,
  );
  assert.equal(crawl?.anim, 'saltworm_crawl');
});

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();

test("E at the Warrens' hollow wall once it has given way enters the Worm's Throat, never before", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const asked: string[] = [];
  const trips: Trips = {
    props: () => null,
    enter: () => asked.push('enter'),
    leave: () => asked.push('leave'),
    throat: () => asked.push('throat'),
  };
  const patrol = { id: 'saltworm-warrens', name: 'The Saltworm Warrens', kind: 'dungeon' } as unknown as NodeInfo;
  const layout = { exitDoor: { x: 10, y: 0.02 }, portal: { x: 40, y: 6.38 }, cell: 3.2 } as unknown as DungeonLayout;
  const dungeon = { patrol, number: 0, ask: { place: patrol.id, name: patrol.name }, room: 'run', layout };
  const here = { dungeon, portalOpen: false, patrol, entrances: new Entrances(), module: roomModule };
  const wall = { at: [20, 30, 0] as const, facing: 0, open: false };
  assert.equal(tripAt(20, 31, { ...here, hollow: wall }, trips), null, 'standing, it offers nothing');
  const offer = tripAt(20, 31, { ...here, hollow: { ...wall, open: true } }, trips);
  assert.equal(offer?.words, `Enter ${THROAT_NAME}`);
  offer?.run();
  assert.deepEqual(asked, ['throat']);
  assert.equal(tripAt(20, 34, { ...here, hollow: { ...wall, open: true } }, trips), null, 'out of reach');
});
