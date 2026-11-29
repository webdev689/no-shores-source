import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LandSheet } from '../heldmap/landSheet.ts';
import { onParchment, zoneInk, zoneView } from '../heldmap/zoneMap.ts';
import { fakeInterface } from '../ui/uiForTests.ts';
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
  const root = () => landingsNode(ui, NODE, { sheet: SHEET, parchment: null }, lit, acts);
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
  const key = ui.laid.find((each) => each.node.picture?.key.startsWith('landing zones') === true)?.node.picture?.key;
  assert.ok(key?.includes(' 2 '), 'the map is painted again with the third ringed');
  step(root, [
    { kind: 'down', x, y, button: 0 },
    { kind: 'up', x, y, button: 0 },
  ]);
  step(root);
  assert.deepEqual(done, ['land 2']);
});
