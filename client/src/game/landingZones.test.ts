import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LandSheet } from '../heldmap/landSheet.ts';
import { onParchment, zoneInk, zoneView } from '../heldmap/zoneMap.ts';
import { fakeInterface } from '../ui/uiForTests.ts';
import { zoneMapOf } from './islandPanel.ts';
import { landingsNode, type ZoneActs } from './landingZones.ts';
import type { NodeInfo } from './worldData.ts';

/** A patrol zone with three landing zones, and its sheet as the held map reads it, 40 m past its ring each way. */
const NODE = {
  id: 'saltgrass-downs',
  name: 'Saltgrass Downs',
  landings: [
    { name: 'Shingle Landing', at: [6000, 8350] },
    { name: 'The Sunken Gate', at: [5300, 8100] },
    { name: 'Hollow Coven', at: [5300, 8600] },
  ],
} as unknown as NodeInfo;
const SHEET = {
  name: 'Saltgrass Downs',
  origin: [4960, 7960],
  width: 1080,
  height: 680,
  ...{ sea: [], coast: [], relief: [], index: [], rivers: [], grounds: [], walks: [], paths: [] },
  ...{ standing: [], low: [], overhead: [], plants: [], places: [], marks: [] },
  ring: [
    [40, 40],
    [1040, 40],
    [1040, 640],
    [40, 640],
  ],
} as LandSheet;

test('the landing map stands a press on each landing zone where the held map’s sheet has it, and a click lands there', () => {
  const { ui, step } = fakeInterface(1280, 720);
  const done: string[] = [];
  let lit = 0;
  const acts: ZoneActs = {
    choose: (zone) => void (lit = zone),
    land: (zone) => void done.push(`land ${zone}`),
    close: () => void done.push('close'),
  };
  const root = () => landingsNode(ui, NODE, { sheet: SHEET, exact: true, parchment: null }, lit, acts);
  step(root);
  step(root);
  const map = ui.laid.find((each) => each.node.picture?.key.startsWith('landing zones') === true);
  assert.ok(map, 'the map is drawn');
  const ink = zoneInk(map.box.width, map.box.height);
  const view = zoneView(SHEET, ink);
  for (const [number, zone] of (NODE.landings ?? []).entries()) {
    const box = ui.boxOf(`landing-zone:${number}`);
    assert.ok(box, `${zone.name} has its press`);
    const [x, y] = onParchment(view, ink, [zone.at[0] - SHEET.origin[0], zone.at[1] - SHEET.origin[1]]);
    assert.ok(Math.abs(box.x + box.width / 2 - (map.box.x + x)) <= 1, `${zone.name} across`);
    assert.ok(Math.abs(box.y + box.height / 2 - (map.box.y + y)) <= 1, `${zone.name} down`);
  }
  // The pointer over the third lights it; a click on it lands there.
  const third = ui.boxOf('landing-zone:2');
  assert.ok(third);
  const [x, y] = [third.x + third.width / 2, third.y + third.height / 2];
  step(root, [{ kind: 'pointer', x, y }]);
  step(root);
  assert.equal(lit, 2);
  // The third is ringed by a picture of its own over the map, which is not painted again.
  const ring = ui.laid.find((each) => each.node.picture?.key.startsWith('landing zone ring') === true);
  assert.ok(ring, 'the lit zone is ringed');
  assert.ok(Math.abs(ring.box.x + ring.box.width / 2 - x) <= 1 && Math.abs(ring.box.y + ring.box.height / 2 - y) <= 1);
  const maps = new Set(
    ui.laid.flatMap((each) =>
      each.node.picture?.key.startsWith('landing zones') === true ? [each.node.picture.key] : [],
    ),
  );
  assert.deepEqual([...maps], [map.node.picture?.key], 'one painting of the map, whichever zone is lit');
  step(root, [
    { kind: 'down', x, y, button: 0 },
    { kind: 'up', x, y, button: 0 },
  ]);
  step(root);
  assert.deepEqual(done, ['land 2']);
});

test('the landing map reads the exact ground under the whole zone, as the held map on foot reads it', async () => {
  const node = {
    ...NODE,
    kind: 'patrol',
    ring: SHEET.ring.map(([x, y]) => [x + SHEET.origin[0], y + SHEET.origin[1]]),
    spawns: [[6000, 8350]],
    centre: [5500, 8300],
  } as unknown as NodeInfo;
  const landmass = { plan: null, drawnPlan: null, layouts: [], view: { rivers: [] } } as never;
  const asked: number[][] = [];
  // The exact ground: a hill 60 m high in the zone's middle, where the game's own grid reads it flat.
  const land = {
    ground: (left: number, top: number, step: number, width: number, height: number) => {
      asked.push([left, top, step, width, height]);
      const heights = new Float32Array(width * height).map((_height, cell) => {
        const [x, y] = [left + (cell % width) * step, top + Math.floor(cell / width) * step];
        return 60 * Math.max(0, 1 - Math.hypot(x - 5500, y - 8300) / 300);
      });
      return Promise.resolve({ patch: { left, top, step, width, height, heights } } as never);
    },
  };
  const map = zoneMapOf(
    { strip: () => Promise.resolve(null) },
    () => landmass,
    () => 4,
    land,
  );
  const exact = await new Promise<LandSheet>((done) => {
    const near = map.sheet(node, done);
    assert.equal(near.relief.length + near.index.length, 0, 'the grid reads it flat');
  });
  const [[left, top, step, width, height] = []] = asked;
  assert.deepEqual([left, top], [...exact.origin], 'from the sheet’s corner');
  assert.ok((width ?? 0) * (step ?? 0) >= exact.width && (height ?? 0) * (step ?? 0) >= exact.height, 'over all of it');
  assert.ok(exact.relief.length > 0 && exact.index.length > 0, 'its relief, a line every 10 m and bolder every 50 m');
});
